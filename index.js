'use strict';
import { getPeers } from './tracker.js';
import { open } from './torrent-parser.js';

// const torrent = bencode.decode(
//     fs.readFileSync('./puppy.torrent')
//     ,'utf8') 
    /*
    {
      announce: 'udp://tracker.coppersurfer.tk:6969/announce',
      'created by': 'uTorrent/1870',
      'creation date': 1462355939,
      encoding: 'UTF-8',
      info: {
        length: 124234,
        name: 'puppy.jpg',
        'piece length': 16384,
        pieces: `T�k�/�_(�S\x11h%���+]q'B\x18�٠:����p"�j�\x87��1-g"\x18�s(\x1B\x0F���V��=�h�m\x17a�nF�2\x7F���N\r�ǩ�_�\x1E"2���'�wO��-;\x04ע\x17�ؑ��L&����0\x1F�D_9��\t\\��O�h,n\x1A5g�(��仑,�\\߰�%��U��\x19��C\x07>��df��`
      }
    }
      */

const torrent = open('./puppy.torrent');

// console.log(torrent)
torrent.announce = Buffer.from(
  'udp://tracker.opentrackr.org:1337/announce'
)
// console.log(torrent)

getPeers(torrent,peers=>{
  console.log('peers')
     console.table(peers);
})






