// The printed bomb disposal manual: seven A5 cards, built from the same data as the game.
import * as B from './bomb.js';
import { glyph } from './glyphs.js';

const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); Object.assign(e, attrs); for (const k of kids) e.append(k); return e; };
const html = (tag, cls, inner) => { const e = document.createElement(tag); if (cls) e.className = cls; e.innerHTML = inner; return e; };
function canvas(w, h, draw, cls = '') { const c = el('canvas', { width: w * 2, height: h * 2, className: cls }); c.style.width = w + 'px'; c.style.height = h + 'px'; const x = c.getContext('2d'); x.scale(2, 2); draw(x); return c; }
function card(title, sub, ...kids) {
  const p = el('section', { className: 'card' });
  p.append(html('header', '', `<div class="bar"></div><h1>${title}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}`));
  kids.forEach((k) => p.append(typeof k === 'string' ? html('div', '', k) : k));
  p.append(html('footer', '', `DEFUSE · bomb disposal manual · ${title}`));
  return p;
}
const rules = (items) => `<ol class="rules">${items.map((t) => `<li>${t}</li>`).join('')}</ol>`;

const root = document.getElementById('manual');

root.append(card('How to play', 'Read this first', `
  <p class="lead">The whole room is the bomb. Six modules are mounted round the wall. Disarm every active module before the timer runs out.</p>
  <h2>Roles</h2>
  <p><b>The defuser</b> holds the Surface and works the modules. The defuser must not read these cards.</p>
  <p><b>The experts</b> hold these cards. Share them out: one module card each if you can. Only the defuser can touch the bomb, so tell them exactly what to do.</p>
  <h2>Know your device</h2>
  <ul>
    <li><b>Serial number:</b> a metal plate somewhere in the room. It always ends in a digit.</li>
    <li><b>Power cells:</b> there are <i>two</i> holders in different places. Always add both together.</li>
    <li><b>Indicator lights:</b> two small lights with three-letter labels. Each one is either lit or unlit.</li>
  </ul>
  <h2>Strikes</h2>
  <p>A mistake is a strike. Every strike makes the timer run faster. Three strikes and the device explodes.</p>
  <h2>Words used on these cards</h2>
  <ul>
    <li><b>Vowels</b> are A, E, I, O and U.</li>
    <li><b>Timer digits:</b> at 2:16 the seconds digits are 1 and 6, and the last digit is 6.</li>
    <li>Things are counted from the top or from the left: the top wire is the <b>first</b> wire.</li>
  </ul>`));

root.append(card('Wires', 'Cut exactly one wire', `
  <p class="lead">Wires are numbered from the top. Count the wires, then use only the section for that number. Follow the first rule that applies.</p>
  <h2>3 wires</h2>${rules(['If the first wire is <b>yellow</b>, cut the <b>third</b> wire.', 'Otherwise, if exactly two wires are the same colour, cut the wire that is a <b>different colour</b>.', 'Otherwise, cut the <b>second</b> wire.'])}
  <h2>4 wires</h2>${rules(['If there is exactly one <b>red</b> wire and the last digit of the serial number is <b>odd</b>, cut the red wire.', 'Otherwise, if there are no <b>blue</b> wires, cut the <b>first</b> wire.', 'Otherwise, if the last wire is <b>black</b>, cut the <b>second</b> wire.', 'Otherwise, cut the <b>last blue</b> wire.'])}
  <h2>5 wires</h2>${rules(['If there are more than <b>two power cells</b> in total, cut the <b>fourth</b> wire.', 'Otherwise, if there are no <b>white</b> wires and at least one <b>black</b> wire, cut the <b>first black</b> wire.', 'Otherwise, if there are no <b>white</b> wires, cut the <b>last</b> wire.', 'Otherwise, cut the <b>second</b> wire.'])}
  <h2>6 wires</h2>${rules(['If there are no <b>yellow</b> wires, cut the <b>third</b> wire.', 'Otherwise, if the <b>AUX</b> indicator is <b>lit</b>, cut the <b>fifth</b> wire.', 'Otherwise, if there is exactly one <b>red</b> wire, cut the <b>last</b> wire.', 'Otherwise, cut the <b>fourth</b> wire.'])}`));

root.append(card('The Button', 'Press it once, at the right moment', `
  <p class="lead">Look at the button's <b>colour</b> and the <b>word</b> on it. Use the first rule that applies. A small timer is shown next to the button.</p>
  ${rules(['A <b>red</b> button that says <b>STOP</b>: press it when the two seconds digits <b>add up to 7</b> (for example 2:16, 1:25 or 0:43).', 'A <b>blue</b> button (any word): press it when the <b>last digit</b> of the timer is the same as the <b>number of power cells</b>.', 'A button that says <b>GO</b>, when the serial number contains a <b>vowel</b>: press it <b>straight away</b>.', 'If any <b>lit</b> indicator has the letter <b>R</b> in its label: press it when the last digit of the timer is <b>0</b>.', 'Otherwise: press it <b>straight away</b>.'])}
  <p class="tip">Tip: count down out loud together, "three, two, one, press".</p>`));

const kp = el('div', { className: 'keycols' });
B.KEY_COLUMNS.forEach((col, ci) => {
  const c = el('div', { className: 'keycol' });
  c.append(html('div', 'colhead', `Column ${ci + 1}`));
  col.forEach((g) => c.append(canvas(56, 56, (x) => { x.fillStyle = '#fff'; x.fillRect(0, 0, 56, 56); x.strokeStyle = '#999'; x.lineWidth = 1; x.strokeRect(0.5, 0.5, 55, 55); glyph(x, g, 28, 28, 40, '#111'); })));
  kp.append(c);
});
root.append(card('Keypad', 'Press four symbols in order', `<p class="lead">The keypad shows four symbols. Exactly <b>one</b> column below contains all four. Press the four symbols in the order they appear in that column, from <b>top to bottom</b>.</p>`, kp,
  '<p class="tip">Describe the shapes in words ("a moon", "an hourglass") and cross off columns that don\'t match.</p>'));

const lampTable = (title, map) => `<table class="lamps"><caption>${title}</caption><tr><th>Lamp flashes</th>${B.LAMP_COLOURS.map((c) => `<td class="${c}">${c}</td>`).join('')}</tr><tr><th>Press</th>${B.LAMP_COLOURS.map((c) => `<td class="${map[c]}"><b>${map[c]}</b></td>`).join('')}</tr></table>`;
root.append(card('Signal Lamps', 'Repeat the sequence, translated', `
  <p class="lead">The lamps flash a sequence. Do <b>not</b> press the colour you see: press the colour it maps to in the table.</p>
  <p>Stage 1 flashes one colour. Each stage adds one more, and the whole sequence must be entered every time. The lights on the right show the stage. A wrong press is a strike and the stage starts again.</p>
  <h2>Count all the power cells</h2>
  ${lampTable('An even number of power cells (zero counts as even)', B.LAMP_MAP.even)}
  ${lampTable('An odd number of power cells', B.LAMP_MAP.odd)}`));

const morse = Object.entries(B.MORSE).map(([k, v]) => `<div class="mc"><b>${k}</b><span>${[...v].map((s) => (s === '.' ? '<i class="dot"></i>' : '<i class="dash"></i>')).join('')}</span></div>`).join('');
root.append(card('Radio', 'Decode the Morse, tune in, send', `
  <p class="lead">The amber lamp flashes a word in Morse code, over and over. A long pause comes before the first letter. Decode the word, find it below, tune the radio to that channel with the arrows, then press <b>SEND</b>.</p>
  <p>A short flash is a dot <i class="dot"></i> and a long flash is a dash <i class="dash"></i>. The radio also beeps along with the lamp.</p>
  <div class="morse">${morse}</div>
  <table class="words"><tr><th>Word</th><th>Channel</th><th>Word</th><th>Channel</th></tr>${[0, 1, 2, 3, 4, 5].map((i) => `<tr><td>${B.RADIO_WORDS[i][0]}</td><td>${B.RADIO_WORDS[i][1]}</td><td>${B.RADIO_WORDS[i + 6][0]}</td><td>${B.RADIO_WORDS[i + 6][1]}</td></tr>`).join('')}</table>`));

const mazes = el('div', { className: 'mazes' });
B.MAZES.forEach((m, mi) => {
  const S = 34, P = 10, N = B.MAZE_N, size = N * S + 2 * P;
  const box = el('div', { className: 'maze' });
  box.append(html('div', 'colhead', `Maze ${mi + 1}`));
  box.append(canvas(size, size, (x) => {
    x.fillStyle = '#fff'; x.fillRect(0, 0, size, size);
    for (let y = 0; y < N; y++) for (let xx = 0; xx < N; xx++) { x.fillStyle = '#bbb'; x.beginPath(); x.arc(P + xx * S + S / 2, P + y * S + S / 2, 2, 0, 7); x.fill(); }
    for (const [rx, ry] of m.rings) { x.strokeStyle = '#1a9a3a'; x.lineWidth = 3; x.beginPath(); x.arc(P + rx * S + S / 2, P + ry * S + S / 2, 10, 0, 7); x.stroke(); }
    x.strokeStyle = '#111'; x.lineWidth = 3; x.lineCap = 'round';
    x.strokeRect(P, P, N * S, N * S);
    for (let y = 0; y < N; y++) for (let xx = 0; xx < N; xx++) {
      const w = m.walls[y][xx], X0 = P + xx * S, Y0 = P + y * S;
      if (w.r && xx < N - 1) { x.beginPath(); x.moveTo(X0 + S, Y0); x.lineTo(X0 + S, Y0 + S); x.stroke(); }
      if (w.d && y < N - 1) { x.beginPath(); x.moveTo(X0, Y0 + S); x.lineTo(X0 + S, Y0 + S); x.stroke(); }
    }
  }));
  mazes.append(box);
});
root.append(card('Maze', 'Guide the square to the triangle', `<p class="lead">Find the maze whose two <b>green rings</b> are in the same places as on the module. Then guide the <b>white square</b> to the <b>red triangle</b> with the arrow buttons.</p><p>The walls only appear on this card. Walking into a wall is a strike.</p>`, mazes,
  '<p class="tip">Say moves one at a time: "up… now right… right again".</p>'));
