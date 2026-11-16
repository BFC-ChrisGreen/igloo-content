// All the case data for "The Audit". Fictional company, people and bank details.
import { rng } from './util.js';

export const COMPANY = 'Hartley & Finch Ltd';
export const ACCT = '20-45-77  ••••8442'; // the account the stolen money goes to
export const CULPRIT = 'Jo Barker';
export const TOTAL = 45000;

// ---------------------------------------------------------------- payroll (October 2026 run)
export const PAYROLL = [
  ['1001', 'Mark Ellison', 'Finance Director', 6250, '30-96-12  ••••4410'],
  ['1004', 'Jo Barker', 'Finance Manager', 3900, '40-11-62  ••••1265'],
  ['1012', 'Raj Mehta', 'Payroll Officer', 2600, '20-32-06  ••••7719'],
  ['1015', 'Claire Dunn', 'Accounts Payable Clerk', 2350, '60-83-71  ••••0384'],
  ['1018', 'Tom Hayes', 'Purchasing Manager', 3400, '09-01-28  ••••5592'],
  ['1021', 'Helen Price', 'Accounts Assistant', 1420, '77-91-04  ••••2236'],
  ['1022', 'Daniel Marsh', 'Accounts Assistant', 1850, ACCT],
  ['1026', 'Zoe Lambert', 'HR Officer', 2700, '40-47-84  ••••9051'],
  ['1031', 'Amy Walsh', 'Sales Manager', 3750, '30-15-99  ••••6607'],
  ['1033', 'Ben Carter', 'Sales Executive', 2450, '20-65-18  ••••3148'],
  ['1037', 'Leah Ford', 'Customer Service Adviser', 2100, '11-03-44  ••••8820'],
  ['1040', 'Sam Okoro', 'Warehouse Supervisor', 2500, '60-02-37  ••••1173'],
  ['1042', 'Kieran Doyle', 'Warehouse Operative', 2050, '40-24-11  ••••4495'],
  ['1045', 'Gary Holt', 'Delivery Driver', 2200, '20-98-57  ••••7302'],
];
export const GHOST = 'Daniel Marsh';
export const PAYROLL_WHY = {
  'Helen Price': 'HR news on the notice board: Helen is on maternity leave until April. Staff on leave aren\'t on the fire roll, but she is a real employee.',
};
export const FIRE_ROLL = [
  ['Finance', ['Mark Ellison', 'Jo Barker', 'Raj Mehta', 'Claire Dunn']],
  ['Purchasing', ['Tom Hayes']],
  ['HR', ['Zoe Lambert']],
  ['Sales and customer service', ['Amy Walsh', 'Ben Carter', 'Leah Ford']],
  ['Warehouse and deliveries', ['Sam Okoro', 'Kieran Doyle', 'Gary Holt']],
];

// ---------------------------------------------------------------- accounts payable
export const SUPPLIERS = ['Brakes Foodservice', 'Bunzl Catering Supplies', 'Calder Logistics', 'Dalton Cleaning Supplies', 'Leeds City Council (business rates)', 'Northern Gas & Power', 'Pennine Office Supplies', 'Yorkshire Packaging Ltd'];
// supplier, invoice, date, PO ref, amount, paid to, fake?
export const INVOICES = [
  ['Brakes Foodservice', 'B-20931', '04 Sep', 'PO 3301', 8412.60, '30-00-02  ••••2210', false, 'Matches PO 3301 and GRN 7710: same supplier, goods and amount.'],
  ['Yorkshire Packaging Ltd', 'YP-4471', '09 Sep', 'PO 3309', 6240.00, '20-71-63  ••••0918', false, 'Matches PO 3309 and GRN 7724: same supplier, goods and amount.'],
  ['Apex Facility Services', 'AFS-0107', '15 Sep', 'PO 3317', 7950.00, ACCT, true, 'PO 3317 is for Dalton Cleaning Supplies (£2,975), not Apex. There is no goods received note for Apex either.'],
  ['Northern Gas & Power', 'NG-55120', '18 Sep', 'Direct debit', 3118.42, '40-05-30  ••••6731', false, 'A gas bill paid by direct debit. The purchasing policy says utilities paid by direct debit don\'t need a PO, and Northern Gas is an approved supplier.'],
  ['Apex Facility Services', 'AFS-0112', '29 Sep', 'PO 3324', 8400.00, ACCT, true, 'PO 3324 is for Brakes Foodservice (£5,889.10), not Apex. No goods received note matches.'],
  ['Dalton Cleaning Supplies', 'DCS-818', '02 Oct', 'PO 3317', 2975.00, '60-60-05  ••••3381', false, 'Matches PO 3317 and GRN 7731: same supplier, goods and amount.'],
  ['Apex Facility Services', 'AFS-0119', '13 Oct', 'PO 3330', 7500.00, ACCT, true, 'PO 3330 is for Bunzl Catering Supplies (£3,610), not Apex. No goods received note matches.'],
  ['Brakes Foodservice', 'B-21207', '20 Oct', 'PO 3324', 5889.10, '30-00-02  ••••2210', false, 'Matches PO 3324 and GRN 7745: same supplier, goods and amount.'],
];
export const POS = [
  ['PO 3301', 'Brakes Foodservice', 'Frozen and chilled stock', '£8,412.60', 'T. Hayes', 'M. Ellison'],
  ['PO 3309', 'Yorkshire Packaging Ltd', 'Takeaway boxes x 12,000', '£6,240.00', 'T. Hayes', 'M. Ellison'],
  ['PO 3317', 'Dalton Cleaning Supplies', 'Cleaning chemicals x 40 cases', '£2,975.00', 'T. Hayes', 'M. Ellison'],
  ['PO 3324', 'Brakes Foodservice', 'Dry goods, 2 pallets', '£5,889.10', 'T. Hayes', 'M. Ellison'],
  ['PO 3330', 'Bunzl Catering Supplies', 'Gloves and aprons', '£3,610.00', 'T. Hayes', 'M. Ellison'],
];
export const GRNS = [
  ['GRN 7710', 'PO 3301', 'Brakes Foodservice', 'Frozen and chilled stock', 'S. Okoro', '03 Sep'],
  ['GRN 7724', 'PO 3309', 'Yorkshire Packaging Ltd', 'Takeaway boxes x 12,000', 'K. Doyle', '08 Sep'],
  ['GRN 7731', 'PO 3317', 'Dalton Cleaning Supplies', 'Cleaning chemicals x 40 cases', 'S. Okoro', '01 Oct'],
  ['GRN 7745', 'PO 3324', 'Brakes Foodservice', 'Dry goods, 2 pallets', 'K. Doyle', '19 Oct'],
  ['GRN 7752', 'PO 3330', 'Bunzl Catering Supplies', 'Gloves and aprons', 'S. Okoro', '24 Oct'],
];
export const APEX_TOTAL = 23850;

// ---------------------------------------------------------------- corporate cards (Jan to Oct 2026)
export const REGISTER = [
  ['••••0917', 'Jo Barker', 'Finance Manager'],
  ['••••2281', 'Mark Ellison', 'Finance Director'],
  ['••••3360', 'Amy Walsh', 'Sales Manager'],
  ['••••5524', 'Tom Hayes', 'Purchasing Manager'],
  ['••••8106', 'Sam Okoro', 'Warehouse Supervisor'],
];
export const BAD_CARD = '••••0917';
export const SPLIT = [412, 449, 405, 431, 412, 402, 419, 441, 443, 404, 426, 410, 433, 415, 448]; // sums to 6,350
export const SPLIT_TOTAL = SPLIT.reduce((a, b) => a + b, 0);
const MERCH = ['Rail travel', 'Office supplies', 'Client lunch', 'Hotel', 'Taxi', 'Parking', 'Software subscription', 'Training course', 'Fuel', 'Team coffee', 'Postage', 'Printer ink', 'Trade magazine', 'Mileage'];
const BIG = {
  '••••2281': [['12 Jun', 'Hotel, ICAEW conference', 1180, 'MD approved']],
  '••••3360': [['21 May', 'Client dinner (12 guests)', 760, 'FD approved'], ['03 Sep', 'Hotel, trade fair', 640, 'FD approved']],
  '••••5524': [['17 Apr', 'Catering Expo stand hire', 2400, 'FD approved'], ['09 Jul', 'Supplier visit travel', 545, 'FD approved']],
  '••••8106': [['28 Feb', 'Forklift training course', 890, 'FD approved']],
};
function claims(card, n, seed, cap) {
  // stratified log-uniform amounts across whole decades: natural spending, so first digits follow Benford's law
  const R = rng(seed), out = [], lo = 1, hi = Math.log10(cap);
  const order = Array.from({ length: n }, (_, i) => i).sort(() => R() - 0.5);
  for (let i = 0; i < n; i++) {
    const u = (order[i] + 0.2 + R() * 0.6) / n;
    const a = Math.round(10 ** (lo + u * (hi - lo)) * 100) / 100;
    out.push({ date: `${String(1 + Math.floor(R() * 28)).padStart(2, '0')} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'][Math.floor(R() * 10)]}`, what: MERCH[Math.floor(R() * MERCH.length)], amt: a, note: a >= 500 ? 'receipt, FD approved' : a > 25 ? 'receipt' : '' });
  }
  for (const [date, what, amt, note] of BIG[card] || []) out.push({ date, what, amt, note: 'receipt, ' + note });
  return out;
}
export const CARDS = REGISTER.map(([card], i) => {
  let list;
  if (card === BAD_CARD) {
    list = claims(card, 24, 41, 400);
    const R = rng(77);
    SPLIT.forEach((a) => list.push({ date: `${String(1 + Math.floor(R() * 28)).padStart(2, '0')} ${['Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'][Math.floor(R() * 8)]}`, what: MERCH[Math.floor(R() * 8)], amt: a, note: 'no receipt' }));
  } else list = claims(card, [0, 46, 52, 38, 34][i], 100 + i * 17, 1000);
  const digits = Array(10).fill(0);
  list.forEach((c) => digits[String(Math.floor(c.amt)).replace(/^0+/, '')[0]]++);
  return { card, list, digits, total: list.reduce((a, c) => a + c.amt, 0) };
});
export const BENFORD = Array.from({ length: 10 }, (_, d) => (d ? Math.log10(1 + 1 / d) : 0));
export const CARD_WHY = {
  '••••2281': 'The Finance Director\'s card follows the Benford pattern closely. The one big claim (a conference hotel) has a receipt and was approved by the Managing Director.',
  '••••3360': 'This card follows the Benford pattern. The two claims over £500 have receipts and were approved by the Finance Director.',
  '••••5524': 'The £2,400 claim looks big, but it was the Catering Expo stand: receipt attached and approved by the Finance Director. The overall pattern follows Benford\'s law.',
  '••••8106': 'This card follows the Benford pattern, and the training course over £500 was approved with a receipt.',
};

// ---------------------------------------------------------------- system access review
export const RIGHTS = ['Set up suppliers', 'Enter invoices', 'Approve payments', 'Change payroll', 'Approve expenses'];
export const ACCESS = [
  ['M. Ellison', 'Finance Director', [0, 0, 1, 0, 1]],
  ['J. Barker', 'Finance Manager', [1, 1, 1, 1, 1]],
  ['R. Mehta', 'Payroll Officer', [0, 0, 0, 1, 0]],
  ['C. Dunn', 'AP Clerk', [0, 1, 0, 0, 0]],
  ['T. Hayes', 'Purchasing Manager', [1, 0, 0, 0, 0]],
  ['H. Price', 'Accounts Assistant (on leave)', [0, 0, 0, 0, 0]],
];

// ---------------------------------------------------------------- final report
export const SUSPECTS = ['Mark Ellison', 'Jo Barker', 'Raj Mehta', 'Claire Dunn', 'Tom Hayes', 'Helen Price'];
export const CONTROLS = [
  'Staff hadn\'t had fraud awareness training',
  'One person could set up suppliers, change the payroll and approve payments',
  'The finance office had no CCTV',
  'Supplier invoices were paid too slowly',
];
export const CONTROL_OK = 1;
export const SHRED_START = [5, 2, 7, 0, 3, 6, 1, 4];
export const gbp = (n, p = true) => '£' + n.toLocaleString('en-GB', { minimumFractionDigits: p ? 2 : 0, maximumFractionDigits: p ? 2 : 0 });
