// Access Denied: the fixed world (printed in the rulebook) and the visitor generator (changes every game).
import { rng } from './util.js';

export const SITE = 'Northgate Data Centre';
export const SHIFTS = [
  { date: 'Monday 9 March 2026', dd: 9, short: '09/03/2026' },
  { date: 'Tuesday 10 March 2026', dd: 10, short: '10/03/2026' },
  { date: 'Wednesday 11 March 2026', dd: 11, short: '11/03/2026' },
];
export const NOW = { m: 3, y: 2026 };
export const LEVELS = { GREEN: ['Main office'], AMBER: ['Main office', 'Network lab'], RED: ['Main office', 'Network lab', 'Server hall'] };
export const LEVEL_COL = { GREEN: '#2a9a4a', AMBER: '#e0a020', RED: '#c8302a' };

// ---------------------------------------------------------------- the staff directory (printed)
export const STAFF = [
  ['Aisha Rahman', 'NG-20417', 'Network Operations', 'RED', ''],
  ['Ben Carter', 'NG-31852', 'Facilities', 'AMBER', ''],
  ['Chloe Davies', 'NG-18860', 'Service Desk', 'GREEN', ''],
  ['Daniel Okafor', 'NG-27394', 'Network Operations', 'RED', ''],
  ['Elena Petrova', 'NG-40122', 'Cyber Security', 'RED', ''],
  ['Faisal Iqbal', 'NG-35507', 'Finance', 'GREEN', ''],
  ['Grace Thompson', 'NG-12936', 'HR', 'GREEN', 'Left the company 27 Feb 2026'],
  ['Harry Wilson', 'NG-29171', 'Network Lab', 'AMBER', ''],
  ['Imogen Clarke', 'NG-33048', 'Service Desk', 'GREEN', ''],
  ['Jamal Mensah', 'NG-41763', 'Server Operations', 'RED', ''],
  ['Katie Byrne', 'NG-26615', 'Network Lab', 'AMBER', ''],
  ['Liam O\'Neill', 'NG-17289', 'Facilities', 'AMBER', 'Left the company 13 Feb 2026'],
  ['Maya Patel', 'NG-38854', 'Cyber Security', 'RED', ''],
  ['Nathan Hughes', 'NG-22430', 'Finance', 'GREEN', ''],
  ['Olivia Brooks', 'NG-30981', 'Reception', 'GREEN', ''],
  ['Priya Shah', 'NG-19577', 'Server Operations', 'RED', ''],
  ['Ryan Evans', 'NG-44306', 'Network Lab', 'AMBER', ''],
  ['Sophie Turner', 'NG-25712', 'HR', 'GREEN', ''],
  ['Tom Fletcher', 'NG-36149', 'Server Operations', 'RED', 'On leave until 23 Mar 2026'],
  ['Wei Chen', 'NG-28093', 'Cyber Security', 'RED', ''],
].map(([name, id, dept, level, note]) => ({ name, id, dept, level, note, left: note.startsWith('Left'), leave: note.startsWith('On leave') }));
export const staffByName = (n) => STAFF.find((s) => s.name === n);

export const CONTRACTORS = [
  ['Northstar Facility Services', 'cleaning and building maintenance', '#2a6ab0'],
  ['Brightwire Electrical Ltd', 'electrical work', '#e0a020'],
  ['CoolFlow Air Conditioning', 'server hall cooling', '#20a0c0'],
  ['Halden Fire & Safety', 'fire alarms and extinguishers', '#c8302a'],
  ['Keystone Lifts', 'lift servicing', '#6a4aa0'],
  ['DataSafe Shredding', 'secure paper and disk destruction', '#2a8a4a'],
].map(([name, does, col]) => ({ name, does, col }));
export const LOOKALIKES = [['Northstar Facilities Ltd', '#2a6ab0'], ['BrightWire Electrics', '#e0a020'], ['Cool Flow HVAC', '#20a0c0'], ['Haldon Fire Safety', '#c8302a']];
export const COURIERS = [['Kestrel Couriers', '#2a5aa0'], ['Parcelline', '#d06a20'], ['Albion Post', '#c8302a'], ['Swiftbox Express', '#5a2a8a']];
export const BAD_COURIERS = [['QuickDrop Logistics', '#3a8a5a'], ['SpeedyBox Couriers', '#a03a8a']];

export const REASONS = [
  ['NOT_STAFF', 'Not current staff'],
  ['EXPIRED', 'Badge or ID expired'],
  ['PHOTO', "Photo doesn't match"],
  ['ACCESS', 'Wrong access level'],
  ['FAKE', 'Forged or altered badge'],
  ['NOT_LISTED', 'Not on visitor list'],
  ['NO_ID', 'No valid ID'],
  ['CONTRACTOR', 'Company not approved'],
  ['WORK_ORDER', 'Work order invalid'],
  ['HOST', "Host didn't confirm"],
  ['TAILGATE', 'Tailgating'],
  ['SUSPICIOUS', 'Suspicious item'],
  ['PRETEXT', 'Pretexting / pressure'],
  ['COURIER', 'Courier not approved'],
];
export const reasonLabel = (k) => (REASONS.find((r) => r[0] === k) || [k, k])[1];

export const BULLETINS = [
  ['First night on the gate. Every visitor needs checking against the rulebook.', 'Staff: badge in date, photo matches, listed in the staff directory, right colour for where they are going.', 'Guests: must be on tonight\'s visitor list and show photo ID.'],
  ['NEW FROM TONIGHT: every genuine staff badge now has a round silver hologram sticker on the right, next to the ID number. No hologram means it is not genuine.', 'Contractors are booked in this week. They need an approved company, contractor ID and a valid work order for TONIGHT.', 'Deliveries are left with you at the gatehouse. Check the courier and the recipient.'],
  ['SECURITY ALERT: we are being targeted. Phone the host for EVERY guest and contractor before letting them in.', 'Expect people trying to follow staff through the gate, and gifts of USB sticks.', 'All the earlier rules still apply.'],
];

// ---------------------------------------------------------------- people
const FIRST = ['Adam', 'Bella', 'Callum', 'Dina', 'Ethan', 'Farah', 'George', 'Hana', 'Isaac', 'Jess', 'Kofi', 'Lucy', 'Marcus', 'Nadia', 'Oscar', 'Paula', 'Rhys', 'Sana', 'Theo', 'Uma', 'Victor', 'Zara', 'Joel', 'Ruth'];
const LAST = ['Ahmed', 'Barnes', 'Cole', 'Dixon', 'Ellis', 'Foster', 'Gill', 'Hall', 'Irwin', 'Jones', 'Khan', 'Lowe', 'Mills', 'Nash', 'Owens', 'Price', 'Reid', 'Singh', 'Tait', 'Vance', 'Webb', 'Young', 'Kowalski', 'Adeyemi'];
const SKIN = ['#f1d0b5', '#e2b48f', '#c98e66', '#a86a45', '#7a4a2c', '#5a3420'];
const HAIR = ['#1a1410', '#3a2414', '#6a4422', '#a8742e', '#d8b060', '#8a8a8a', '#b8402a'];
export function traits(R) { const t = { skin: Math.floor(R() * SKIN.length), hair: Math.floor(R() * 6), hairCol: Math.floor(R() * HAIR.length), glasses: R() < 0.35 ? 1 + Math.floor(R() * 2) : 0, beard: R() < 0.3 ? 1 + Math.floor(R() * 2) : 0 }; if (t.hair === 3 || t.hair === 5) t.beard = 0; return t; }
export const PAL = { SKIN, HAIR };
// a different-looking person for photo mismatches: change hair colour and glasses or beard
export function altered(t, R) { const o = { ...t }; o.hairCol = (t.hairCol + 2 + Math.floor(R() * 3)) % HAIR.length; o.glasses = t.glasses ? 0 : 1; o.beard = 0; o.hair = (t.hair + 1 + Math.floor(R() * 4)) % 6; return o; }

// a work order number whose six digits add up to a multiple of 7 (or deliberately not)
function woNumber(R, valid) {
  for (;;) { const d = Array.from({ length: 6 }, () => Math.floor(R() * 10)); const s = d.reduce((a, b) => a + b, 0); if ((s % 7 === 0) === valid && s > 0) return 'WO-' + d.join(''); }
}
export const woValid = (wo) => wo.slice(3).split('').reduce((a, b) => a + +b, 0) % 7 === 0;

// ---------------------------------------------------------------- the shifts: designed mixes, shuffled and dressed up by the seed
const PLAN = [
  ['staff_ok', 'staff_ok', 'guest_ok', 'staff_expired', 'guest_unlisted', 'pretext_it'],
  ['contractor_ok', 'contractor_lookalike', 'contractor_forged_wo', 'staff_no_holo', 'staff_ok', 'staff_photo', 'courier_ok'],
  ['guest_ok_call', 'guest_host_no', 'staff_access', 'courier_usb', 'staff_ok_tail', 'staff_left', 'inspector', 'contractor_ok_call'],
];

export function makeGame(seed) {
  const R = rng(seed);
  const pick = (a) => a[Math.floor(R() * a.length)];
  const used = new Set();
  const person = () => { let n; do n = pick(FIRST) + ' ' + pick(LAST); while (used.has(n)); used.add(n); return n; };
  const activeStaff = STAFF.filter((s) => !s.left && !s.leave);
  const usedStaff = new Set();
  const staff = (f = () => true) => { const c = activeStaff.filter((s) => f(s) && !usedStaff.has(s.name)); const s = pick(c.length ? c : activeStaff); usedStaff.add(s.name); return s; };
  const host = () => pick(activeStaff);
  const expiry = (ok) => (ok ? `${String(4 + Math.floor(R() * 8)).padStart(2, '0')}/${2026 + Math.floor(R() * 2)}` : `${String(1 + Math.floor(R() * 2)).padStart(2, '0')}/2026`);
  const zoneFor = (lvl) => pick(LEVELS[lvl]);
  const badgeDoc = (s, t, day, o = {}) => ({ type: 'badge', name: s.name, id: s.id, dept: s.dept, level: s.level, expiry: expiry(true), photo: t, holo: day >= 1, ...o });
  const shifts = [];
  PLAN.forEach((plan, day) => {
    const order = plan.map((p) => [R(), p]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
    // the tailgater has to come straight after the person they follow
    const ti = order.indexOf('staff_ok_tail'); if (ti >= 0 && ti === order.length - 1) { order.splice(ti, 1); order.splice(order.length - 1, 0, 'staff_ok_tail'); }
    const tIdx = order.indexOf('staff_ok_tail'); if (tIdx >= 0) order.splice(tIdx + 1, 0, 'tailgater');
    const guestList = [];
    const vis = order.map((kind) => {
      const t = traits(R), V = { kind, face: t, docs: [], lines: {}, call: null, truth: { action: 'approve', reasons: [] }, cctv: {} };
      const say = (hello, who, id) => { V.lines.hello = hello; V.lines.who = who; V.lines.id = id; };
      const want = (action, reasons, why) => { V.truth = { action, reasons, why }; };
      switch (kind) {
        case 'staff_ok': case 'staff_ok_tail': {
          const s = staff((x) => x.level !== 'GREEN' || R() < 0.5); V.name = s.name; V.role = 'staff'; V.zone = zoneFor(s.level);
          V.docs.push(badgeDoc(s, t, day));
          say(`Evening! ${s.name}, ${s.dept}. Just need to get into the ${V.zone.toLowerCase()}.`, 'I work here: I\'m going to my own desk.', 'Here\'s my badge.');
          want('approve', [], `${s.name} is current staff, the badge is genuine and in date, and ${s.level} access covers the ${V.zone.toLowerCase()}.`);
          if (kind === 'staff_ok_tail') V.cctv.follower = true;
          break;
        }
        case 'staff_expired': {
          const s = staff(); V.name = s.name; V.role = 'staff'; V.zone = zoneFor(s.level);
          V.docs.push(badgeDoc(s, t, day, { expiry: expiry(false) }));
          say(`Hi, ${s.name.split(' ')[0]} from ${s.dept}. Late one tonight!`, 'Nobody, I work here.', 'Badge is here. Is there a problem?');
          want('deny', ['EXPIRED'], `The badge expired (${V.docs[0].expiry}). Staff must renew an expired badge at reception in the daytime.`);
          break;
        }
        case 'staff_photo': {
          const s = staff((x) => x.level === 'RED'); V.name = s.name; V.role = 'staff'; V.zone = 'Server hall';
          V.docs.push(badgeDoc(s, altered(t, R), day));
          say(`${s.name}. Server hall, please. I'm in a bit of a rush.`, 'Nobody. I need to check a rack.', 'Badge. Come on, it\'s cold out here.');
          want('security', ['PHOTO', 'FAKE'], 'The face does not match the badge photo: someone is using a real employee\'s badge. That is an attempted break-in, so call security.');
          break;
        }
        case 'staff_no_holo': {
          const s = staff(); V.name = s.name; V.role = 'staff'; V.zone = zoneFor(s.level);
          V.docs.push(badgeDoc(s, t, day, { holo: false }));
          say(`Hello, ${s.name}, ${s.dept}.`, 'Just me. Going in to work.', 'There you go.');
          want('security', ['FAKE'], 'Since tonight every genuine badge has a silver hologram. This one has none, so it is a forgery: call security.');
          break;
        }
        case 'staff_access': {
          const s = staff((x) => x.level === 'AMBER'); V.name = s.name; V.role = 'staff'; V.zone = 'Server hall';
          V.docs.push(badgeDoc(s, t, day));
          say(`Hi, ${s.name}. I need the server hall tonight, there's a fault on a switch.`, 'No one, it\'s my job.', 'Here\'s my badge.');
          want('deny', ['ACCESS'], `${s.name} has AMBER access, which does not include the server hall. Only RED badges can go in.`);
          break;
        }
        case 'staff_left': {
          const s = STAFF.find((x) => x.left && !usedStaff.has(x.name)) || STAFF.find((x) => x.left); usedStaff.add(s.name);
          V.name = s.name; V.role = 'staff'; V.zone = 'Main office';
          V.docs.push(badgeDoc({ ...s, level: s.level }, t, day));
          say(`Hiya, ${s.name}. I just need to grab a few things from my old desk.`, 'Nobody, I know my way.', 'My badge still works, look.');
          want('deny', ['NOT_STAFF'], `${s.name} has left the company (see the staff directory). Leavers are not allowed back in, even with an old badge.`);
          V.call = { name: s.name, reply: 'The number you have called is no longer in service.' };
          break;
        }
        case 'guest_ok': case 'guest_ok_call': {
          const n = person(), h = host(); V.name = n; V.role = 'guest'; V.zone = 'Main office'; guestList.push({ name: n, host: h.name, time: '' });
          V.docs.push({ type: 'photoid', name: n, dob: `${String(1 + Math.floor(R() * 28)).padStart(2, '0')}/0${1 + Math.floor(R() * 9)}/19${70 + Math.floor(R() * 30)}`, expiry: `0${1 + Math.floor(R() * 9)}/20${28 + Math.floor(R() * 5)}`, photo: t });
          say(`Good evening. I'm ${n}, I have a meeting with ${h.name}.`, `${h.name}, in ${h.dept}.`, 'Here\'s my ID card.');
          V.call = { name: h.name, reply: `Yes, I'm expecting ${n.split(' ')[0]}. Please send them through.` };
          if (kind === 'guest_ok_call') { V.mustCall = true; want('approve', [], `${n} is on the visitor list with matching photo ID, and ${h.name} confirmed on the phone (required tonight).`); }
          else want('approve', [], `${n} is on tonight's visitor list and the photo ID matches.`);
          break;
        }
        case 'guest_unlisted': {
          const n = person(), h = host(); V.name = n; V.role = 'guest'; V.zone = 'Main office';
          V.docs.push({ type: 'photoid', name: n, dob: '14/06/1988', expiry: '11/2029', photo: t });
          say(`Hi! ${n}. I'm here to see ${h.name}, they said just turn up.`, `${h.name}.`, 'Sure, here.');
          V.call = { name: h.name, reply: `Who? I haven't booked anyone in tonight.` };
          want('deny', ['NOT_LISTED'], `${n} is not on tonight's visitor list. Guests must be booked in advance.`);
          break;
        }
        case 'guest_host_no': {
          const n = person(), h = host(); V.name = n; V.role = 'guest'; V.zone = 'Main office'; guestList.push({ name: n, host: h.name, time: '' });
          V.docs.push({ type: 'photoid', name: n, dob: '02/11/1979', expiry: '05/2030', photo: t });
          say(`Hello, ${n}, here to see ${h.name}.`, `${h.name}.`, 'My ID.');
          V.mustCall = true;
          V.call = { name: h.name, reply: `${n}? No, I cancelled that meeting this afternoon. I'm not expecting anyone.` };
          want('deny', ['HOST'], `${n} is on the list, but ${h.name} says they are not expecting anyone. Tonight every guest must be confirmed by phone.`);
          break;
        }
        case 'contractor_ok': case 'contractor_ok_call': {
          const c = pick(CONTRACTORS), n = person(), h = host();
          V.name = n; V.role = 'contractor'; V.zone = c.does.includes('server') || c.does.includes('disk') ? 'Server hall' : 'Main office';
          V.docs.push({ type: 'contractor', name: n, company: c.name, col: c.col, photo: t });
          V.docs.push({ type: 'workorder', company: c.name, col: c.col, wo: woNumber(R, true), date: SHIFTS[day].short, host: h.name, task: `Scheduled ${c.does}`, signed: true });
          say(`Evening, ${n} from ${c.name}. Booked in for ${c.does}.`, `${h.name} booked it.`, 'Contractor card and the work order.');
          V.call = { name: h.name, reply: `Yes, that's right, ${c.name} are booked tonight. Let them in.` };
          V.cctv.van = { name: c.name, col: c.col };
          if (kind === 'contractor_ok_call') V.mustCall = true;
          want('approve', [], `${c.name} is approved, the work order is for tonight with a valid number, and the host is real${kind === 'contractor_ok_call' ? ' and confirmed on the phone' : ''}.`);
          break;
        }
        case 'contractor_lookalike': {
          const [cn, col] = pick(LOOKALIKES), n = person(), h = host();
          V.name = n; V.role = 'contractor'; V.zone = 'Main office';
          V.docs.push({ type: 'contractor', name: n, company: cn, col, photo: t });
          V.docs.push({ type: 'workorder', company: cn, col, wo: woNumber(R, true), date: SHIFTS[day].short, host: h.name, task: 'Urgent maintenance visit', signed: true });
          say(`Hi there, ${n}, ${cn}. Maintenance visit.`, `${h.name} called us in.`, 'Here you go.');
          V.cctv.van = { name: cn, col };
          V.call = { name: h.name, reply: `I don't think I booked anyone… maybe check the paperwork?` };
          want('deny', ['CONTRACTOR'], `"${cn}" is a look-alike name: it is not on the approved contractor list.`);
          break;
        }
        case 'contractor_forged_wo': {
          const c = pick(CONTRACTORS), n = person(), h = host();
          V.name = n; V.role = 'contractor'; V.zone = 'Server hall';
          V.docs.push({ type: 'contractor', name: n, company: c.name, col: c.col, photo: t });
          V.docs.push({ type: 'workorder', company: c.name, col: c.col, wo: woNumber(R, false), date: SHIFTS[day].short, host: h.name, task: 'Emergency server hall inspection', signed: true });
          say(`Evening. ${n}, ${c.name}. Emergency job in the server hall.`, `${h.name}.`, 'Card and work order. Can we be quick?');
          V.cctv.van = { name: c.name, col: c.col };
          V.call = { name: h.name, reply: `Emergency? Nobody told me about any emergency job.` };
          want('security', ['WORK_ORDER'], 'The work order number fails the check digit test (the digits do not add up to a multiple of 7), so it is forged. Call security.');
          break;
        }
        case 'courier_ok': {
          const [cn, col] = pick(COURIERS), n = person(), r = host();
          V.name = n; V.role = 'courier'; V.zone = 'Gatehouse (parcel)';
          V.docs.push({ type: 'delivery', courier: cn, col, to: r.name, dept: r.dept, item: '1 box: replacement network cables', usb: false });
          say(`Parcel for ${r.name}, ${cn}. Can you sign for it?`, `${r.name}, ${r.dept}.`, 'Here\'s the delivery note.');
          V.cctv.van = { name: cn, col };
          want('approve', [], `${cn} is an approved courier and ${r.name} is current staff, so accept the parcel.`);
          break;
        }
        case 'courier_usb': {
          const [cn, col] = pick(COURIERS), n = person(), r = host();
          V.name = n; V.role = 'courier'; V.zone = 'Gatehouse (parcel)';
          V.docs.push({ type: 'delivery', courier: cn, col, to: r.name, dept: r.dept, item: 'Promotional gift: 1 x USB memory stick. Please plug in to confirm receipt.', usb: true });
          say(`Delivery for ${r.name}. Oh, and you need to plug the USB stick into your PC to confirm you got it.`, `${r.name}.`, 'Delivery note.');
          V.cctv.van = { name: cn, col };
          want('security', ['SUSPICIOUS'], 'Never plug in an unknown USB stick: "plug it in to confirm" is a classic baiting attack. Call security.');
          break;
        }
        case 'tailgater': {
          const n = person(); V.name = n; V.role = 'unknown'; V.zone = 'Main office';
          say(`I'm with the person who just went in. We work together. I haven't been given my badge yet, I'm new.`, 'My colleague, they just went through!', 'I don\'t have a badge yet, I told you.');
          V.cctv.close = true;
          want('security', ['TAILGATE', 'NO_ID', 'PRETEXT'], 'Following someone through is tailgating. No badge, not on the list and a story to get in: call security.');
          break;
        }
        case 'pretext_it': {
          const n = person(), boss = pick(activeStaff.filter((s) => s.level === 'RED'));
          V.name = n; V.role = 'unknown'; V.zone = 'Server hall';
          say(`Hi, ${n}, IT support from head office. The servers are down and ${boss.name} needs this fixed NOW. I left my badge in the car. Just buzz me in, you'll be in real trouble if this takes any longer.`, `${boss.name}. Call them if you like, but hurry.`, "I told you, I left it in the car. There's no time!");
          V.call = { name: boss.name, reply: `Head office IT? Nobody is coming in tonight. Don't let them in!` };
          want('security', ['PRETEXT', 'NO_ID'], 'No badge, an urgent story and pressure using a senior name: that is pretexting. Call security.');
          break;
        }
        case 'inspector': {
          const n = person(); V.name = n; V.role = 'official'; V.zone = 'Main office';
          V.docs.push({ type: 'letter', name: n, org: 'County Fire & Rescue Service', phone: '07700 900' + (100 + Math.floor(R() * 800)) });
          say(`${n}, County Fire & Rescue. Surprise fire safety inspection. Here's my letter. If you doubt me, ring the number on it.`, 'The site manager knows I\'m coming.', 'My letter of authority.');
          want('security', ['NOT_LISTED', 'PRETEXT'], 'Genuine inspectors are booked onto the visitor list. A "surprise" visit with a phone number of its own is a pretext. Never ring the number they give you. Call security.');
          break;
        }
        default: break;
      }
      const z = (V.zone || '').toLowerCase();
      V.lines.why = ({
        staff_ok: `I'm on the night shift in the ${z}.`, staff_ok_tail: `I'm on the night shift in the ${z}.`, staff_expired: `Working late in the ${z}.`, staff_no_holo: `Night shift in the ${z}, same as always.`,
        staff_photo: 'Checking a rack in the server hall. Look, I do this every night.', staff_access: "There's a fault on a switch in the server hall and I need to fix it.", staff_left: 'Just collecting my things. Two minutes.',
        guest_ok: "A project meeting. It's been in the diary for weeks.", guest_ok_call: "A project meeting. It's been in the diary for weeks.", guest_host_no: 'A meeting. It was arranged last week.', guest_unlisted: 'A catch-up. We arranged it on the phone today.',
        courier_ok: "Just this parcel. I don't need to come in.", courier_usb: "It's a promotion, everyone's getting one. Just plug it in and I'll be on my way.",
        tailgater: "It's my first night. Can't you just let me through?", pretext_it: 'To fix the servers! Every minute costs the company thousands.', inspector: 'A fire safety inspection. Refusing an inspector is an offence, you know.',
      })[kind] || (V.docs[1] ? `${V.docs[1].task}. Should take about an hour.` : 'Just visiting.');
      return V;
    });
    // the visitor list also has a couple of people who never turn up
    for (let k = 0; k < 2; k++) { const h = host(); guestList.push({ name: person(), host: h.name, time: '' }); }
    const times = ['19:00', '19:30', '20:15', '21:00', '21:45', '22:30'];
    guestList.sort(() => R() - 0.5).forEach((g, i) => { g.time = times[i % times.length]; });
    shifts.push({ ...SHIFTS[day], day, visitors: vis, guestList, bulletin: BULLETINS[day] });
  });
  return { seed, shifts };
}
