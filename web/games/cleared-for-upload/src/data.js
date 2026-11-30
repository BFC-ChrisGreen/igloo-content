// Cleared for Upload: all the fixed content of the room.
export const COMPANY = 'Kestrel Avionics Ltd';
export const UPDATE = 'Flight display software 4.2';
export const AIRCRAFT = 'G-KSTL';

// ---------------------------------------------------------------- 1. requirements (Raj's PC)
// kind: 0 safety, 1 security, 2 usability (human-computer interaction)
export const KINDS = ['Safety', 'Security', 'Usability'];
export const KIND_COL = ['#c3262c', '#1d4fb8', '#7a3fa0'];
export const REQS = [
  ['REQ-01', 'If an engine sensor fails, the display must show a warning within 1 second.', 0, 'A late or missing warning could put the aircraft in danger: that makes it safety.'],
  ['REQ-02', 'Only engineers with a valid login can upload new software.', 1, 'This is about stopping the wrong people getting in: that makes it security.'],
  ['REQ-03', 'Warnings are shown in red, cautions in amber and information in white.', 2, 'This is about how easily the crew can read the screen: that makes it usability.'],
  ['REQ-04', 'The autopilot must let go within half a second of the pilot taking the controls.', 0, 'If the autopilot fights the pilot, people could be hurt: that makes it safety.'],
  ['REQ-05', 'Every software file is checked against its approved checksum before it is loaded.', 1, 'This protects the software from being swapped or tampered with: that makes it security.'],
  ['REQ-06', 'The pilot can silence an alarm with one press of a clearly labelled button.', 2, 'This is about the pilot using the system quickly and without confusion: that makes it usability.'],
  ['REQ-07', 'The fuel display must never show more fuel than there really is.', 0, 'Wrong fuel figures could lead the crew to run out of fuel: that makes it safety.'],
  ['REQ-08', 'The maintenance laptop locks after 3 wrong passwords.', 1, 'This stops someone guessing their way in: that makes it security.'],
];

// ---------------------------------------------------------------- 2. how bad could it be? (wall screen behind)
// Design Assurance Levels, A (worst) to E, as used for aircraft software
export const LEVELS = [
  ['A', 'Catastrophic', 'Could cause a crash or loss of life'],
  ['B', 'Hazardous', 'Serious injuries, or the crew can no longer be relied on'],
  ['C', 'Major', 'A lot of extra work for the crew, or minor injuries'],
  ['D', 'Minor', 'A little extra work or inconvenience'],
  ['E', 'No safety effect', 'Annoying, but no effect on safety'],
];
// [failure, correct level index]
export const FAILS = [
  ['The in-flight films won\'t play', 4],
  ['The autopilot won\'t let go when the pilot takes the controls', 0],
  ['The "fasten seatbelt" sign gets stuck on', 3],
  ['The engine fire warning appears late', 1],
  ['The weather radar picture freezes', 2],
];

// ---------------------------------------------------------------- 3. which version? (Claire's PC + in-tray)
export const APPROVED_SUM = '7F3A-91C2';
export const BUILDS = [
  { file: 'display_v4.1.bin', date: '12 Oct 2026', by: 'Build server', sum: '2B90-4417', note: 'The version on the aircraft now', ok: false, why: 'Version 4.1 is the one already on the aircraft. Tonight\'s job is to load the approved 4.2 update.' },
  { file: 'display_v4.2.bin', date: '03 Nov 2026', by: 'Build server', sum: '7F3A-91C2', note: 'Built and tested by the build server', ok: true },
  { file: 'display_v4.2-final.bin', date: '05 Nov 2026', by: 'Dan Fletcher', sum: '7F3A-91D2', note: 'Rebuilt on Dan\'s own laptop', ok: false, why: 'Look closely at the checksum: 91D2, not 91C2. One character different means it is not the approved file.' },
  { file: 'display_v4.2-final-FINAL.bin', date: '26 Nov 2026', by: 'Dan Fletcher', sum: 'C001-0FFE', note: '"Quick fix, no time for a change request"', ok: false, why: 'Newest isn\'t the same as approved. This file has no approved change request, no review and no testing.' },
];

// ---------------------------------------------------------------- 4. traceability (notice board)
// requirement -> design -> test. REQ-04 has no test.
export const TRACE = [
  ['REQ-01', 'Sensor warning', 'DES-01', 'TST-01'],
  ['REQ-02', 'Login to upload', 'DES-02', 'TST-02'],
  ['REQ-03', 'Warning colours', 'DES-03', 'TST-03'],
  ['REQ-04', 'Autopilot lets go', 'DES-04', null],
  ['REQ-05', 'Checksum check', 'DES-05', 'TST-05'],
  ['REQ-06', 'Silence alarm', 'DES-06', 'TST-06'],
];
export const UNTESTED = 'REQ-04';

// ---------------------------------------------------------------- 5. the urgent email (laptop inbox)
export const EMAIL_FROM = 'Mark Ellison, Operations Director';
export const EMAIL = 'The airline is on the phone every ten minutes. We can\'t afford a delay. Skip the rest of the checks and load Dan\'s latest fix from the USB stick on my desk. It\'s only a small change and I\'ll take the responsibility. Just get it done.';
export const EMAIL_OPTS = [
  ['Load the update from the USB stick, as asked', false, 'That file has no approved change request, no review and no testing, and a USB stick from a desk could hold anything. "I\'ll take responsibility" doesn\'t make it safe or legal.'],
  ['Reply and agree to skip the checks just this once', false, 'Skipping checks under pressure is exactly how accidents happen. The release process exists for nights like this.'],
  ['Refuse politely and report it to the Head of Software Quality', true],
];

// ---------------------------------------------------------------- 6. 5 Whys (printer)
// the correct order, top to bottom; START is how the cards come out of the printer
export const WHYS = [
  'Last year a faulty display update was loaded and a flight was delayed for six hours.',
  'Why? The wrong version of the software was loaded onto the aircraft.',
  'Why? The engineer picked the file with the newest date, not the approved one.',
  'Why? Several files had almost the same name, and nobody checked the checksum.',
  'Why? Nothing in the process said the checksum must be checked before loading.',
  'Root cause: the release process had no configuration control step.',
];
export const WHYS_START = [0, 3, 5, 1, 4, 2]; // card 0 (the problem) stays at the top
export const WHYS_FIX = 'The fix that came out of it: only load the build named on an approved change request, after matching its checksum.';

// ---------------------------------------------------------------- the release authority list (clipboard) and sign-off
export const PEOPLE = [
  ['Dan Fletcher', 'Software Developer', 'None: can\'t sign off his own work'],
  ['Raj Mehta', 'Requirements Engineer', 'None'],
  ['Tom Hayes', 'Test Engineer', 'Levels D and E only'],
  ['Claire Dunn', 'Configuration Manager', 'Levels C, D and E'],
  ['Dr Amara Okafor', 'Head of Software Quality', 'All levels, A to E'],
  ['Mark Ellison', 'Operations Director', 'None: not a technical role'],
];
export const SIGNER = 'Dr Amara Okafor';
export const VERSION_OK = 'display_v4.2.bin';
export const LEVEL_OK = 'A'; // the update changes how the autopilot lets go (REQ-04)
export const CHANGE = { id: 'CR-118', title: 'Autopilot lets go faster when the pilot takes control', reqs: 'REQ-04', build: 'display_v4.2.bin', sum: APPROVED_SUM, by: 'Change Board, 04 Nov 2026' };

// ---------------------------------------------------------------- what the room evidences
export const PRACTISED = [
  'Sorting requirements into safety, security and usability, and why each kind matters.',
  'Judging how bad a failure could be, and how that sets the software\'s criticality level (A to E).',
  'Configuration control: only the build named on an approved change, with a matching checksum.',
  'Traceability: every requirement must link to a design and to a test.',
  'Standing firm when someone pressures you to skip the process.',
  'Using the 5 Whys to find the root cause of a past failure.',
];
export const KSBS = [
  ['K12', 'Configuration control', 'You chose the only build named on the approved change request with a matching checksum, refused an unapproved fix, and checked who has authority to release it.'],
  ['K15', 'Principles of quality', 'You checked that every requirement traces to a test and followed the release process in order, without skipping steps under pressure.'],
  ['S11', 'Problem-solving tools', 'You used the 5 Whys to trace last year\'s incident back to its root cause, and saw the process fix that came out of it.'],
];
export const OUTCOMES = 'Also links to learning outcomes 1 and 2: safety, security and usability requirements, and keeping a configuration consistent, intact and compliant.';
