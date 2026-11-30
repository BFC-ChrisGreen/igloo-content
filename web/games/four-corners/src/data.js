// Four Corners: everything the puzzles use, taken from the Pour Decisions data pack
// (till exports for 31 Aug to 6 Sep 2026, loyalty_export_2026-09-07.json, Supplier_ordering_2026-27.xlsx).
// Figures come from the cleaned pack (pack.js).
import { PACK } from './pack.js';

export const COMPANY = 'Pour Decisions';
export const WEEK = '31 Aug to 6 Sep 2026';
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const HOURS = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17];
export const gbp = (v, dp = 0) => '£' + Number(v).toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp });
export const pc = (v, dp = 0) => (100 * v).toFixed(dp) + '%';

// ---------------------------------------------------------------- the four sites (one per corner of the room)
const P = PACK.sites;
export const SITES = [
  { id: 'Fleetwood', name: 'Fleetwood', col: '#b5562d', angle: 315, opened: 'The first café, opened eight years ago' },
  { id: 'Poulton', name: 'Poulton', col: '#3f7f8c', angle: 45, opened: 'Inland, in the market town' },
  { id: 'St Annes', name: 'St Annes', col: '#7a5fa0', angle: 135, opened: 'Lytham St Annes, on the seafront' },
  { id: 'Cleveleys', name: 'Cleveleys', col: '#5f8a3a', angle: 225, opened: 'On the promenade' },
].map((s) => ({ ...s, ...P[s.id] }));
export const S = Object.fromEntries(SITES.map((s) => [s.id, s]));
export const TOTAL = PACK.total, TX = PACK.tx, LOY = PACK.loy, SPEND = TOTAL / TX;
export const BY_REV = [...SITES].sort((a, b) => b.rev - a.rev);
export const CAT = PACK.cat;
export const DAYHOUR = PACK.dayhour;

// ---------------------------------------------------------------- station 1: the owner's questions (cork board)
// Her six questions, word for word from the background note.
export const DECISIONS = [
  ['invest', 'Where to invest, or which café to fix'],
  ['rota', 'How to plan the staff rota'],
  ['app', 'Whether to keep paying for the loyalty app'],
  ['deals', 'Whether to run meal deals or bundles'],
  ['fix', 'Whether to fix one café or the whole business'],
  ['supplier', 'Whether to challenge or change supplier'],
];
export const CAN = ['Yes, from this pack', 'Only partly', 'Not with this pack'];
// [question, decision, can the pack answer it (index into CAN), why]
export const QUESTIONS = [
  ['Which site makes money, once cost of goods is taken into account?', 'invest', 1, 'The till gives takings by site, but the supplier workbook only covers beans, milk and bakery, over different weeks. There are no staff or rent costs.'],
  ['Which hours of which days are genuinely busy, as opposed to feeling busy?', 'rota', 0, 'Every till row has a timestamp, so transactions can be counted by day and hour at each site.'],
  ['Do loyalty members return more often than the app fee justifies?', 'app', 1, "The loyalty export shows how often members visit, but the pack doesn't give the app fee, and non-members can't be tracked."],
  ['Which products are bought alongside which, and which are bought alone?', 'deals', 2, 'Every transaction ID holds one item, so nothing links a coffee to the pastry bought with it.'],
  ['Are the complaints in the reviews the same complaints across all four sites?', 'fix', 2, "The reviews folder isn't in this pack. The loyalty export has only 16 comments, too few to compare sites."],
  ['Is the supplier price rise she thinks she has noticed real?', 'supplier', 0, 'The supplier workbook has unit costs by delivery date, so prices can be tracked once names and dates are cleaned.'],
];

// ---------------------------------------------------------------- station 2: the shoebox (every fault in the pack)
export const ACTIONS = ['Fix it', 'Remove it', 'Keep, but flag it'];
// [source, problem, example from the pack, right action, why, effect]
// effect keys: total (£ change to the week's takings once dealt with), tx (rows), sites, unread (rows that won't load), undated, flags
const E = PACK.eff;
export const FAULTS = [
  ['till', 'Site names typed four ways', '"Cleveleys", "cleveleys", " Cleveleys", "CLEVELEYS"', 0, 'They are all the same café. Trim and standardise so its takings add up in one place.', { sites: -12 }],
  ['till', 'Item names in two cases', '"Flat White" and "flat white"', 0, "Power BI treats them as different products. Standardise the capitals so flat whites count once.", { items: -1 }],
  ['till', 'A row splits into 12 columns', 'Toastie, Cheese and Ham,Food,1,4.50 (one row per site)', [0, 2], 'The comma inside the item name splits the row, so every column after it slides along. Quote the name when importing, then check the four rows: their categories and prices are garbled.', { unread: -4, flags: 4 }],
  ['till', 'Quantity of 9,999', 'Espresso × 9999 at £2.20 = £21,998', 2, "Nobody sold 9,999 espressos. Keep the row, flag it and leave it out of totals until the site confirms. It's inflating the week by " + gbp(E.qty9999) + '.', { total: -E.qty9999, tx: -4, flags: 4 }],
  ['till', 'The same sale twice', 'T0500971 and T050097X: same time, same tea', 1, 'The ID ending in X is a copy. Remove it so the sale only counts once.', { total: -E.dupes, tx: -4 }],
  ['till', 'Quantity of zero', 'Breakfast Tea, quantity 0', 1, "Nothing was sold, but it still counts as a transaction and drags average spend down. Remove it.", { tx: -4 }],
  ['till', 'Quantity of −2', 'Sausage Bap, quantity −2', 2, "It could be a refund or a keying error, and the till has no refund column. Flag it and ask the site.", { total: -E.neg, tx: -4, flags: 4 }],
  ['till', 'No unit price', 'Soup of the Day, unit price blank', 0, 'Every other Soup of the Day is £5.50. Fill it in from the price list.', { total: -E.missing }],
  ['till', 'Prices stored as text', '"£3.40" and " 9.00 "', 0, "The £ sign and spaces make Power BI read them as text, so they aren't added up. Clean them and set the type to a number.", { total: -E.textprice }],
  ['till', 'Dates in three formats', '2026-08-31 13:09:03, 2026/08/31, 31 Aug 2026 15:23', 0, "Rows in the wrong format won't convert, so they drop off every day and hour chart. Convert them all to one format.", { undated: -8 }],
  ['loyalty', 'Visits dated in the future', '191 of 658 visits are after the export (some in 2028)', 2, "Those visits can't have happened yet. Keep the customers, flag the impossible visits and leave them out of visit counts.", { flags: 191 }],
  ['loyalty', 'No home site', '6 customers with homeSite: null', 2, "Don't delete paying customers. Keep them, labelled 'Unknown', so totals stay right.", { flags: 6 }],
  ['supplier', 'Supplier spelled three ways', '"Crosby Coffee Roasters", "Crosby Coffee Roasters ", "crosby coffee"', 0, 'Same roastery. Standardise the name or its deliveries split three ways.', {}],
  ['supplier', 'Delivery dates in two formats', '"16-Jul-26" and "17/08/2026"', 0, "Convert to one date type, day first, or the price chart over time won't work.", {}],
];
export const RAW = { total: TOTAL + E.qty9999 + E.dupes + E.neg + E.missing + E.textprice, tx: TX + 16, sites: 16, items: 20, unread: 4, undated: 8 };
export const TOP_ITEMS = PACK.topItems;
void RAW;

// ---------------------------------------------------------------- station 3: the model (bringing the sources together)
export const JOIN_QS = [
  { q: 'There are four till files, one per site, with the same columns. You…', opts: ['Append them into one Sales table', 'Merge (join) them side by side', 'Keep four separate tables'], ok: 0,
    no: ['', 'Merging matches rows across tables. These are the same kind of rows, so they stack on top of each other.', 'Four tables means four of every chart, and no total.'] },
  { q: 'Link the loyalty customers to the Sales table using…', opts: ['Site', 'loyaltyId = customerId', 'The visit timestamp'], ok: 1,
    no: ['Thousands of sales share a site, so every customer would match every sale.', '', "Times are recorded by two different systems and won't match to the second."] },
  { q: 'Each customer has a list of visits nested inside the JSON. You…', opts: ['Leave the list in one cell', 'Expand it into its own Visits table, one row per visit', 'Delete it'], ok: 1,
    no: ["Power BI can't count or chart a list sitting in a cell.", '', 'The visits are the only record of how often members come back.'] },
  { q: 'About two-thirds of sales have no loyaltyId. In the model they…', opts: ['Get deleted', 'Stay in Sales, shown as "No loyalty ID"', 'Get matched to the nearest customer'], ok: 1,
    no: ['Deleting them throws away two-thirds of the takings.', '', 'Guessing a customer invents data.'] },
  { q: 'To compare sites and days across till, loyalty and supplier data, add…', opts: ['A Sites table and a Date table that every source links to', 'One giant flat table with everything in it', 'Nothing more'], ok: 0,
    no: ['', 'A flat table repeats every customer and delivery against every sale.', "'StAnnes' and 'St Annes' won't line up, and days won't sort Monday to Sunday."] },
];

// ---------------------------------------------------------------- station 4: the measures (laptop by the till)
export const MEASURES = [
  { name: 'Average spend', ask: '"What does a customer spend each time they buy something?"',
    opts: [
      ['Avg Spend = AVERAGE( Sales[unitPrice] )', PACK.avgUnit, 'The average price on the menu. It ignores quantity and discounts.'],
      ['Avg Spend = DIVIDE( SUMX( Sales, Sales[quantity] * Sales[unitPrice] ), SUM( Sales[quantity] ) )', PACK.perItem, 'Spend per item, not per transaction. Two flat whites count as two customers.'],
      ['Avg Spend = DIVIDE( SUMX( Sales, Sales[quantity] * Sales[unitPrice] − Sales[discount] ), COUNTROWS( Sales ) )', SPEND, ''],
    ], ok: 2, fmt: (v) => gbp(v, 2),
    words: [
      ['The average price of the things she sells.', false],
      ['Everything taken after discounts, divided by the number of transactions.', true],
      ['What one item costs on average.', false],
    ] },
  { name: 'Loyalty share', ask: '"How much of my trade comes through the app?"',
    opts: [
      ['Loyalty Share = DIVIDE( COUNTROWS( Customers ), COUNTROWS( Sales ) )', PACK.custs / TX, 'Counts customers, not sales. 60 people against 3,012 transactions.'],
      ['Loyalty Share = DIVIDE( DISTINCTCOUNT( Sales[loyaltyId] ), COUNTROWS( Sales ) )', (PACK.distinctLoy + 1) / TX, 'Counts each member once, however many times they bought.'],
      ['Loyalty Share = DIVIDE( COUNTROWS( FILTER( Sales, NOT ISBLANK( Sales[loyaltyId] ) ) ), COUNTROWS( Sales ) )', LOY, ''],
    ], ok: 2, fmt: (v) => pc(v, 1),
    words: [
      ['How many people have the app.', false],
      ['Out of every 100 sales, how many were scanned on the app.', true],
      ['How many customers came back more than once.', false],
    ] },
];

// ---------------------------------------------------------------- station 5: the chart wall (pick the visual, then lay out the page)
// visuals follow the chart-type cards from the sessions
export const VISUALS = ['Column / bar', 'Line', 'Pie or donut', 'Card', 'Gauge', 'Table or matrix', 'Map', 'Treemap'];
export const PICKS = [
  { q: 'Which site takes the most?', ok: 0, why: 'Height (or length) is the easiest thing to compare. Sort it biggest first.',
    no: { 2: 'Angles are hard to judge. Four similar slices look identical.', 6: 'Four sites on one coast don\'t need a map. A sorted bar answers it faster.', 7: 'A treemap is for many categories, not four.' } },
  { q: 'Which hours of which days are genuinely busy?', ok: 5, why: 'Seven days by eleven hours: a matrix with the busy cells shaded shows both at once.',
    no: { 2: 'A pie of 77 slices tells her nothing.', 4: "There's no target, so a gauge is decoration.", 1: 'Seven lines on one chart tangle together. Shade a day-by-hour matrix instead.' } },
  { q: "This week's total takings", ok: 3, why: 'One number on its own. Give it something to compare against, like last week.',
    no: { 4: "A gauge needs a real target. She hasn't set one.", 2: "There's only one number, so there's nothing to slice." } },
  { q: 'Is the supplier price rise real?', ok: 1, why: 'Change over time: unit cost by delivery date. The slope is the message.',
    no: { 0: 'Columns work, but a line shows the trend over dates more clearly.', 2: "Prices aren't parts of a whole.", 3: 'One number hides the change over time.' } },
];
// the layout sketch: drag pieces (by clicking) into slots, following the six annotation rules
export const PIECES = [
  ['title', 'Title: "Where is the money going?" · Four sites · data to 6 September 2026'],
  ['cards', 'Four cards: Sales · Transactions · Average spend · Loyalty share'],
  ['main', 'Main visual: Sales by site (sorted bar)'],
  ['support', 'Supporting visual: Sales by day (line), same colours and order'],
  ['detail', 'Product detail table, for checking a figure'],
  ['note', 'Note: "Excludes cost of goods and overheads, so this is sales, not profit"'],
];
export const SLOTS = [
  ['title', 'A title that names the question, and how fresh the data is'],
  ['cards', 'Four numbers at most, only ones she would act on'],
  ['main', 'The main question gets the biggest visual, top left'],
  ['support', 'The supporting visual sits to the right'],
  ['detail', 'Detail at the bottom'],
  ['note', 'A line saying what the figures exclude'],
];

// ---------------------------------------------------------------- station 6: four corners (compare the sites and the week)
export const VERDICTS = ['True', 'False', "Can't tell from this data"];
const top = BY_REV[0], low = BY_REV[3];
const hiSpend = [...SITES].sort((a, b) => b.spend - a.spend)[0];
export const STATEMENTS = [
  [`${top.name} took the most money this week.`, 0, `True: ${gbp(top.rev)}, ahead of ${BY_REV[1].name} on ${gbp(BY_REV[1].rev)}.`],
  [`${top.name} makes the most profit.`, 2, "Can't tell: this is sales, not profit. There are no staff, rent or full stock costs."],
  [`${low.name} is the weakest café.`, 2, `Can't tell: it took the least (${gbp(low.rev)}) from the fewest sales, but its customers spend the most per transaction (${gbp(hiSpend.spend, 2)}). Without costs, "weakest" can't be judged.`],
  ['Saturday is the busiest day at all four sites.', 0, 'True: Saturday took the most at every site, and Sunday was second everywhere.'],
  ['About 70% of takings are drinks, as the background note says.', 1, `False: this week drinks were ${pc(CAT.Drinks)}. Retail beans and reusable cups made up ${pc(CAT.Retail)}.`],
  ['Takings always dip in early September.', 2, "Can't tell: it's one week of data. You'd need the same week in other years."],
  ['Most morning customers buy a coffee and a pastry together.', 2, "Can't tell: every transaction holds one item, so nothing links what's bought together."],
];
if (hiSpend.id !== low.id) console.warn('statement 3 needs rewording');

// ---------------------------------------------------------------- sign-off: the recommendation (owner's laptop on the counter)
const h17 = PACK.h17;
export const RECS = [
  { q: 'What should she DO next?', opts: [
    ['Close ' + low.name + ', because it took the least this week', false],
    ['Put more staff on 10:00 to 13:00 and at weekends, when all four cafés are busiest', true],
    ['Open a fifth café, because sales look healthy', false],
  ] },
  { q: 'What should she STOP doing?', opts: [
    ['Stop the loyalty app, because only a third of sales use it', false],
    ['Stop selling retail beans to make room for more drinks', false],
    [`Stop judging the cafés on the accountant's yearly total: the dashboard shows each week, by site and hour`, true],
  ] },
  { q: 'What should the business START collecting?', opts: [
    ['Costs for each café (staff, rent, all stock), so profit can be compared', true],
    ['Nothing: the till data is enough', false],
    ["Customers' birthdays, for a marketing email", false],
  ] },
];
void h17;

// ---------------------------------------------------------------- how it links to the assessment
export const LINKS = [
  ['Dashboard design', 'Her questions and the decision behind each one (cork board), the plan for bringing the sources together (model), the values and fields (measures), and the layout sketch (TV).'],
  ['Building the dashboard', 'The data quality work (shoebox), modelling the tables, measures explained in plain words, and the visual chosen for each question.'],
  ['Analysis and recommendations', 'Comparing the four sites and the week (four corners), what this data cannot tell her, and a recommendation she can act on (laptop).'],
];
export const PRACTISED = [
  "Turning the owner's questions into decisions, and saying which ones this pack can't answer.",
  'Every fault in the pack: fix, remove or flag, and what each choice does to the figure she sees.',
  'Appending the till files, expanding the loyalty visits and linking everything through Sites and Dates.',
  'Measures that count the right thing, explained in plain words.',
  'The right visual for each question, and an annotated layout she can read.',
  'Comparing sites and days, and being honest about what one week of sales cannot show.',
];
