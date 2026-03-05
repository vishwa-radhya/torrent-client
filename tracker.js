import dgram from 'dgram'
import { Buffer } from 'buffer'
import { parse as urlParse } from 'url'
import crypto from 'crypto'
import { genId } from './util.js'
import { infoHash, size } from './torrent-parser.js'

export function getPeers(torrent,callback){
    const socket = dgram.createSocket('udp4')
    const url = torrent.announce.toString('utf8');
    const {buf,tranId}=buildConnReq();
    const connTransactionId = tranId.readUInt32BE(0);
    udpSend(socket,buf,url) // 1. send conn req
    // console.log('aft udp send')
    let announceTransactionId;
    socket.on('message',response=>{
        // console.log("response: ",response)
        if(respType(response) === 'connect'){
            const connResp = parseConnResp(response) // 2. receice n parse conn res
            // console.log('connResp ',connResp)
            if(connResp.transactionId !== connTransactionId){
                console.log('invalid connection transaction id')
                return;
            }
            console.log('conn tran id match')
            const {buf,tranId} = buildAnnounceReq(connResp.connectionId,torrent) // 3. send announce req
            announceTransactionId = tranId;
            udpSend(socket,buf,url)
        }else if(respType(response) === 'announce'){
            const announceResp = parseAnnounceResp(response) // 4. parse announce resp
            // console.log('announceResp ',announceResp)
            if(announceResp.transactionId !== announceTransactionId.readUInt32BE(0)){
                console.log('invalid announce transaction id')
                return;
            }
            console.log('announce tran id match')
            callback(announceResp.peers) // 5. pass peers 
        }
    })
    setTimeout(()=>{
        console.log('tracker timeout')
        socket.close()
    },5000)
}

function udpSend(socket,message,rawUrl,callback=()=>{}){
    // const trackerUrl = Buffer.from(rawUrl.split(',').map(Number)).toString()
    const url = urlParse(rawUrl);
    // console.log('url: ',url)
    socket.send(message,0,message.length,url.port,url.hostname,callback);
}

function respType(resp){
    const action = resp.readUInt32BE(0);
    if(action === 0) return 'connect';
    if(action === 1) return 'announce';
}

function buildConnReq(){
/*
            Offset  Size            Name            Value
    0       64-bit integer  connection_id   0x41727101980
    8       32-bit integer  action          0 // connect
    12      32-bit integer  transaction_id  ? // random
    16
*/
    const buf = Buffer.alloc(16)
    // conn id - 64 bit val - 0x41727101980
    buf.writeUInt32BE(0x417,0) // 3
    buf.writeUInt32BE(0x27101980,4)
    buf.writeUInt32BE(0,8) // action 32-bit val - 0
    const tranId=crypto.randomBytes(4)
    tranId.copy(buf,12)
    return {buf,tranId};
}

function parseConnResp(resp){
/*
            Offset  Size            Name            Value
    0       32-bit integer  action          0 // connect
    4       32-bit integer  transaction_id
    8       64-bit integer  connection_id
    16
*/
    const respObj ={
        action:resp.readUInt32BE(0),
        transactionId: resp.readUInt32BE(4),
        connectionId: resp.slice(8)
    }
    return respObj;
}

function buildAnnounceReq(connId,torrent,port=6881){
/*
            Offset  Size    Name    Value
    0       64-bit integer  connection_id
    8       32-bit integer  action          1 // announce
    12      32-bit integer  transaction_id
    16      20-byte string  info_hash
    36      20-byte string  peer_id
    56      64-bit integer  downloaded
    64      64-bit integer  left
    72      64-bit integer  uploaded
    80      32-bit integer  event           0 // 0: none; 1: completed; 2: started; 3: stopped
    84      32-bit integer  IP address      0 // default
    88      32-bit integer  key             ? // random
    92      32-bit integer  num_want        -1 // default
    96      16-bit integer  port            ? // should be between 6881 and 6889
    98
*/
    const buf = Buffer.allocUnsafe(98);
    connId.copy(buf,0) // con id
    buf.writeUInt32BE(1,8) // action
    const tranId =crypto.randomBytes(4) //tran id
    tranId.copy(buf,12)
    // console.log('tranId generated: ',tranId.readUInt32BE(0))
    infoHash(torrent).copy(buf,16) // info hash
    genId().copy(buf,36) //peer id
    Buffer.alloc(8).copy(buf,56) // downloaded
    size(torrent).copy(buf,64) // left
    Buffer.alloc(8).copy(buf,72) // uploaded
    buf.writeUInt32BE(0,80) // event
    buf.writeUInt32BE(0,84) // ip addr
    crypto.randomBytes(4).copy(buf,88) // key
    buf.writeInt32BE(-1,92)
    buf.writeUInt16BE(port,96)
    return {buf,tranId};
}

function parseAnnounceResp(resp){
/*
    Offset      Size            Name            Value
    0           32-bit integer  action          1 // announce
    4           32-bit integer  transaction_id
    8           32-bit integer  interval
    12          32-bit integer  leechers
    16          32-bit integer  seeders
    20 + 6 * n  32-bit integer  IP address
    24 + 6 * n  16-bit integer  TCP port
    20 + 6 * N
*/

    function group(iterable,groupSize){
        let groups=[]
        for(let i=0;i<iterable.length;i+=groupSize){
            groups.push(iterable.slice(i,i+groupSize))
        }
        return groups;
    }
    const respObj = {
        action: resp.readUInt32BE(0),
        transactionId: resp.readUInt32BE(4),
        interval:resp.readUInt32BE(8),
        leechers: resp.readUInt32BE(12),
        seeders: resp.readUInt32BE(16),
        peers: group(resp.slice(20),6).map(address=>{
            return{
                ip: address.slice(0,4).join('.'),
                port: address.readUInt16BE(4)
            }
        })
    }
    return respObj;
}