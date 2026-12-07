// RAINY DAY: Pour Decisions writes its first disaster recovery and business continuity plan,
// then a storm night tests it. Everything here is the teaching content: change the wording here,
// not in the screens.
//
// Level 3 outcomes: 1. why disaster recovery matters, 2. the parts of a business continuity plan,
// 3. a basic disaster recovery plan, written by the group and then used in a scenario.

export const COMPANY = 'Pour Decisions';
export const NIGHT = 'Friday 4 December';

// The four cafés. Fleetwood is head office: the office, the till server and the bakery kitchen.
export const SITES = [
  { id: 'Fleetwood', short: 'Head office and the bakery kitchen', name: 'Fleetwood', col: '#b5562d', angle: 315, where: 'On the seafront, opposite the sea wall', role: 'Head office: the office, the kitchen that bakes for all four cafés, and the server that runs the tills in all four', flood: 'High', miles: '—', spare: 'Nothing spare: it is the main site' },
  { id: 'Poulton', short: 'Inland, in the market town', name: 'Poulton', col: '#3f7f8c', angle: 45, where: 'Inland, in the market town, 6 miles from Fleetwood', role: 'Café with a back room used as a store', flood: 'Low', miles: '6 miles', spare: 'A back room with power, broadband and space for two desks' },
  { id: 'St Annes', short: 'On the seafront at Lytham St Annes', name: 'St Annes', col: '#7a5fa0', angle: 135, where: 'On the seafront at Lytham St Annes, 15 miles away', role: 'Café, busy at weekends', flood: 'High', miles: '15 miles', spare: 'No spare space; the café is always full' },
  { id: 'Cleveleys', short: 'On the promenade', name: 'Cleveleys', col: '#5f8a3a', angle: 225, where: 'On the promenade, 3 miles down the same coast road', role: 'Café, small kitchen', flood: 'High', miles: '3 miles', spare: 'A small office upstairs' },
];
export const S = Object.fromEntries(SITES.map((s) => [s.id, s]));
export const STANDBY = 'Poulton';
export const STANDBY_WHY = {
  Fleetwood: "Fleetwood is the site you're planning for. If it floods, you can't run the business from it.",
  Cleveleys: 'Cleveleys is 3 miles down the same coast road, in the same flood zone. The storm that shuts Fleetwood is likely to shut it too.',
  'St Annes': 'St Annes is also on the seafront, so it carries the same flood risk, and it has no spare space.',
  Poulton: 'Poulton is inland (low flood risk), close enough to get to, and has a back room with power and broadband.',
};

// ---------------------------------------------------------------- 1. business impact analysis (cork board)
export const TIERS = [
  { id: 0, name: 'Critical', mtd: '4 hours', rule: 'Stops the cafés trading, or breaks the law, within a morning.' },
  { id: 1, name: 'Important', mtd: '1 day', rule: 'We can cope for a day, but not much longer.' },
  { id: 2, name: 'Can wait', mtd: '1 week', rule: 'A week without it is a nuisance, not a disaster.' },
];
// [activity, the facts on the card, the right tier, why]
export const ACTIVITIES = [
  ['Taking payments at the tills', 'Eight in ten sales are by card. With no till, the queue walks out.', 0, 'No payments means no sales: it stops trading straight away.'],
  ['Food safety records', 'Fridge temperatures must be checked and logged twice a day. Without records, the kitchen must stop serving food.', 0, "It's a legal requirement. Without it the kitchen has to stop within hours."],
  ['Click-and-collect orders', 'About 60 a day through the website, mostly the morning rush. Customers can still order at the counter.', 1, 'It hurts, but customers can still buy in person for a day.'],
  ['Ordering from suppliers', "Milk and bakes are delivered every morning. Tomorrow's order must be in by 2 pm today.", 1, "Miss one day and tomorrow's milk doesn't arrive: a day is the limit."],
  ['Staff rota and payroll', 'Staff are paid monthly, on the 28th. Next week\'s rota is already on the staff WhatsApp group.', 2, 'Payday is weeks away and the rota is already out: it can wait a week.'],
  ['Loyalty app', 'Customers collect stamps for free drinks. Nobody is stopped from buying when it is down.', 2, 'Annoying for regulars, but stamps can be added later.'],
];

// ---------------------------------------------------------------- 2. recovery targets (till)
export const RTO_OPTS = ['1 hour', '12 hours', '3 days'];
export const RPO_OPTS = ['15 minutes', '24 hours', '1 week'];
// [system, what it covers, the facts, MTD (from the BIA), right RTO, right RPO, why RTO, why RPO]
export const SYSTEMS = [
  ['Till system', 'card payments and sales records', 'Every sale is recorded for VAT. Sales that are lost cannot be recreated.', '4 hours', 0, 0,
    'The tills can only be down 4 hours (critical). Only 1 hour fits safely inside that.', 'Lost sales records cannot be rebuilt, so lose as little as possible: 15 minutes.'],
  ['Website', 'click-and-collect orders', 'Customers get an email with every order, so a day of orders can be found again from the emails.', '1 day', 1, 1,
    '12 hours fits inside the 1-day limit, and costs far less than a 1-hour target.', "A day's orders can be rebuilt from the order emails, so 24 hours is enough."],
  ['Payroll software', 'staff hours and pay', 'Staff fill in paper timesheets. They are typed in once a week, on Fridays, and the paper is kept.', '1 week', 2, 2,
    'Payroll can wait a week, so 3 days is enough, and cheapest.', 'A week of hours can be typed in again from the paper timesheets.'],
  ['Loyalty app', "customers' stamps", 'Stamps are added at every sale. Losing a day upsets regulars; losing a week loses their trust.', '1 week', 2, 1,
    'The app can be down a week, so 3 days is enough.', "A day of stamps can be put right by hand; a week can't, so 24 hours."],
];

// ---------------------------------------------------------------- 3. backups (the box on the table)
// Copy 1 is the live data on the till server under the Fleetwood counter and the office PC.
// The group chooses the other copies. { id, label, detail, cost (£ a month), media, offsite, offline, every (minutes between copies), flood (survives a Fleetwood flood), ransom (survives ransomware) }
export const COPY_SLOTS = [
  { id: 'onsite', name: 'Copy 2 · quick to restore, on site', opts: [
    { id: 'none', label: 'No second copy', detail: '', cost: 0 },
    { id: 'usb', label: 'USB drive plugged into the office PC', detail: 'Copies every night. Always plugged in.', cost: 3, media: 'disk', offsite: false, offline: false, every: 1440 },
    { id: 'nas', label: 'NAS box under the counter', detail: 'A small storage server. Copies every hour.', cost: 8, media: 'disk', offsite: false, offline: false, every: 60 },
  ] },
  { id: 'offsite', name: 'Copy 3 · off site', opts: [
    { id: 'none', label: 'No off-site copy', detail: '', cost: 0 },
    { id: 'cloudN', label: 'Cloud backup, every night', detail: 'Copies to a UK data centre at 2 am.', cost: 15, media: 'cloud', offsite: true, offline: false, every: 1440 },
    { id: 'cloud15', label: 'Cloud backup every 15 minutes, with 30 days of versions', detail: 'Keeps every version for 30 days, so you can go back to before a problem.', cost: 30, media: 'cloud', offsite: true, offline: false, every: 15, versions: true },
  ] },
  { id: 'offline', name: 'Copy 4 · offline, out of reach of ransomware', opts: [
    { id: 'none', label: 'No offline copy', detail: '', cost: 0 },
    { id: 'home', label: 'USB drive taken home by the owner every Friday', detail: 'Unplugged and kept at home. A week old at most.', cost: 0, media: 'disk', offsite: true, offline: true, every: 10080 },
    { id: 'locked', label: 'Locked (immutable) cloud copy', detail: 'A nightly copy nobody can change or delete for 30 days, not even an attacker.', cost: 20, media: 'cloud', offsite: true, offline: true, every: 1440 },
  ] },
];
export const BUDGET = 60;
export const TILL_RPO_MIN = 15;
export const RULES = [
  ['three', '3 copies of the data (the live data counts as one)'],
  ['two', 'on 2 different kinds of storage (disk and cloud)'],
  ['one', '1 copy off site, away from Fleetwood'],
  ['offline', '1 copy offline or locked, out of reach of ransomware'],
  ['rpo', 'meets the till\'s 15-minute recovery point'],
  ['budget', `costs no more than £${BUDGET} a month`],
];

// ---------------------------------------------------------------- 4. recovery site (the banners)
export const SITE_TYPES = [
  { id: 'hot', name: 'Hot standby', detail: 'Running all the time, with live data. Switch over in minutes.', cost: 'Most expensive' },
  { id: 'warm', name: 'Warm standby', detail: 'Equipment ready, data restored from the backup. Running in a few hours.', cost: 'Middle' },
  { id: 'cold', name: 'Cold standby', detail: 'Space and power only. Buy and set up equipment when needed: 2 or 3 days.', cost: 'Cheapest' },
];
// [what needs a standby, what it would be, the recovery time it must meet, right type]
export const STANDBYS = [
  ['Tills and card payments', 'Card machines switch to 4G and the cloud till service.', 'RTO 1 hour', 'hot'],
  ['Office work: website orders and supplier orders', "Two laptops kept set up in Poulton's back room.", 'RTO 12 hours', 'warm'],
  ['Payroll and the loyalty app', "A desk and broadband at the owner's house; laptops bought when needed.", 'RTO 3 days', 'cold'],
];

// ---------------------------------------------------------------- 5. people and communication (corner laptop)
export const PEOPLE = [
  { id: 'owner', name: 'The owner', about: 'Runs the business. Makes the decisions and spends the money.' },
  { id: 'dan', name: 'Dan', about: 'Fleetwood manager. First in at 6 am, knows the building.' },
  { id: 'priya', name: 'Priya', about: 'Poulton manager. Runs the cafés\' Facebook and Instagram.' },
  { id: 'it', name: 'Coastline IT', about: 'IT support contract. 24-hour phone line, on site within 4 hours.' },
];
// [role, what they do, right person]
export const ROLES = [
  ['Incident lead', 'Starts the plan, decides what comes back first, approves spending.', 'owner'],
  ['Site safety', 'Checks the building is safe and keeps staff away from danger.', 'dan'],
  ['Communications', 'Keeps customers and staff updated, at set times.', 'priya'],
  ['Technical recovery', 'Restores the systems and the data from the backups.', 'it'],
];
export const CONTACTS = [
  ['Only on the office PC, where it is always up to date', false, "If the office PC is down or under water, so is the contact list. You'd have no numbers when you need them most."],
  ['Printed in the plan, and saved on every manager\'s phone', true, 'It works when the systems don\'t: a paper copy and a copy on each phone.'],
  ['In the owner\'s head: she knows everyone', false, 'If the owner is ill, away or out of signal, nobody else can start the plan.'],
];
export const MESSAGES = [
  ['"We are closed until further notice due to a major incident. More information when we have it."', false, 'Too vague. Customers don\'t know which café, why, or what to do instead, and "major incident" causes worry.'],
  ['"[Café] is closed today because of [reason]. [Other cafés] are open as normal. [What customers should do]. Next update here at [time]."', true, 'Honest, says what is affected and what isn\'t, tells customers what to do, and promises the next update.'],
  ['"Say nothing until everything is fixed, so we don\'t look bad."', false, 'Silence lets rumours spread and customers turn up to a closed café. Tell them early.'],
];

// ---------------------------------------------------------------- the plan binder: testing and sign-off
export const TESTING = [
  ['Write it once, file it, and look at it if something goes wrong.', false, "A plan nobody has tried usually fails the first time it is used. Contact details go out of date and backups quietly stop working."],
  ['Test a restore from the backups every month, run a tabletop exercise every six months, and review the plan whenever something changes.', true, 'A backup is only proven when you have restored from it, and a run-through finds gaps before a real disaster does.'],
  ['Test it by switching everything off on a busy Saturday to see what happens.', false, "That's a real outage you caused yourself. Start with tabletop exercises and test restores, which don't stop the business."],
];
// the parts of a plan, shown in the binder
export const PLAN_PARTS = [
  ['bia', 'Business impact analysis', 'What matters most and how long it can stop (MTD)'],
  ['targets', 'Recovery targets', 'RTO and RPO for each system'],
  ['backups', 'Backup strategy', '3-2-1: three copies, two kinds of storage, one off site (plus one offline)'],
  ['site', 'Recovery site', 'Where the work goes, and hot, warm or cold standby'],
  ['people', 'Roles and communication', 'Who does what, the contact list and the customer message'],
  ['testing', 'Testing and maintenance', 'How the plan is kept working'],
];

// ---------------------------------------------------------------- the storm: the scenario, using the group's own plan
// Each inject: when, who, what they say, the options. An option is [text, ok, what happens]. Options
// marked 'restore' are built from the group's own backup choices at run time.
export const INJECTS = [
  { id: 'i1', at: 'Sat 06:10', who: 'Dan', role: 'Fleetwood manager', voice: 'i1', say: "There's water all over the café floor, the power's off, and the till server under the counter is sitting in a puddle. Shall I go in and unplug it?",
    q: 'What does Dan do?', opts: [
      ['Go in and unplug the server quickly, before the data is lost', false, "Water and electricity: Dan could be killed. People come first, and the data is backed up anyway."],
      ['Stay out, keep everyone away from the water and the electrics, and phone the owner to start the plan', true, 'Safety first, then start the plan. Dan is the site safety lead: the building stays closed until it is safe.'],
      ['Open at 7 as normal and take cash only', false, 'The building is flooded and unsafe. Nobody opens it until it has been checked.'],
    ], part: 'people' },
  { id: 'i2', at: 'Sat 06:30', who: 'The owner', role: 'incident lead', voice: 'i2', say: "Right, I'm starting the plan. Fleetwood's out. Which of these do we get back first?",
    q: 'What comes back first?', opts: [
      ['Payroll, so the staff know they will be paid', false, 'Payday is weeks away. Your impact analysis put payroll in "can wait".'],
      ['Card payments at the tills', true, 'Critical in your impact analysis. The card machines switch to 4G and the cloud till: the hot standby.'],
      ['The loyalty app, so regulars don\'t lose stamps', false, 'Your impact analysis put the loyalty app in "can wait".'],
    ], part: 'bia' },
  { id: 'i3', at: 'Sat 07:15', who: 'Coastline IT', role: 'technical recovery', voice: 'i3', say: "The server under the counter is gone, and so is anything else that was in the café. Which copy do we restore the sales records from?",
    q: 'Restore the sales records from which copy?', restore: 'flood', part: 'backups' },
  { id: 'i4', at: 'Sat 09:20', who: 'Priya', role: 'Poulton manager', voice: 'i4', say: "Help! The back office laptop has a message on it saying all our files are encrypted, and we have to pay five thousand pounds in Bitcoin to get them back!",
    q: 'Ransomware. What does Priya do first?', opts: [
      ['Pay. It\'s cheaper than losing everything', false, "Paying doesn't guarantee you get the files back, marks you as a payer, and funds crime. UK guidance (the NCSC) says don't pay."],
      ['Restore the backup onto that laptop straight away', false, 'The ransomware is still on it. It would encrypt the restored files too. Isolate it first.'],
      ['Unplug it from the network and turn off its Wi-Fi straight away, then phone Coastline IT', true, 'Isolate first, so it cannot spread to other machines or the backups. Then the experts clean it and restore.'],
    ], part: 'people' },
  { id: 'i5', at: 'Sat 09:45', who: 'Coastline IT', role: 'technical recovery', voice: 'i5', say: "We've cleaned the laptop. But the ransomware encrypted the office files on everything connected to the network, and it used the password saved on that laptop to delete the cloud backup's old versions. Which copy is still clean?",
    q: 'Restore the office files from which copy?', restore: 'ransom', part: 'backups' },
  { id: 'i6', at: 'Sat 10:30', who: 'The owner', role: 'incident lead', voice: 'i6', say: "Fleetwood will be shut for at least a week. Where does Fleetwood's office work and click-and-collect go?",
    q: 'Where does Fleetwood\'s work go?', site: true, part: 'site' },
  { id: 'i7', at: 'Sat 11:00', who: 'Priya', role: 'communications', voice: 'i7', say: "Customers are asking on Facebook whether we're open. What do I post?",
    q: 'What does Priya post?', opts: [
      ['"Due to a cyber attack and a flood all our data may have been stolen. Closed until further notice."', false, "Wrong on the facts and frightening: no customer data was taken, and three cafés are open. Never guess in public."],
      ['"Our Fleetwood café is closed this week after storm flooding. Poulton, Cleveleys and St Annes are open as normal. Fleetwood click-and-collect orders can be picked up from Poulton. Next update here at 4 pm."', true, 'Your message template, filled in: honest, clear about what is open, tells customers what to do, and when the next update is.'],
      ['Nothing. Wait until Fleetwood reopens', false, 'Customers will turn up to a closed café and assume the worst. Tell them early.'],
    ], part: 'people' },
];

export const PRACTISED = [
  'Business impact analysis: ranking activities and setting a maximum tolerable downtime (MTD)',
  'Recovery time objectives (RTO) and recovery point objectives (RPO), and why each system needs different ones',
  'Backup strategy: the 3-2-1 rule, plus an offline copy for ransomware',
  'Recovery sites: hot, warm and cold standby, and keeping the standby away from the same risk',
  'Roles, a contact list that works when the systems don\'t, and honest customer communication',
  'Testing the plan, and using it in a real incident: safety first, critical systems first, isolate ransomware',
];
export const LINKS = [
  ['Objective 1', 'Why disaster recovery matters: the storm night shows what an hour of downtime and a lost backup cost.'],
  ['Objective 2', 'The parts of a business continuity plan: the six sections of your plan binder.'],
  ['Objective 3', 'Your own disaster recovery plan, which you can print and keep.'],
];
