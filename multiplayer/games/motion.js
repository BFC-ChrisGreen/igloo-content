'use strict';
const {send} = require('../common');
const buttons = require('./buttons');
// The display owns simulation and scoring. Only pass bounded coordinates,
// never raw sensor data, and identify the player by their joined socket.
module.exports = {
  ...buttons,
  limit:8,
  init(room) {
    buttons.init(room,{title:'Fruit Frenzy 360°'});
  },
  input(room, rider, {x,y,slice}) {
    if (!rider || !Number.isFinite(x) || !Number.isFinite(y) ||
        x<0 || x>1 || y<0 || y>1 || room.host.bufferedAmount>64000) return;
    send(room.host,{type:'motion',id:rider.id,x,y,slice:slice===true,round:room.round});
  }
};
