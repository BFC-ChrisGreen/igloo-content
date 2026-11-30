// MAYDAY: everything the puzzles are built from. Plain data, no three.js.

export const TOTAL_MIN = 30;           // minutes of fuel at the start (the game clock)
export const BURN = 40;                // kg of fuel per minute
export const NM_PER_MIN = 4;           // 240 knots
export const NEED_RUNWAY = 1500;       // metres this aircraft needs on a dry runway
export const WET_EXTRA = 0.2;          // +20% on a wet runway
export const RESERVE_MIN = 5;          // must arrive with at least 5 minutes of fuel left
export const AIRLINE = 'Nightingale Air', AIRLINE_CODE = 'NG', FLIGHT_NO = '214';
export const CALL_WORDS = ['November', 'Golf', 'Two', 'One', 'Four'];
export const WORD_BUTTONS = ['Nancy', 'Two', 'Oscar', 'November', 'Niner', 'Four', 'George', 'Golf', 'Three', 'One', 'Nine', 'Kilo', 'Hotel', 'Fife', 'Echo', 'Mike'];
export const GUARD_KHZ = 121500;
export const FREQS = [['LONDON INFO', '124.600'], ['APPROACH', '119.725'], ['GROUND', '121.700'], ['GUARD', '121.500'], ['KELVIN TOWER', '118.300']];
export const SQUAWK_OK = '7700';
export const SQUAWKS = [['2000', 'No code given yet'], ['7000', 'Flying by sight, not talking to ATC'], ['7500', 'Unlawful interference (hijack)'], ['7600', 'Radio failure'], ['7700', 'Emergency']];
export const QNH_OK = 1008;

export const NATO = [
  ['A', 'Alfa'], ['B', 'Bravo'], ['C', 'Charlie'], ['D', 'Delta'], ['E', 'Echo'], ['F', 'Foxtrot'], ['G', 'Golf'], ['H', 'Hotel'], ['I', 'India'],
  ['J', 'Juliett'], ['K', 'Kilo'], ['L', 'Lima'], ['M', 'Mike'], ['N', 'November'], ['O', 'Oscar'], ['P', 'Papa'], ['Q', 'Quebec'], ['R', 'Romeo'],
  ['S', 'Sierra'], ['T', 'Tango'], ['U', 'Uniform'], ['V', 'Victor'], ['W', 'Whiskey'], ['X', 'X-ray'], ['Y', 'Yankee'], ['Z', 'Zulu'],
];
export const DIGITS = [['0', 'Zero'], ['1', 'One'], ['2', 'Two'], ['3', 'Three'], ['4', 'Four'], ['5', 'Five'], ['6', 'Six'], ['7', 'Seven'], ['8', 'Eight'], ['9', 'Niner']];

// distances in nautical miles; weather only on the WEATHER page, coded as METAR
export const AIRPORTS = [
  { id: 'northgate', name: 'Northgate International', nm: 120, runway: 3200, x: 0.88, y: 0.16, metar: '24012KT 9999 SCT040 14/08 Q1012',
    why: 'Northgate is 120 nm away: 30 minutes of flying. We don\'t have that much fuel.' },
  { id: 'harrow', name: 'Harrow Field', nm: 20, runway: 1700, x: 0.42, y: 0.28, metar: '29015KT 4000 RA BKN010 11/09 Q1009',
    why: 'Harrow is reporting rain (RA). On a wet runway we need 1,500 m + 20% = 1,800 m, and Harrow only has 1,700 m.' },
  { id: 'kelvin', name: 'Kelvin Bay', nm: 36, runway: 2100, x: 0.68, y: 0.72, ok: true, metar: '31018KT 9999 FEW030 12/06 Q1008',
    why: 'Kelvin Bay: 36 nm is 9 minutes, leaving fuel to spare, the weather is dry and the 2,100 m runway is long enough.' },
  { id: 'marsh', name: 'Marsh End', nm: 8, runway: 1100, x: 0.3, y: 0.66, metar: '30016KT 9999 BKN025 12/07 Q1009',
    why: 'Marsh End is close, but its runway is only 1,100 m. We need at least 1,500 m even when it\'s dry.' },
];
// Kelvin Bay has two runways. Wind from 310°, so runway 32 (heading 320°) is the closest into the wind.
export const RUNWAYS = ['09', '27', '14', '32'];
export const RUNWAY_OK = '32';
export const RUNWAY_WHY = {
  '09': 'Runway 09 means flying east (090°). The wind is from 310°: that would put it almost behind us.',
  '27': 'Runway 27 (270°) is into the wind, but not the closest. The wind is from 310°: is there a runway nearer to that?',
  '14': 'Runway 14 means flying south-east (140°), with the wind directly behind us.',
};

// circuit breakers: rows A-D, columns 1-6
export const BREAKER_ROWS = ['A', 'B', 'C', 'D'];
export const POPPED = ['A2', 'B5', 'C3', 'D1', 'D6'];
export const AP_BREAKERS = ['C3', 'D1'];
export const NEVER_RESET = ['B5'];
export const FAULTS = ['AFCS 2', 'AP SERVO'];
export const BREAKER_GUIDE = [
  ['COM 1', 'A1'], ['CAB LT', 'A2'], ['READ LT', 'A5'], ['WX RADAR', 'B3'], ['FUEL XFR', 'B5'], ['FUEL PUMP', 'B6'],
  ['LDG LT', 'C1'], ['AFCS 1', 'C2'], ['AFCS 2', 'C3'], ['W/S HEAT', 'C6'], ['AP SERVO', 'D1'], ['FLAP', 'D2'], ['COFFEE', 'D4'], ['OVEN', 'D6'],
];

// the landing checklist, in the right order. Each card only says what it depends on.
export const CHECKLIST = [
  { id: 'belts', title: 'SEATBELT SIGNS: ON', rule: 'Passengers must be warned before the speed or the flaps change.' },
  { id: 'speed', title: 'SPEED: 180 KNOTS', rule: 'Flaps are damaged if they are lowered above 200 knots.' },
  { id: 'flaps1', title: 'FLAPS: 1', rule: 'The first flap setting.' },
  { id: 'gear', title: 'LANDING GEAR: DOWN', rule: 'Only once some flap is set.' },
  { id: 'flapsfull', title: 'FLAPS: FULL', rule: 'Full flap adds a lot of drag: the gear must already be down.' },
  { id: 'lights', title: 'LANDING LIGHTS: ON', rule: 'Only when the aircraft is fully set up for landing.' },
  { id: 'lineup', title: 'LINE UP WITH THE RUNWAY', rule: 'Needs the landing lights on, so the tower can see us.' },
];
export const SHUFFLED = ['gear', 'lights', 'belts', 'flapsfull', 'lineup', 'speed', 'flaps1'];

export const STEPS = ['radio', 'callsign', 'squawk', 'autopilot', 'airport', 'qnh', 'runway', 'checklist', 'landing'];
export const STEP_TEXT = {
  radio: 'Call for help on the emergency frequency.',
  callsign: 'ATC wants our callsign, spoken the way pilots say it.',
  squawk: 'ATC wants the emergency code on our transponder.',
  autopilot: 'The autopilot has failed. Fix it using the fault codes on this display.',
  airport: 'Choose an airport we can safely reach and land at.',
  qnh: 'Set the altimeter to the air pressure at Kelvin Bay.',
  runway: 'Choose the runway at Kelvin Bay. Aircraft land into the wind.',
  checklist: 'Run the landing checklist in the right order.',
  landing: 'Hold on tight!',
};
export const HINTS = {
  radio: ["The emergency card in the flight bag says which frequency to call. The radio has a list of frequency names.", 'Call GUARD: tune the radio to 121.500, then press TRANSMIT.'],
  callsign: ["The callsign is the airline's two-letter code plus the flight number. One is on the poster, the other on the navigation screen.", 'NG214: November Golf Two One Four. Pilots say "Niner" for 9, but there isn\'t one here.'],
  squawk: ['The flight bag has a page of transponder codes.', 'Set the transponder to 7700 and press SET.'],
  autopilot: ['The fault codes are on this display. The system guide in the avionics bay says which breaker is which, and has a warning.', 'Push in C3 (AFCS 2) and D1 (AP SERVO). Never push B5: it\'s a fuel breaker.'],
  airport: ['Check four things: distance (4 nm a minute), fuel left plus 5 minutes spare, runway length, and rain in the weather report (+20% runway).', 'Northgate is too far, Harrow is wet and too short, Marsh End is too short. Choose Kelvin Bay.'],
  qnh: ['The weather page on the navigation screen has Kelvin Bay\'s report. The flight bag explains how to read it.', 'The Q group is the pressure: Q1008. Set the altimeter to 1008 and press SET.'],
  runway: ['The wind direction is the first group of Kelvin Bay\'s weather report. Runway numbers are headings divided by 10.', 'The wind is from 310°. Runway 32 (320°) is the closest: choose 32.'],
  checklist: ['Each card says what must already be done. Find the one that nothing has to come before.', 'Seatbelts, speed, flaps 1, gear, flaps full, landing lights, line up.'],
};
