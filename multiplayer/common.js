'use strict';
const {WebSocket} = require('ws');
const MAX = 40;
const colours = [
  '#c4ff39','#58ecff','#e173ff','#ff745f','#ffd642','#688aff','#ff56af','#27ffaf',
  '#ff963c','#a89aff','#f2fffe','#56adff','#ff5267','#43ffd9','#dfad52','#80e748',
  '#f48bff','#e6ff71','#fdab84','#be67ff','#72fff9','#ff638e','#62ef93','#98b5ff',
  '#ffd4a1','#ffaef2','#ff4c32','#f7ff36','#2dcbff','#c8bcff','#f88eab','#91ffbc',
  '#ffc00d','#6fdaff','#bd77fc','#fa75dc','#c1e699','#ffcede','#bee0fc','#ffbd5e'
];
function send(ws, data) {
  if (ws?.readyState !== WebSocket.OPEN) return;
  if (ws.bufferedAmount > 1024 * 1024) return ws.terminate();
  ws.send(JSON.stringify(data));
}
function error(ws, message) {
  send(ws, {type:'error', message});
}
function prune(room) {
  for (const [id, p] of room.phones) {
    if (!p.socket) {
      room.phones.delete(id);
      room.wins.delete(id);
    }
  }
}
module.exports = {MAX, colours, send, error, prune};
