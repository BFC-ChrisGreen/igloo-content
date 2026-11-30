// AFTER HOURS: the six maths locks and the exit door. Plain data, no three.js.
export const TOTAL_MIN = 30;

// each lock gives one coloured key digit. The exit code is the digits in rainbow order.
export const RAINBOW = [['red', '#e8443a'], ['orange', '#f08a24'], ['yellow', '#f2cc2a'], ['green', '#3aae5a'], ['blue', '#3a7ae8'], ['violet', '#9a5ad8']];
export const EXIT_CODE = '491638';

export const PUZZLES = [
  { id: 'locker', place: 'Locker', topic: 'Percentages of money', answer: '210', len: 4, colour: 'red', digit: '4',
    hints: ['The prices are on the canteen board. Read the banner at the top of it as well.', 'Pizza slice £1.80 + chips £1.20 = £3.00. 30% off leaves 70%: £2.10. Type 210.'] },
  { id: 'alarm', place: 'Alarm panel', topic: 'Time and the 24-hour clock', answer: '1745', len: 4, colour: 'orange', digit: '9',
    hints: ['The late bus times are on the noticeboard. Count the buses carefully: the first one counts as bus 1.', 'Bus 1 at 3:40 pm, then add 25 minutes five more times: 5:45 pm, which is 17:45. Type 1745.'] },
  { id: 'cupboard', place: 'Stock cupboard', topic: 'Ratio and percentages', answer: '55', len: 4, colour: 'yellow', digit: '1',
    hints: ['The mock exam notice is on the noticeboard. Share the students in the ratio first, then add the spares.', '5 : 3 makes 8 parts. 80 ÷ 8 = 10, so 50 sit maths. Add 10%: 50 + 5 = 55.'] },
  { id: 'office', place: "Head's desk", topic: 'Area of a compound shape, then cost', answer: '458', len: 4, colour: 'green', digit: '6',
    hints: ['Find the area of the whole rectangle, then take away the missing corner. Then use the carpet quote.', '8 × 5 = 40, minus 3 × 2 = 6, gives 34 m². 34 × £12 = £408, plus £50 = £458.'] },
  { id: 'whiteboard', place: 'Whiteboard', topic: 'Solving linear equations', answer: '78', len: 4, colour: 'blue', digit: '3',
    hints: ['Solve each equation for its letter. Undo the operations in reverse order.', '3a + 4 = 25 → 3a = 21 → a = 7. 2(b − 3) = 10 → b − 3 = 5 → b = 8. Type 78.'] },
  { id: 'laptop', place: 'Laptop', topic: 'Averages: median and range', answer: '5332', len: 4, colour: 'violet', digit: '8',
    hints: ['Put the scores in order first. With 8 scores, the median is halfway between the two middle ones.', 'In order: 38 42 45 49 57 57 61 70. Median (49 + 57) ÷ 2 = 53. Range 70 − 38 = 32. Type 5332.'] },
];
export const EXIT_HINTS = ['Each lock you open shows a coloured key digit. The door wants them in rainbow order.', 'Red, orange, yellow, green, blue, violet: 4 9 1 6 3 8.'];

export const CANTEEN = [['Pizza slice', '£1.80'], ['Chips', '£1.20'], ['Pasta pot', '£2.40'], ['Jacket potato', '£2.10'], ['Bottle of water', '80p'], ['Cookie', '65p']];
export const SCORES = [['Aisha', 42], ['Ben', 57], ['Chloe', 38], ['Dev', 61], ['Ella', 57], ['Finn', 45], ['Grace', 70], ['Harry', 49]];
