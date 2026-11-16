// The printed rulebook: seven A5 cards, built from the same data and drawings as the game.
import * as D from './data.js';
import { drawDoc, DOC_SIZE } from './art.js';

const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); Object.assign(e, attrs); for (const k of kids) e.append(k); return e; };
const html = (tag, cls, inner) => { const e = document.createElement(tag); if (cls) e.className = cls; e.innerHTML = inner; return e; };
function card(n, title, sub, ...kids) {
  const p = el('section', { className: 'card' });
  p.append(html('header', '', `<div class="bar"></div><div class="num">CARD ${n} OF 7</div><h1>${title}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}`));
  kids.forEach((k) => p.append(typeof k === 'string' ? html('div', '', k) : k));
  p.append(html('footer', '', `ACCESS DENIED · ${D.SITE} gatehouse rulebook · card ${n}: ${title}`));
  return p;
}
function docCanvas(d, wmm) {
  const [w, h] = DOC_SIZE[d.type], c = el('canvas', { width: w, height: h });
  c.style.width = wmm + 'mm'; c.style.height = (wmm * h) / w + 'mm';
  drawDoc(c.getContext('2d'), d); return c;
}
const root = document.getElementById('manual');
const chip = (l) => `<span class="chip ${l}">${l}</span>`;

root.append(card(1, 'How to play', 'Read this card out to everyone first', `
  <p class="lead">You guard the only gate into ${D.SITE}. Visitors arrive one at a time. Some are genuine. Some have made an honest mistake. Some are attackers trying to talk their way in.</p>
  <h2>Roles</h2>
  <p><b>The gate officer</b> holds the Surface, talks to the visitor and uses the stamps. The gate officer must <b>not</b> read these cards.</p>
  <p><b>The checkers</b> hold these cards. Share them out so nobody has them all. Tell the officer what to ask, what to look at and which stamp to use.</p>
  <h2>The three stamps</h2>
  <table class="plain"><tr><th class="ok">APPROVE</th><td>Everything checks out on every card that applies.</td></tr>
  <tr><th class="no">DENY</th><td>Something is wrong, but it looks like an honest mistake: an expired badge, not on the list, the wrong access colour, a company that is not approved.</td></tr>
  <tr><th class="sec">CALL SECURITY</th><td>Someone is trying to trick you: a forged or altered document, someone else's badge, following another person in, pressure and excuses with no ID, or anything you are asked to plug in.</td></tr></table>
  <h2>Round the room</h2>
  <ul><li><b>Window and documents:</b> the visitor, three questions to ask, and their papers (click one to look closer).</li><li><b>Tonight:</b> the date, the expected visitors and the supervisor's bulletin, which adds new rules each night.</li><li><b>CCTV and phone:</b> the road up to the gate, and an internal line to the visitor's host.</li><li><b>Decision desk:</b> the stamps.</li></ul>
  <p class="tip">Nothing is timed. Check everything. Let three attackers in during one shift and you are off the gate.</p>`));

const sample = { type: 'badge', name: 'Aisha Rahman', id: 'NG-20417', dept: 'Network Operations', level: 'RED', expiry: '09/2026', photo: { skin: 2, hair: 5, hairCol: 0, glasses: 1, beard: 0 }, holo: true };
const badgeRow = el('div', { className: 'badgerow' });
badgeRow.append(docCanvas(sample, 38));
badgeRow.append(html('ol', 'rules', `
  <li><b>Listed:</b> the name and ID number are both in the staff directory (card 3), exactly as printed, and there is no note against them.</li>
  <li><b>In date:</b> the badge is valid until the end of the month shown. Tonight's date is on the TONIGHT screen.</li>
  <li><b>Same person:</b> the face at the window matches the photo: hair, glasses, beard.</li>
  <li><b>Right colour:</b> the badge colour allows the area they want to go to (table below).</li>
  <li><b>Hologram:</b> only when the bulletin says so. A round silver sticker on the right, next to the ID number.</li>`));
root.append(card(2, 'Staff badges', 'Five checks for anyone who says they work here', badgeRow, `
  <h2>Access colours</h2>
  <table class="grid"><tr><th>Badge</th><th>Main office</th><th>Network lab</th><th>Server hall</th></tr>
  <tr><td>${chip('GREEN')}</td><td>yes</td><td>no</td><td>no</td></tr><tr><td>${chip('AMBER')}</td><td>yes</td><td>yes</td><td>no</td></tr><tr><td>${chip('RED')}</td><td>yes</td><td>yes</td><td>yes</td></tr></table>
  <h2>What to do</h2>
  <ul><li>Expired badge, or wrong colour for the area: <b>deny</b>. They can sort it out at reception in the daytime.</li>
  <li>Left the company, or on leave: <b>deny</b>, even if the badge looks fine.</li>
  <li>The face does not match the photo, or the badge is missing something a genuine badge has: <b>call security</b>.</li>
  <li>No badge at all means they are not coming in as staff, whatever the story.</li></ul>
  <p class="tip">Ask "where are you going tonight?" The colour check depends on the answer.</p>`));

root.append(card(3, 'Staff directory', 'Current at 9 March 2026', `
  <table class="dir"><tr><th>Name</th><th>ID</th><th>Department</th><th>Access</th></tr>
  ${D.STAFF.map((s) => `<tr class="${s.note ? 'noted' : ''}"><td>${s.name}${s.note ? `<br><i>${s.note}</i>` : ''}</td><td class="mono">${s.id}</td><td>${s.dept}</td><td>${chip(s.level)}</td></tr>`).join('')}</table>
  <p class="tip">A host must be someone on this list with no note against their name.</p>`));

root.append(card(4, 'Guests', 'Anyone visiting who is not staff, a contractor or a courier', `
  <p class="lead">A guest gets in only if <b>all</b> of these are true.</p>
  <ol class="rules"><li>Their name is on tonight's <b>expected visitors</b> list (the TONIGHT screen), spelt the same.</li>
  <li>They show <b>photo ID</b> in the same name, in date, and the photo matches their face.</li>
  <li>The person they are visiting (their <b>host</b>) is current staff on card 3.</li>
  <li>If the bulletin says to phone hosts: the host <b>confirms on the phone</b> that they are expecting them.</li></ol>
  <h2>Officials and inspectors</h2>
  <p>Police, fire inspectors, auditors and head-office staff are guests too. Genuine ones are booked onto the visitor list in advance. A uniform, a letter or a confident manner is not a booking.</p>
  <h2>The phone</h2>
  <ul><li>The gatehouse phone uses the internal directory, so you always reach the real member of staff.</li>
  <li><b>Never</b> ring a number the visitor gives you or one printed on their own paperwork. The person who answers could be their accomplice.</li>
  <li>If the host says no, or does not know them: deny.</li></ul>
  <h2>What to do</h2>
  <ul><li>Not on the list, no photo ID, or the host says no: <b>deny</b>.</li><li>Not on the list <b>and</b> pushing hard to get in, or asking you to ring their own number: <b>call security</b>.</li></ul>`));

const woOk = 'WO-482610', woBad = 'WO-482611';
root.append(card(5, 'Contractors', 'Cleaners, electricians, engineers', `
  <p class="lead">A contractor needs a <b>contractor card</b> and a <b>work order</b>, and both must pass.</p>
  <h2>Approved contractors</h2>
  <table class="grid">${D.CONTRACTORS.map((c) => `<tr><td><b>${c.name}</b></td><td>${c.does}</td></tr>`).join('')}</table>
  <p>The company name must match <b>exactly</b>, on the card, the work order and the van. Attackers use names that are nearly right.</p>
  <h2>The work order</h2>
  <ol class="rules"><li><b>Date of visit</b> is tonight's date.</li><li><b>Booked by</b> is current staff on card 3.</li><li>It is <b>signed</b>.</li>
  <li><b>The number is genuine.</b> Add up its six digits. A genuine number adds up to a multiple of 7 (7, 14, 21, 28, 35, 42…).</li></ol>
  <table class="plain"><tr><th class="ok mono">${woOk}</th><td>4+8+2+6+1+0 = 21. 21 is 3 × 7. Genuine.</td></tr><tr><th class="sec mono">${woBad}</th><td>4+8+2+6+1+1 = 22. Not a multiple of 7. Forged.</td></tr></table>
  <h2>What to do</h2>
  <ul><li>Company not on the list, or wrong date: <b>deny</b>.</li><li>A number that fails the test is a forgery: <b>call security</b>.</li><li>If the bulletin says to phone hosts, phone the person who booked the work.</li></ul>`));

root.append(card(6, 'Deliveries', 'Parcels, post and couriers', `
  <p class="lead">Couriers never come through the gate. The parcel stays with you at the gatehouse.</p>
  <h2>Approved couriers</h2>
  <table class="grid">${D.COURIERS.map((c) => `<tr><td><b>${c[0]}</b></td></tr>`).join('')}</table>
  <h2>Accept a parcel (approve) only if</h2>
  <ol class="rules"><li>The courier is on the approved list, on the delivery note and the van.</li><li>It is addressed to <b>current staff</b> on card 3.</li><li>The contents are ordinary: cables, paper, parts.</li></ol>
  <h2>Never</h2>
  <ul><li>Never plug in, scan or open anything because a courier asks you to. USB sticks, "free gifts" and "plug it in to confirm" are a well-known attack called <b>baiting</b>: the stick installs malware the moment it is plugged in.</li>
  <li>Never let a courier carry it in "to save you the trouble".</li></ul>
  <h2>What to do</h2>
  <ul><li>Courier not approved, or the person it is for is not current staff: <b>deny</b> the parcel.</li><li>Anything you are asked to plug in, or any gift of a USB stick: <b>call security</b>.</li></ul>
  <p class="tip">Look at the CCTV: does the van match the paperwork?</p>`));

root.append(card(7, 'Red flags', 'How people talk their way past a gate', `
  <p class="lead">Attackers rarely break in. They ask nicely, or loudly, and someone lets them through. This is called <b>social engineering</b>.</p>
  <table class="plain flags">
  <tr><th>Urgency</th><td>"There's no time!" "The servers are down!" Real emergencies still go through the proper checks.</td></tr>
  <tr><th>Authority</th><td>Dropping a senior name, a uniform, an official letter. "You'll be in real trouble."</td></tr>
  <tr><th>Excuses</th><td>"I left my badge in the car." "I'm new, I haven't got one yet." No ID means no entry.</td></tr>
  <tr><th>Tailgating</th><td>Walking in close behind someone who has been approved. "I'm with them." Watch the CCTV for a second person. One badge, one person.</td></tr>
  <tr><th>Their own proof</th><td>"Ring this number and they'll confirm." Only use the internal phone.</td></tr>
  <tr><th>Gifts</th><td>Free USB sticks, chargers, anything to plug in.</td></tr>
  <tr><th>Nearly right</th><td>A company name one word different. A badge that looks right but is missing a detail.</td></tr></table>
  <h2>Any red flag with no valid ID or booking: call security</h2>
  <p>A story to get in, used on purpose, is called <b>pretexting</b>. Being polite and being firm are not opposites: "I'm sorry, I can't let you in without that" is always a good answer.</p>
  <h2>Choosing the reason</h2>
  <p>When you deny or call security, the officer picks the main reason. Pick the one that best fits what was wrong:</p><p class="reasons">${D.REASONS.map((r) => r[1]).join(' · ')}</p>`));
