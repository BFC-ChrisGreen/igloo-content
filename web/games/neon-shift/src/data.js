// Neon Shift: roles, controls, incidents and the debrief.
// Every order names the exact control to use, so nobody needs to know any computing to play.
// The computing comes in through the city's events, the incident steps and the debrief.

// kind: button (tap), switch (on/off) or dial (0..max)
export const ROLES = [
  { id: 'net', name: 'Network Engineer', short: 'NETWORK', col: '#29e0ff', does: 'keeps data moving between every building in the city',
    controls: [['reboot', 'Reboot Router', 'button'], ['reroute', 'Reroute Traffic', 'button'], ['uplink', 'Uplink Lights', 'switch'], ['bandwidth', 'Bandwidth', 'dial'], ['ping', 'Ping Everything', 'button'], ['cables', 'Swap Cables', 'button']] },
  { id: 'sec', name: 'Cyber Security Analyst', short: 'SECURITY', col: '#ff3b6b', does: 'spots attacks and shuts the door on them',
    controls: [['shield', 'Firewall Shield', 'switch'], ['scan', 'Scan for Malware', 'button'], ['lock', 'Lock Accounts', 'button'], ['threat', 'Threat Level', 'dial'], ['quarantine', 'Quarantine Laptop', 'button'], ['passwords', 'Change Passwords', 'button']] },
  { id: 'cloud', name: 'Cloud Engineer', short: 'CLOUD', col: '#a46bff', does: 'runs the city\'s apps on servers that can grow and move',
    controls: [['spin', 'Spin Up Servers', 'button'], ['autoscale', 'Auto-Scale', 'switch'], ['servers', 'Server Count', 'dial'], ['failover', 'Fail Over', 'button'], ['cache', 'Clear Cache', 'button'], ['region', 'Backup Region', 'switch']] },
  { id: 'dev', name: 'Software Developer', short: 'DEVELOPER', col: '#3dff9a', does: 'writes and fixes the code everything runs on',
    controls: [['deploy', 'Deploy Patch', 'button'], ['rollback', 'Roll Back', 'button'], ['debug', 'Debug Mode', 'switch'], ['coffee', 'Coffee Level', 'dial'], ['fixbug', 'Fix the Bug', 'button'], ['tests', 'Run Tests', 'button']] },
  { id: 'dba', name: 'Database Admin', short: 'DATABASE', col: '#ffb02e', does: 'keeps the city\'s records safe, correct and backed up',
    controls: [['restore', 'Restore Backup', 'button'], ['nightly', 'Nightly Backups', 'switch'], ['replicas', 'Replicas', 'dial'], ['reindex', 'Re-index Tables', 'button'], ['sync', 'Sync Databases', 'button'], ['readonly', 'Read-Only Mode', 'switch']] },
  { id: 'sys', name: 'Systems Admin', short: 'SYSTEMS', col: '#ff7a2e', does: 'looks after the servers, power and cooling',
    controls: [['offon', 'Turn It Off and On', 'button'], ['fans', 'Cooling Fans', 'dial'], ['saver', 'Power Saver', 'switch'], ['update', 'Update Everything', 'button'], ['drive', 'Swap Hard Drive', 'button'], ['wake', 'Wake Servers', 'button']] },
  { id: 'im', name: 'Incident Manager', short: 'INCIDENTS', col: '#ff4fd8', does: 'takes charge when things go wrong and keeps everyone talking',
    controls: [['declare', 'Sound the Alarm', 'button'], ['callall', 'Call Everyone', 'button'], ['statuspage', 'Status Page', 'switch'], ['panic', 'Panic Level', 'dial'], ['pizza', 'Order Pizza', 'button'], ['notes', 'Write It Down', 'button']] },
];
// the order roles are handed out in, so small groups still get a good spread
export const ROLE_ORDER = ['net', 'sec', 'cloud', 'im', 'dba', 'dev', 'sys'];
export const DIAL_MAX = 5;

export const VERBS = ['Hit', 'Press', 'Smash', 'Tap', 'Punch'];
export function orderText(c, value) {
  const L = c.label.toUpperCase();
  if (c.kind === 'switch') return `Turn ${L} ${value ? 'ON' : 'OFF'}`;
  if (c.kind === 'dial') return `Set ${L} to ${value}`;
  return `${VERBS[Math.floor(Math.random() * VERBS.length)]} ${L}`;
}

// Incidents: the crew presses their big buttons in this order. Each step names the role it
// belongs to; if nobody has that role, the step goes to whoever has the fewest.
export const INCIDENTS = [
  { id: 'blackout', name: 'BLACKOUT', line: 'Power cut in', voice: 'inc_blackout',
    steps: [['im', 'Sound the Alarm'], ['sys', 'Backup Power On'], ['cloud', 'Fail Over'], ['dba', 'Check the Data'], ['im', 'Tell the City']],
    learn: 'Blackout: you switched to backup power and failed over to servers somewhere else. That\'s disaster recovery, and it\'s why big services run in more than one place.' },
  { id: 'ransom', name: 'RANSOMWARE', line: 'Ransomware attack in', voice: 'inc_ransom',
    steps: [['im', 'Sound the Alarm'], ['sec', 'Isolate Infected PCs'], ['net', 'Cut the Link'], ['dba', 'Restore Clean Backup'], ['dev', 'Patch the Hole']],
    learn: 'Ransomware: you isolated the infected machines first, then restored clean backups and patched the hole. Contain, recover, fix: the order matters.' },
  { id: 'flood', name: 'TRAFFIC FLOOD', line: 'A flood of fake traffic is hitting', voice: 'inc_flood',
    steps: [['im', 'Sound the Alarm'], ['sec', 'Spot the Flood'], ['net', 'Filter Bad Traffic'], ['cloud', 'Scale Up Servers'], ['im', 'Tell the City']],
    learn: 'Traffic flood (a DDoS attack): you filtered out the fake traffic and added servers to cope. Networks and the cloud working together keep a site online.' },
  { id: 'fire', name: 'DATA CENTRE FIRE', line: 'Fire in the data centre under', voice: 'inc_fire',
    steps: [['im', 'Sound the Alarm'], ['sys', 'Evacuate the Hall'], ['cloud', 'Move to Backup Region'], ['dba', 'Check the Data'], ['im', 'Tell the City']],
    learn: 'Data-centre fire: people first, then you moved everything to a backup region and checked the data survived. That\'s business continuity.' },
  { id: 'update', name: 'BAD UPDATE', line: 'A broken update has crashed', voice: 'inc_update',
    steps: [['im', 'Sound the Alarm'], ['dev', 'Roll Back Update'], ['sys', 'Restart Servers'], ['sec', 'Check for Damage'], ['im', 'Tell the City']],
    learn: 'Bad update: you rolled it back and restarted. Testing updates before they go everywhere (and being able to undo them) stops a small mistake becoming a city-wide one.' },
  { id: 'split', name: 'DATA SPLIT', line: 'Two copies of the records disagree in', voice: 'inc_split',
    steps: [['im', 'Sound the Alarm'], ['net', 'Fix the Connection'], ['dba', 'Pick the True Copy'], ['dba', 'Sync Databases'], ['dev', 'Run Tests']],
    learn: 'Data split: two copies of a database stopped talking and drifted apart. You fixed the link, chose the correct copy and synced them. Keeping copies consistent is a big part of distributed systems.' },
];

export const SHIFTS = [
  { name: 'Shift 1', sub: 'Quiet night', secs: 100, order: 13, gap: 1.0 },
  { name: 'Shift 2', sub: 'Rush hour', secs: 100, order: 11, gap: 0.8 },
  { name: 'Shift 3', sub: 'Storm warning', secs: 100, order: 9, gap: 0.6 },
];
export const INCIDENT_SECS = 40;

export const RANKS = [
  [85, 'NEON LEGENDS', 'The city never even noticed. Flawless.'],
  [65, 'CITY SAVERS', 'A few flickers, but the lights stayed on.'],
  [40, 'JUST ABOUT', 'The city limped through the night. Coffee needed.'],
  [0, 'LIGHTS OUT', 'The city went dark. Same time tomorrow?'],
];

export const PRACTISED = [
  'Working as a team under pressure, the way real operations and support teams do',
  'Clear, quick communication: saying exactly what you need, to the right person',
  'Incident response: raise the alarm, contain the problem, recover, then tell people',
  'How different computing jobs depend on each other to keep a city running',
];
