"""Shortcut icons for the Igloo home screen: one SVG (text converted to outlines) and one PNG per game."""
import math, os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

OUT = os.path.dirname(os.path.abspath(__file__)) + '/out'
os.makedirs(OUT, exist_ok=True)
S = 1024  # canvas size


class Font:
    def __init__(self, path):
        self.f = TTFont(path)
        self.gs = self.f.getGlyphSet()
        self.cmap = self.f.getBestCmap()
        self.upm = self.f['head'].unitsPerEm

    def _g(self, ch):
        return self.gs[self.cmap.get(ord(ch), self.cmap[ord(' ')])]

    def width(self, text, size, ls=0):
        return sum(self._g(c).width for c in text) * size / self.upm + ls * (len(text) - 1)

    def path(self, text, size, x, y, anchor='middle', ls=0, maxw=None):
        """SVG path data for text with its baseline at y; shrinks to fit maxw."""
        if maxw:
            while self.width(text, size, ls) > maxw:
                size *= 0.97
                ls *= 0.97
        w = self.width(text, size, ls)
        cx = x - w / 2 if anchor == 'middle' else x - w if anchor == 'end' else x
        s = size / self.upm
        d = []
        for c in text:
            g = self._g(c)
            pen = SVGPathPen(self.gs)
            g.draw(TransformPen(pen, (s, 0, 0, -s, cx, y)))
            d.append(pen.getCommands())
            cx += g.width * s + ls
        return ' '.join(d)


def first(*paths):
    """First font file that exists (Linux fonts first, then Windows equivalents)."""
    for p in paths:
        if os.path.exists(p):
            return p
    raise FileNotFoundError('none of these fonts found: ' + ', '.join(paths))


FD = '/usr/share/fonts/opentype/inter/'
WIN = 'C:/Windows/Fonts/'
BLACK = Font(first(FD + 'InterDisplay-Black.otf', WIN + 'ariblk.ttf'))
SEMI = Font(first(FD + 'Inter-SemiBold.otf', WIN + 'seguisb.ttf', WIN + 'arialbd.ttf'))
SERIF = Font(first('/usr/share/fonts/truetype/freefont/FreeSerifBold.ttf', WIN + 'georgiab.ttf', WIN + 'timesbd.ttf'))


def tile(defs, bg, body, title, tag, title_font=BLACK, title_fill='#fff', tag_fill='#9aa4ae', title_size=150, glow=None):
    title_d = title_font.path(title, title_size, S / 2, 858, maxw=S - 150, ls=title_size * 0.01)
    tag_d = SEMI.path(tag, 34, S / 2, 930, ls=6, maxw=S - 220)
    g = f'<path d="{title_d}" fill="{glow}" filter="url(#tglow)" opacity="0.7"/>' if glow else ''
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {S} {S}" width="{S}" height="{S}">
<defs>
  <clipPath id="tile"><rect width="{S}" height="{S}" rx="150"/></clipPath>
  <filter id="tglow" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>
  <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="22"/></filter>
  <filter id="softer" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
  {defs}
</defs>
<g clip-path="url(#tile)">
  {bg}
  {body}
  {g}
  <path d="{title_d}" fill="{title_fill}"/>
  <path d="{tag_d}" fill="{tag_fill}"/>
  <rect x="5" y="5" width="{S - 10}" height="{S - 10}" rx="146" fill="none" stroke="#ffffff" stroke-opacity="0.12" stroke-width="10"/>
</g>
</svg>'''


def radial(id_, inner, outer, cx='50%', cy='38%', r='75%'):
    return f'<radialGradient id="{id_}" cx="{cx}" cy="{cy}" r="{r}"><stop offset="0" stop-color="{inner}"/><stop offset="1" stop-color="{outer}"/></radialGradient>'


ICONS = {}

# ---------------------------------------------------------------- LOCKDOWN: padlock on a circuit board
def lockdown():
    defs = radial('bg', '#4a0c12', '#0b0d10') + '''
    <linearGradient id="lockb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff5a50"/><stop offset="1" stop-color="#a5161e"/></linearGradient>
    <linearGradient id="shk" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a9198"/><stop offset="0.5" stop-color="#e8ecef"/><stop offset="1" stop-color="#7a8188"/></linearGradient>'''
    bg = f'<rect width="{S}" height="{S}" fill="url(#bg)"/>'
    # circuit traces radiating from the lock
    tr = []
    cx, cy = 512, 470
    for i, (dx, dy, bx, by) in enumerate([(-1, 0, -60, -120), (1, 0, 60, -110), (-1, 0, -40, 90), (1, 0, 50, 100), (-1, 0, 0, 0), (1, 0, 0, 0)]):
        y0 = cy - 60 + (i // 2) * 70
        x0 = cx + dx * 150
        x1 = cx + dx * 300
        x2 = x1 + dx * 60
        y2 = y0 + (by if i < 4 else 0)
        tr.append(f'<path d="M{x0} {y0} H{x1} L{x2} {y0 + (y2 - y0) * 0.5} V{y2} H{cx + dx * 470}" fill="none" stroke="#ff4040" stroke-opacity="0.45" stroke-width="7" stroke-linejoin="round"/>')
        tr.append(f'<circle cx="{x2}" cy="{y0 + (y2 - y0) * 0.5}" r="11" fill="#0b0d10" stroke="#ff6a60" stroke-width="6"/>')
    _unused = ''.join(f'<text x="{60 + (k % 6) * 160}" y="{110 + (k // 6) * 330}" font-family="monospace" font-size="30" fill="#ff4040" fill-opacity="0.08">{t}</text>' for k, t in enumerate(['0xDEAD', '1101', 'C2:443', 'BEEF', 'ff:aa', '0110', 'ENC', '7f3a', 'LOCK', '0xC0DE', '1010', 'RSA']))
    body = ''.join(tr) + f'''
    <ellipse cx="512" cy="620" rx="190" ry="26" fill="#000" opacity="0.5" filter="url(#softer)"/>
    <path d="M412 420 V330 a100 100 0 0 1 200 0 V420" fill="none" stroke="url(#shk)" stroke-width="44" stroke-linecap="round"/>
    <rect x="352" y="400" width="320" height="230" rx="34" fill="url(#lockb)"/>
    <rect x="352" y="400" width="320" height="230" rx="34" fill="none" stroke="#ffb0a8" stroke-opacity="0.5" stroke-width="4"/>
    <circle cx="512" cy="495" r="34" fill="#2a0508"/><path d="M496 512 h32 l12 70 h-56 z" fill="#2a0508"/>
    <rect x="352" y="400" width="320" height="230" rx="34" fill="#ff4040" opacity="0.35" filter="url(#soft)"/>'''
    # .format of hexes avoided: use font-independent shapes only; drop the faint text if fonts are missing
    return tile(defs, bg, body, 'LOCKDOWN', 'CYBER ESCAPE ROOM', title_fill='#ff4a4a', glow='#ff2020', tag_fill='#b8a0a4')
ICONS['lockdown'] = lockdown

# ---------------------------------------------------------------- THE AUDIT: ledger under a magnifying glass
def audit():
    defs = radial('bg', '#3a1c22', '#0e0a0b') + '''
    <linearGradient id="paper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6efe2"/><stop offset="1" stop-color="#ded2bc"/></linearGradient>
    <radialGradient id="lens" cx="45%" cy="40%" r="60%"><stop offset="0" stop-color="#ffffff" stop-opacity="0.35"/><stop offset="1" stop-color="#c8e0ff" stop-opacity="0.08"/></radialGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6dc96"/><stop offset="1" stop-color="#a87c2c"/></linearGradient>
    <clipPath id="lensclip"><circle cx="560" cy="440" r="150"/></clipPath>'''
    bg = f'<rect width="{S}" height="{S}" fill="url(#bg)"/>'
    rows = ''.join(f'<rect x="{290}" y="{y}" width="{150 if k % 3 else 210}" height="12" rx="6" fill="#8a7c68" opacity="0.55"/><rect x="560" y="{y}" width="{90 + (k * 37) % 60}" height="12" rx="6" fill="#5a4c3a" opacity="0.7"/>' for k, y in enumerate(range(300, 610, 44)))
    bars = ''.join(f'<rect x="{300 + i * 60}" y="{620 - h}" width="38" height="{h}" rx="5" fill="{"#c0303a" if i == 4 else "#3a6a8a"}"/>' for i, h in enumerate([60, 90, 75, 110, 170, 95]))
    zoom_rows = ''.join(f'<rect x="420" y="{y}" width="{200}" height="18" rx="9" fill="#5a4c3a" opacity="0.7"/>' for y in [360, 420])
    body = f'''
    <g transform="rotate(-6 512 470)">
      <rect x="250" y="220" width="460" height="460" rx="18" fill="#000" opacity="0.5" filter="url(#softer)" transform="translate(10 14)"/>
      <rect x="250" y="220" width="460" height="460" rx="18" fill="url(#paper)"/>
      <rect x="250" y="220" width="460" height="56" rx="18" fill="#7a1f2b"/><rect x="250" y="250" width="460" height="26" fill="#7a1f2b"/>
      <rect x="282" y="240" width="170" height="16" rx="8" fill="#f2d6a0" opacity="0.8"/>
      {rows}
      <line x1="280" y1="626" x2="680" y2="626" stroke="#8a7c68" stroke-width="4"/>
      {bars}
    </g>
    <g clip-path="url(#lensclip)"><rect x="380" y="260" width="360" height="360" fill="#f4ecdc"/>
      <rect x="420" y="300" width="250" height="26" rx="13" fill="#8a7c68" opacity="0.6"/>{zoom_rows}
      <path d="{SERIF.path('£14,800', 62, 560, 542)}" fill="#c0303a"/>
      <ellipse cx="560" cy="522" rx="128" ry="50" fill="none" stroke="#c0303a" stroke-width="7"/></g>
    <circle cx="560" cy="440" r="150" fill="url(#lens)"/>
    <line x1="668" y1="548" x2="790" y2="670" stroke="#000" stroke-opacity="0.45" stroke-width="64" stroke-linecap="round" filter="url(#softer)"/>
    <line x1="668" y1="548" x2="790" y2="670" stroke="#3a2614" stroke-width="56" stroke-linecap="round"/>
    <line x1="668" y1="548" x2="790" y2="670" stroke="#6a4a2a" stroke-width="20" stroke-linecap="round" opacity="0.6"/>
    <circle cx="560" cy="440" r="150" fill="none" stroke="url(#gold)" stroke-width="26"/>
    <path d="M470 360 a120 120 0 0 1 90 -45" fill="none" stroke="#fff" stroke-opacity="0.7" stroke-width="10" stroke-linecap="round"/>'''
    return tile(defs, bg, body, 'THE AUDIT', 'FINANCE INVESTIGATION', title_fill='#f2d6a0', glow='#a0602a', tag_fill='#b8a89a')
ICONS['the-audit'] = audit

# ---------------------------------------------------------------- TORCHLIGHT: a torch beam finds the ghost
def torchlight():
    # the lens of the torch, and the ghost it points at: the beam starts at the lens and opens towards her
    Lx, Ly, Gx, Gy = 262, 612, 612, 400
    a = math.degrees(math.atan2(Gy - Ly, Gx - Lx))
    def at(ang, dist, off=0):
        r = math.radians(ang)
        return Lx + math.cos(r) * dist - math.sin(r) * off, Ly + math.sin(r) * dist + math.cos(r) * off
    spread, reach = 21, 900
    p1, p2 = at(a, 0, -34), at(a, 0, 34)
    p3, p4 = at(a + spread, reach), at(a - spread, reach)
    beam_pts = ' '.join(f'{x:.1f},{y:.1f}' for x, y in (p1, p4, p3, p2))
    defs = radial('bg', '#1e1426', '#06040a', cy='40%') + f'''
    <radialGradient id="beam" gradientUnits="userSpaceOnUse" cx="{Lx}" cy="{Ly}" r="760" fx="{Lx}" fy="{Ly}"><stop offset="0" stop-color="#fff4d4" stop-opacity="0.95"/><stop offset="0.5" stop-color="#ffd890" stop-opacity="0.38"/><stop offset="1" stop-color="#ffd890" stop-opacity="0"/></radialGradient>
    <radialGradient id="ghost" cx="50%" cy="35%" r="65%"><stop offset="0" stop-color="#f4fbff" stop-opacity="0.95"/><stop offset="0.6" stop-color="#b8d4ff" stop-opacity="0.55"/><stop offset="1" stop-color="#8ab0ff" stop-opacity="0"/></radialGradient>
    <linearGradient id="torch" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3530"/><stop offset="0.5" stop-color="#8a8070"/><stop offset="1" stop-color="#2a2520"/></linearGradient>
    <filter id="ghostblur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter>
    <filter id="beamblur" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="4"/></filter>'''
    bg = f'<rect width="{S}" height="{S}" fill="url(#bg)"/>'
    damask = ''.join(f'<circle cx="{x}" cy="{y}" r="5" fill="#3a2a40" opacity="0.6"/>' for x in range(40, S, 90) for y in range(40, 760, 90))
    dust = ''.join(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{2 + k % 3}" fill="#fff4d8" opacity="{0.35 + (k % 4) * 0.12}"/>' for k in range(26) for x, y in [at(a + ((k * 37) % 30 - 15) * 0.8, 120 + (k * 89) % 560)])
    body = f'''{damask}
    <polygon points="{beam_pts}" fill="url(#beam)" filter="url(#beamblur)"/>
    <ellipse cx="{Gx}" cy="{Gy - 10}" rx="200" ry="220" fill="#ffe8b0" opacity="0.16" filter="url(#soft)"/>
    <g filter="url(#ghostblur)" opacity="0.92">
      <circle cx="610" cy="300" r="62" fill="url(#ghost)"/>
      <path d="M548 330 Q520 420 500 560 Q560 600 610 580 Q660 600 720 560 Q700 420 672 330 Q610 380 548 330 Z" fill="url(#ghost)"/>
      <path d="M560 260 Q610 200 660 260 Q680 330 640 360 L580 360 Q540 330 560 260 Z" fill="#dfe8ff" opacity="0.5"/>
    </g>
    <ellipse cx="592" cy="300" rx="9" ry="13" fill="#20283a" opacity="0.7"/><ellipse cx="630" cy="300" rx="9" ry="13" fill="#20283a" opacity="0.7"/>
    {dust}
    <g transform="translate({Lx} {Ly}) rotate({a:.2f})">
      <rect x="-215" y="-31" width="165" height="62" rx="12" fill="url(#torch)"/>
      <rect x="-180" y="-38" width="26" height="10" rx="4" fill="#c0302a"/>
      <path d="M-56 -46 L-4 -46 L-4 46 L-56 46 L-66 31 L-66 -31 Z" fill="#b8a888"/>
      <ellipse cx="-4" cy="0" rx="9" ry="44" fill="#fff6d8"/>
      <ellipse cx="0" cy="0" rx="26" ry="56" fill="#fff4d0" opacity="0.7" filter="url(#softer)"/>
    </g>'''
    return tile(defs, bg, body, 'TORCHLIGHT', 'A GHOST STORY · 1893', title_font=SERIF, title_fill='#ecd9a8', glow='#c89a4a', tag_fill='#a8957a', title_size=150)
ICONS['torchlight'] = torchlight

# ---------------------------------------------------------------- DEFUSE: timer, wires, one cut
SEG = {'0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcfgd'}
def seven(ch, x, y, w, h, t, on, off):
    segs = {'a': (x + t, y, w - 2 * t, t), 'g': (x + t, y + h / 2 - t / 2, w - 2 * t, t), 'd': (x + t, y + h - t, w - 2 * t, t),
            'f': (x, y + t, t, h / 2 - 1.5 * t), 'b': (x + w - t, y + t, t, h / 2 - 1.5 * t), 'e': (x, y + h / 2 + t / 2, t, h / 2 - 1.5 * t), 'c': (x + w - t, y + h / 2 + t / 2, t, h / 2 - 1.5 * t)}
    return ''.join(f'<rect x="{sx:.1f}" y="{sy:.1f}" width="{sw:.1f}" height="{sh:.1f}" rx="{t / 2}" fill="{on if k in SEG[ch] else off}"/>' for k, (sx, sy, sw, sh) in segs.items())
def defuse():
    defs = radial('bg', '#2a2e33', '#0c0e10') + '''
    <pattern id="haz" width="80" height="80" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="40" height="80" fill="#f2c230"/><rect x="40" width="40" height="80" fill="#151515"/></pattern>
    <linearGradient id="case" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a5058"/><stop offset="1" stop-color="#22262a"/></linearGradient>'''
    bg = f'<rect width="{S}" height="{S}" fill="url(#bg)"/><rect width="{S}" height="56" fill="url(#haz)"/>'
    digits = seven('0', 384, 300, 92, 160, 20, '#ff3020', '#3a0c0a') + seven('5', 556, 300, 92, 160, 20, '#ff3020', '#3a0c0a') + seven('9', 668, 300, 92, 160, 20, '#ff3020', '#3a0c0a')
    wires = ''
    for i, (col, cut) in enumerate([('#d02020', False), ('#2a6ae0', True), ('#f2c230', False), ('#e8e8e8', False)]):
        y = 560 + i * 38
        if cut:
            wires += f'<path d="M210 {y} C300 {y - 50} 360 {y + 40} 470 {y + 6}" fill="none" stroke="{col}" stroke-width="18" stroke-linecap="round"/>'
            wires += f'<path d="M560 {y + 10} C660 {y + 40} 720 {y - 40} 814 {y}" fill="none" stroke="{col}" stroke-width="18" stroke-linecap="round"/>'
            wires += f'<path d="M470 {y + 6} l14 -2 M560 {y + 10} l-14 -3" stroke="#c87830" stroke-width="8" stroke-linecap="round"/>'
            wires += ''.join(f'<line x1="515" y1="{y + 8}" x2="{515 + math.cos(a) * 46:.0f}" y2="{y + 8 + math.sin(a) * 46:.0f}" stroke="#ffe080" stroke-width="5" stroke-linecap="round"/>' for a in [0.3, 1.2, 2.2, 3.4, 4.3, 5.4])
            wires += f'<circle cx="515" cy="{y + 8}" r="16" fill="#fff6c0" filter="url(#softer)"/>'
        else:
            wires += f'<path d="M210 {y} C360 {y - 40 + i * 10} 660 {y + 40 - i * 10} 814 {y}" fill="none" stroke="{col}" stroke-width="18" stroke-linecap="round"/>'
    body = f'''
    <rect x="186" y="240" width="652" height="460" rx="34" fill="#000" opacity="0.5" filter="url(#soft)"/>
    <rect x="176" y="226" width="672" height="470" rx="34" fill="url(#case)" stroke="#6a7078" stroke-width="5"/>
    {''.join(f'<circle cx="{x}" cy="{y}" r="11" fill="#1a1d20" stroke="#8a9098" stroke-width="3"/>' for x in (212, 812) for y in (262, 660))}
    <rect x="344" y="270" width="456" height="222" rx="16" fill="#0c0302" stroke="#2a2e33" stroke-width="6"/>
    <rect x="344" y="270" width="456" height="222" rx="16" fill="#ff2010" opacity="0.12" filter="url(#soft)"/>
    {digits}
    <circle cx="520" cy="335" r="11" fill="#ff3020"/><circle cx="520" cy="425" r="11" fill="#ff3020"/>
    <circle cx="260" cy="320" r="26" fill="#3a0c0a" stroke="#1a1d20" stroke-width="5"/><circle cx="260" cy="320" r="16" fill="#ff3020"/><circle cx="260" cy="320" r="32" fill="#ff3020" opacity="0.4" filter="url(#softer)"/>
    <circle cx="260" cy="410" r="26" fill="#1a1d20"/><circle cx="260" cy="410" r="16" fill="#3a3e44"/>
    {wires}
    {''.join(f'<rect x="196" y="{548 + i * 38}" width="26" height="26" rx="5" fill="#9aa0a8"/><rect x="802" y="{548 + i * 38}" width="26" height="26" rx="5" fill="#9aa0a8"/>' for i in range(4))}'''
    return tile(defs, bg, body, 'DEFUSE', 'KEEP TALKING · CUT CAREFULLY', title_fill='#ff3a2a', glow='#ff1a0a', tag_fill='#c8b48a', title_size=170)
ICONS['defuse'] = defuse

# ---------------------------------------------------------------- THE HEIST: the sapphire behind lasers
def heist():
    defs = radial('bg', '#13213a', '#05070a', cy='42%') + '''
    <linearGradient id="spot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d8e4ff" stop-opacity="0.45"/><stop offset="1" stop-color="#d8e4ff" stop-opacity="0"/></linearGradient>
    <radialGradient id="gemglow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#4a7aff" stop-opacity="0.75"/><stop offset="1" stop-color="#2a4aff" stop-opacity="0"/></radialGradient>'''
    bg = f'<rect width="{S}" height="{S}" fill="url(#bg)"/>'
    cx, top, mid, bot = 512, 310, 400, 620
    # brilliant-cut gem: crown facets and pavilion facets
    crown_l, crown_r = cx - 190, cx + 190
    table_l, table_r = cx - 95, cx + 95
    facets = [
        (f'{table_l},{top} {table_r},{top} {cx},{mid}', '#8ab4ff'),
        (f'{crown_l},{mid} {table_l},{top} {cx},{mid}', '#5a8aff'),
        (f'{table_r},{top} {crown_r},{mid} {cx},{mid}', '#3a64e0'),
        (f'{crown_l},{mid} {cx - 95},{mid} {cx},{bot}', '#2a4ac8'),
        (f'{cx - 95},{mid} {cx},{mid} {cx},{bot}', '#4a74f0'),
        (f'{cx},{mid} {cx + 95},{mid} {cx},{bot}', '#1e3aa8'),
        (f'{cx + 95},{mid} {crown_r},{mid} {cx},{bot}', '#16308c'),
    ]
    gem = ''.join(f'<polygon points="{p}" fill="{c}" stroke="#c8dcff" stroke-opacity="0.55" stroke-width="3" stroke-linejoin="round"/>' for p, c in facets)
    lasers = ''.join(f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="#ff2020" stroke-width="16" opacity="0.35" filter="url(#softer)"/><line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="#ff5a4a" stroke-width="4"/>' for x1, y1, x2, y2 in [(0, 250, S, 560), (0, 610, S, 330), (0, 470, S, 720)])
    body = f'''
    <path d="M412 0 L612 0 L760 700 L264 700 Z" fill="url(#spot)"/>
    <ellipse cx="512" cy="700" rx="230" ry="36" fill="#9ab8ff" opacity="0.2" filter="url(#softer)"/>
    <rect x="392" y="640" width="240" height="60" rx="8" fill="#1a1410" stroke="#b08a3a" stroke-width="5"/>
    <circle cx="512" cy="450" r="260" fill="url(#gemglow)"/>
    {gem}
    <path d="M{table_l + 20},{top + 10} L{cx - 20},{top + 10} L{cx - 60},{mid - 30} Z" fill="#ffffff" opacity="0.55"/>
    <path d="M700 230 l12 34 l34 12 l-34 12 l-12 34 l-12 -34 l-34 -12 l34 -12 z" fill="#ffffff" opacity="0.9"/>
    {lasers}'''
    return tile(defs, bg, body, 'THE HEIST', 'TWO-PLAYER STEALTH', title_fill='#ffc040', glow='#c87a10', tag_fill='#9fb0c8', title_size=160)
ICONS['the-heist'] = heist

# ---------------------------------------------------------------- BE THE PACKET: nested headers racing along
def packet():
    defs = radial('bg', '#0e3048', '#04080c', cy='42%')
    bg = f'<rect width="{S}" height="{S}" fill="url(#bg)"/>'
    streaks = ''.join(f'<rect x="{40 + (k * 53) % 180}" y="{250 + k * 27}" width="{140 + (k * 71) % 160}" height="{6 if k % 3 else 10}" rx="4" fill="#7fd0ff" opacity="{0.15 + (k % 4) * 0.12}"/>' for k in range(16))
    # nested boxes: Ethernet > IP > TCP > data, slightly tilted for motion
    layers = [('#4a8ae0', '#0e2440', 300, 230, 520, 420, 'L2'), ('#3ad07a', '#0e2a1c', 336, 280, 448, 330, 'L3'), ('#ffa040', '#2e1a08', 372, 330, 376, 240, 'L4'), ('#9a7aff', '#1e1438', 408, 380, 304, 150, 'L7')]
    boxes = ''
    for stroke, fill, x, y, w, h, lab in layers:
        boxes += f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="26" fill="{fill}" stroke="{stroke}" stroke-width="9"/>'
        boxes += f'<rect x="{x + 22}" y="{y + 16}" width="{min(150, w * 0.35)}" height="14" rx="7" fill="{stroke}" opacity="0.85"/>'
    body = f'''{streaks}
    <g transform="rotate(-8 560 445)">
      <rect x="310" y="245" width="520" height="420" rx="26" fill="#000" opacity="0.55" filter="url(#soft)"/>
      {boxes}
      <path d="M470 440 h120 M470 480 h80" stroke="#e8e0ff" stroke-width="14" stroke-linecap="round"/>
      <rect x="610" y="425" width="58" height="48" rx="8" fill="#e8e0ff"/><path d="M620 425 v-16 a19 19 0 0 1 38 0 v16" fill="none" stroke="#e8e0ff" stroke-width="9"/>
    </g>
    <circle cx="880" cy="250" r="12" fill="#3aff8a"/><circle cx="880" cy="250" r="26" fill="#3aff8a" opacity="0.35" filter="url(#softer)"/>'''
    return tile(defs, bg, body, 'BE THE PACKET', 'A JOURNEY THROUGH THE NETWORK', title_fill='#7fd0ff', glow='#2a8acc', tag_fill='#8fa8bc', title_size=124)
ICONS['be-the-packet'] = packet

# ---------------------------------------------------------------- BULWARK: a heavy shell on a brass compass ring
def bulwark():
    defs = radial('bg', '#3a3e2c', '#12140e', cy='40%') + """
    <linearGradient id="brassR" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f2d27a"/><stop offset="0.5" stop-color="#b08a3a"/><stop offset="1" stop-color="#6a4a1a"/></linearGradient>
    <linearGradient id="shellB" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4a5038"/><stop offset="0.45" stop-color="#9aa27a"/><stop offset="1" stop-color="#3a4030"/></linearGradient>
    <linearGradient id="caseB" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a6420"/><stop offset="0.45" stop-color="#f2d27a"/><stop offset="1" stop-color="#7a5418"/></linearGradient>
    <linearGradient id="noseB" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a7010"/><stop offset="0.45" stop-color="#e8c840"/><stop offset="1" stop-color="#7a6010"/></linearGradient>"""
    bg = f'<rect width="{S}" height="{S}" fill="url(#bg)"/>'
    cx, cy, r = 512, 430, 290
    rivets = ''.join(f'<circle cx="{x}" cy="{y}" r="9" fill="#1a1c14"/><circle cx="{x - 2}" cy="{y - 2}" r="7" fill="#6a705a"/>' for x in (60, S - 60) for y in range(70, 760, 115))
    ticks = ''
    for d in range(0, 360, 5):
        a = math.radians(d - 90); long = d % 30 == 0
        r0, r1 = r - (34 if long else 16), r - 4
        ticks += f'<line x1="{cx + math.cos(a) * r0:.1f}" y1="{cy + math.sin(a) * r0:.1f}" x2="{cx + math.cos(a) * r1:.1f}" y2="{cy + math.sin(a) * r1:.1f}" stroke="#2a1e0c" stroke-width="{6 if long else 3}"/>'
    nums = ''.join(f'<path d="{SEMI.path(str(d).zfill(3), 30, cx + math.cos(math.radians(d - 90)) * (r - 64), cy + math.sin(math.radians(d - 90)) * (r - 64) + 11)}" fill="#2a1e0c"/>' for d in (60, 120, 240, 300))
    north = f'<path d="{BLACK.path("N", 42, cx, cy - r + 72)}" fill="#8a1a10"/>'
    body = f"""{rivets}
    <circle cx="{cx}" cy="{cy}" r="{r + 26}" fill="#000" opacity="0.45" filter="url(#soft)"/>
    <circle cx="{cx}" cy="{cy}" r="{r + 22}" fill="url(#brassR)"/>
    <circle cx="{cx}" cy="{cy}" r="{r}" fill="#e2d4ac"/>
    <circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="#6a4a1a" stroke-width="6"/>
    {ticks}{nums}
    <line x1="{cx - r + 50}" y1="{cy}" x2="{cx + r - 50}" y2="{cy}" stroke="#8a1a10" stroke-width="5" opacity="0.7"/>
    <line x1="{cx}" y1="{cy - r + 110}" x2="{cx}" y2="{cy + r - 50}" stroke="#8a1a10" stroke-width="5" opacity="0.7"/>
    <ellipse cx="{cx}" cy="{cy + 238}" rx="110" ry="22" fill="#000" opacity="0.45" filter="url(#softer)"/>
    <path d="M{cx - 74} {cy - 40} Q{cx - 70} {cy - 160} {cx} {cy - 205} Q{cx + 70} {cy - 160} {cx + 74} {cy - 40} Z" fill="url(#noseB)"/>
    <rect x="{cx - 76}" y="{cy - 46}" width="152" height="140" rx="6" fill="url(#shellB)"/>
    <rect x="{cx - 80}" y="{cy + 20}" width="160" height="22" rx="4" fill="url(#caseB)"/>
    <rect x="{cx - 80}" y="{cy + 94}" width="160" height="140" rx="6" fill="url(#caseB)"/>
    <rect x="{cx - 92}" y="{cy + 218}" width="184" height="20" rx="6" fill="url(#caseB)"/>
    <path d="{SEMI.path('HE', 44, cx, cy + 46 + 12)}" fill="#e8dcbc" opacity="0.0"/>
    <rect x="{cx - 76}" y="{cy - 46}" width="152" height="140" rx="6" fill="none" stroke="#2a2e20" stroke-width="3"/>
    {north}"""
    return tile(defs, bg, body, 'BULWARK', 'HEAVY GUN CREW', title_fill='#e8b850', glow='#a8701a', tag_fill='#b8b090', title_size=160)
ICONS['bulwark'] = bulwark

# ---------------------------------------------------------------- ACCESS DENIED: an ID badge under a red DENIED stamp
def access():
    defs = radial('bg', '#22344a', '#0a1016', cy='40%') + """
    <linearGradient id="card" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbfbf6"/><stop offset="1" stop-color="#dcdcd2"/></linearGradient>
    <clipPath id="photo"><rect x="392" y="330" width="240" height="250" rx="10"/></clipPath>"""
    bg = f'<rect width="{S}" height="{S}" fill="url(#bg)"/>' + ''.join(f'<rect x="{i * 128}" y="0" width="128" height="40" fill="{"#c8302a" if i % 2 == 0 else "#ececec"}"/>' for i in range(8))
    stamp_d = BLACK.path('DENIED', 150, 512, 520)
    body = f"""
    <g transform="rotate(-5 512 440)">
      <rect x="342" y="116" width="360" height="610" rx="30" fill="#000" opacity="0.5" filter="url(#softer)" transform="translate(10 16)"/>
      <path d="M512 60 V140" stroke="#5a6a7a" stroke-width="16"/>
      <rect x="332" y="110" width="360" height="610" rx="30" fill="url(#card)"/>
      <rect x="472" y="128" width="80" height="18" rx="9" fill="#c0c0b8"/>
      <path d="M332 170 H692 V270 H332 Z" fill="#c8302a"/>
      <path d="M388 190 l26 10 v26 q-4 20 -26 30 q-22 -10 -26 -30 v-26 z" fill="#ffffff"/>
      <rect x="432" y="196" width="210" height="26" rx="6" fill="#ffffff"/><rect x="432" y="232" width="130" height="14" rx="5" fill="#ffffff" opacity="0.75"/>
      <rect x="392" y="330" width="240" height="250" rx="10" fill="#d4dde6"/>
      <g clip-path="url(#photo)">
        <ellipse cx="512" cy="610" rx="120" ry="80" fill="#3a4450"/>
        <rect x="494" y="486" width="36" height="50" fill="#c98e66"/>
        <ellipse cx="512" cy="440" rx="60" ry="74" fill="#c98e66"/>
        <path d="M450 430 q0 -80 62 -80 q62 0 62 80 q-20 -44 -62 -44 q-42 0 -62 44 z" fill="#2a1a10"/>
        <circle cx="490" cy="440" r="7" fill="#1a1410"/><circle cx="534" cy="440" r="7" fill="#1a1410"/>
        <path d="M494 476 q18 12 36 0" fill="none" stroke="#7a3a30" stroke-width="5" stroke-linecap="round"/>
      </g>
      <rect x="402" y="606" width="220" height="24" rx="8" fill="#2a2a2a"/><rect x="442" y="644" width="140" height="16" rx="6" fill="#8a8a8a"/>
      <rect x="372" y="676" width="150" height="30" rx="8" fill="#c8302a"/>
    </g>
    <g transform="rotate(-14 512 470)">
      <rect x="186" y="380" width="652" height="180" rx="22" fill="#0a1016" opacity="0.35"/>
      <rect x="186" y="380" width="652" height="180" rx="22" fill="none" stroke="#ff3a2a" stroke-width="18"/>
      <rect x="208" y="402" width="608" height="136" rx="12" fill="none" stroke="#ff3a2a" stroke-width="5"/>
      <path d="{stamp_d}" fill="#ff3a2a"/>
    </g>"""
    return tile(defs, bg, body, 'ACCESS DENIED', 'SECURITY GATEHOUSE', title_fill='#ffffff', glow='#c8302a', tag_fill='#9fb0c4', title_size=118)
ICONS['access-denied'] = access

def mayday():
    defs = """
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c1a34"/><stop offset="0.5" stop-color="#2a3a6a"/><stop offset="0.72" stop-color="#d06a3a"/><stop offset="0.8" stop-color="#f0a050"/></linearGradient>
    <linearGradient id="rwy" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2c30"/><stop offset="1" stop-color="#3c3e44"/></linearGradient>
    <linearGradient id="body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8ecf0"/><stop offset="1" stop-color="#8a96a4"/></linearGradient>
    <radialGradient id="lamp"><stop offset="0" stop-color="#ffffff"/><stop offset="0.3" stop-color="#fff2c0"/><stop offset="1" stop-color="#fff2c0" stop-opacity="0"/></radialGradient>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.85"/></linearGradient>"""
    hz = 600
    bg = f'<rect width="{S}" height="{S}" fill="url(#sky)"/><rect y="{hz}" width="{S}" height="{S - hz}" fill="#1a2418"/>'
    stars = ''.join(f'<circle cx="{(i * 137) % S}" cy="{(i * 71) % 260 + 30}" r="{2 + i % 3}" fill="#fff" opacity="0.5"/>' for i in range(18))
    rw = f'<path d="M470 {hz} L554 {hz} L800 {S} L224 {S} Z" fill="url(#rwy)"/>'
    dashes = ''.join(f'<path d="M{512 - w} {y} L{512 + w} {y} L{512 + w * 1.25} {y + h} L{512 - w * 1.25} {y + h} Z" fill="#e8e8e4"/>' for y, w, h in [(615, 3, 14), (650, 5, 26), (710, 8, 44)])
    edge = ''.join(f'<circle cx="{512 + sgn * (42 + (y - hz) * 0.62)}" cy="{y}" r="{3 + (y - hz) * 0.03}" fill="#fff4c8"/>' for sgn in (-1, 1) for y in range(hz + 8, 780, 34))
    cx, cy = 512, 330
    jet = f"""
    <ellipse cx="{cx}" cy="{cy + 40}" rx="400" ry="60" fill="#000" opacity="0.35" filter="url(#soft)"/>
    <path d="M{cx} {cy - 190} L{cx + 16} {cy - 30} L{cx - 16} {cy - 30} Z" fill="url(#body)"/>
    <path d="M{cx - 120} {cy - 150} L{cx + 120} {cy - 150} L{cx + 110} {cy - 136} L{cx - 110} {cy - 136} Z" fill="url(#body)"/>
    <path d="M{cx - 380} {cy + 6} L{cx - 60} {cy - 8} L{cx + 60} {cy - 8} L{cx + 380} {cy + 6} L{cx + 380} {cy + 20} L{cx + 60} {cy + 24} L{cx - 60} {cy + 24} L{cx - 380} {cy + 20} Z" fill="url(#body)"/>
    <path d="M{cx - 380} {cy + 6} L{cx - 392} {cy - 40} L{cx - 374} {cy + 6} Z M{cx + 380} {cy + 6} L{cx + 392} {cy - 40} L{cx + 374} {cy + 6} Z" fill="#c8d0d8"/>
    <circle cx="{cx}" cy="{cy}" r="72" fill="url(#body)"/>
    <path d="M{cx - 48} {cy - 28} Q{cx} {cy - 56} {cx + 48} {cy - 28} L{cx + 40} {cy - 8} Q{cx} {cy - 26} {cx - 40} {cy - 8} Z" fill="#1a2430"/>
    {''.join(f'<circle cx="{cx + sx}" cy="{cy - 46}" r="40" fill="url(#body)"/><circle cx="{cx + sx}" cy="{cy - 46}" r="28" fill="#20262c"/><circle cx="{cx + sx}" cy="{cy - 46}" r="10" fill="#5a646e"/>' for sx in (-108, 108))}
    {''.join(f'<rect x="{cx + gx - 6}" y="{cy + 60}" width="12" height="70" fill="#5a646e"/><rect x="{cx + gx - 16}" y="{cy + 120}" width="32" height="34" rx="8" fill="#14181c"/>' for gx in (-120, 0, 120))}
    {''.join(f'<circle cx="{cx + lx}" cy="{cy + 14}" r="90" fill="url(#lamp)"/>' for lx in (-200, 200))}
    <circle cx="{cx - 380}" cy="{cy + 12}" r="14" fill="#ff4a3a"/><circle cx="{cx + 380}" cy="{cy + 12}" r="14" fill="#4aff7a"/>"""
    body = stars + rw + dashes + edge + jet + f'<rect y="700" width="{S}" height="{S - 700}" fill="url(#fade)"/>'
    return tile(defs, bg, body, 'MAYDAY', 'FLIGHT NG214 · ESCAPE ROOM', title_fill='#ff6a4a', glow='#c02a10', tag_fill='#d8c8b8', title_size=170)
ICONS['mayday'] = mayday

# ---------------------------------------------------------------- AFTER HOURS: a locked school door with a maths keypad, dusk behind
def afterhours():
    defs = radial('bg', '#2a3a6a', '#0c1224', cy='35%') + """
    <linearGradient id="door" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2a4a7a"/><stop offset="0.5" stop-color="#3a64a0"/><stop offset="1" stop-color="#22406c"/></linearGradient>
    <linearGradient id="padb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a4048"/><stop offset="1" stop-color="#1a1e22"/></linearGradient>"""
    bg = f'<rect width="{S}" height="{S}" fill="url(#bg)"/>'
    cols = ['#e8443a', '#f08a24', '#f2cc2a', '#3aae5a', '#3a7ae8', '#9a5ad8']
    keys = ''
    for i, k in enumerate(['1','2','3','4','5','6','7','8','9','×','0','=']):
        c, r = i % 3, i // 3; X, Y = 560 + c * 92, 250 + r * 84
        keys += f'<rect x="{X}" y="{Y}" width="80" height="72" rx="12" fill="#4a525c"/><path d="{BLACK.path(k, 40, X + 40, Y + 50)}" fill="#fff"/>'
    dots = ''.join(f'<circle cx="{230 + i * 52}" cy="610" r="20" fill="{c}"/>' for i, c in enumerate(cols))
    sums = ''.join(f'<path d="{SEMI.path(t, sz, x, y)}" fill="#ffffff" opacity="0.18" transform="rotate({rot} {x} {y})"/>' for t, sz, x, y, rot in [('x² + 3x', 60, 200, 150, -8), ('½', 80, 880, 140, 10), ('π', 90, 120, 420, 0), ('5 : 3', 54, 900, 690, -6), ('%', 80, 130, 720, 8)])
    body = f"""{sums}
    <rect x="190" y="120" width="660" height="560" rx="24" fill="#000" opacity="0.45" filter="url(#soft)"/>
    <rect x="180" y="110" width="660" height="560" rx="24" fill="url(#door)" stroke="#16263e" stroke-width="10"/>
    <rect x="210" y="140" width="290" height="200" rx="10" fill="#f0a050"/>
    <rect x="210" y="140" width="290" height="200" rx="10" fill="none" stroke="#e8eef4" stroke-width="10"/>
    <line x1="355" y1="140" x2="355" y2="340" stroke="#e8eef4" stroke-width="8"/>
    <rect x="215" y="380" width="250" height="70" rx="10" fill="#2a8a3a"/><path d="{BLACK.path('FIRE EXIT', 38, 340, 428)}" fill="#fff"/>
    <rect x="540" y="200" width="290" height="420" rx="18" fill="url(#padb)" stroke="#0c0e10" stroke-width="6"/>
    <rect x="560" y="214" width="250" height="26" rx="6" fill="#05080b"/>
    {keys}{dots}"""
    return tile(defs, bg, body, 'AFTER HOURS', 'GCSE MATHS ESCAPE ROOM', title_fill='#f2cc2a', glow='#a87a10', tag_fill='#c8d8f0', title_size=128)
ICONS['after-hours'] = afterhours

# ---------------------------------------------------------------- THE HOLLOW CROWN: a cracked gold crown over a glowing ruby heart, green grave-fire either side
def hollow():
    defs = radial('bg', '#1e2a22', '#050606', cy='42%') + """
    <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset="0.5" stop-color="#c8902a"/><stop offset="1" stop-color="#6a4810"/></linearGradient>
    <radialGradient id="ruby" cx="45%" cy="40%"><stop offset="0" stop-color="#ff9a9a"/><stop offset="0.35" stop-color="#e8202a"/><stop offset="1" stop-color="#5a0008"/></radialGradient>
    <radialGradient id="rglow"><stop offset="0" stop-color="#ff3040" stop-opacity="0.75"/><stop offset="1" stop-color="#ff3040" stop-opacity="0"/></radialGradient>
    <radialGradient id="gglow"><stop offset="0" stop-color="#70ff9a" stop-opacity="0.9"/><stop offset="0.4" stop-color="#40c870" stop-opacity="0.35"/><stop offset="1" stop-color="#40c870" stop-opacity="0"/></radialGradient>"""
    bg = f'<rect width="{S}" height="{S}" fill="url(#bg)"/>'
    bricks = ''.join(f'<rect x="{(c * 128 + (r % 2) * 64) - 64}" y="{r * 64}" width="120" height="56" rx="6" fill="#ffffff" opacity="0.035"/>' for r in range(11) for c in range(10))
    fires = ''.join(f'<circle cx="{x}" cy="420" r="150" fill="url(#gglow)"/><path d="M{x} 300 Q{x + 40} 380 {x + 26} 430 Q{x} 470 {x - 26} 430 Q{x - 40} 380 {x} 300 Z" fill="#bfffd0" opacity="0.9"/><rect x="{x - 40}" y="440" width="80" height="22" rx="6" fill="#2a2624"/><rect x="{x - 10}" y="460" width="20" height="160" fill="#2a2624"/>' for x in (150, 874))
    crown = """
    <path d="M300 470 L300 300 L380 380 L450 250 L512 360 L574 250 L644 380 L724 300 L724 470 Z" fill="url(#gold)" stroke="#3a2808" stroke-width="10" stroke-linejoin="round"/>
    <rect x="290" y="450" width="444" height="70" rx="12" fill="url(#gold)" stroke="#3a2808" stroke-width="10"/>
    <path d="M520 255 L500 330 L535 390 L505 470 L530 520" fill="none" stroke="#1a1006" stroke-width="12" stroke-linejoin="round"/>
    <circle cx="380" cy="485" r="14" fill="#3a8a5a"/><circle cx="644" cy="485" r="14" fill="#3a8a5a"/>"""
    heart = """<circle cx="512" cy="640" r="190" fill="url(#rglow)"/>
    <path d="M512 560 L590 620 L560 720 L464 720 L434 620 Z" fill="url(#ruby)" stroke="#3a0006" stroke-width="8" stroke-linejoin="round"/>
    <path d="M512 560 L530 640 L512 720 M434 620 L530 640 L590 620" fill="none" stroke="#ffb0b0" stroke-width="4" opacity="0.6"/>"""
    body = bricks + fires + heart + crown + f'<rect y="700" width="{S}" height="{S - 700}" fill="url(#fade)"/>'
    defs += '<linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.85"/></linearGradient>'
    return tile(defs, bg, body, 'THE HOLLOW CROWN', 'TABLETOP ONE-SHOT', title_fill='#f0c870', glow='#8a5a10', tag_fill='#a8e0b8', title_size=104)
ICONS['hollow-crown'] = hollow

# ---------------------------------------------------------------- CLEARED FOR UPLOAD: an airliner on a blueprint grid, data flowing up into it, a green "cleared" tick
def upload():
    defs = radial('bg', '#1f4a78', '#08162a', cy='38%') + """
    <linearGradient id="jet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#cfe2f2"/></linearGradient>
    <radialGradient id="okg"><stop offset="0" stop-color="#3cff8a" stop-opacity="0.55"/><stop offset="1" stop-color="#3cff8a" stop-opacity="0"/></radialGradient>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.8"/></linearGradient>"""
    bg = f'<rect width="{S}" height="{S}" fill="url(#bg)"/>'
    grid = ''.join(f'<line x1="{i}" y1="0" x2="{i}" y2="{S}" stroke="#7fc4ff" stroke-opacity="{0.16 if i % 128 == 0 else 0.06}" stroke-width="2"/>' for i in range(0, S + 1, 32))
    grid += ''.join(f'<line x1="0" y1="{i}" x2="{S}" y2="{i}" stroke="#7fc4ff" stroke-opacity="{0.16 if i % 128 == 0 else 0.06}" stroke-width="2"/>' for i in range(0, S + 1, 32))
    bits = ''
    for k, (x, y0) in enumerate([(430, 700), (512, 730), (594, 700)]):
        for j in range(5):
            ch = '10110'[(j + k) % 5]
            bits += f'<path d="{SEMI.path(ch, 40, x, y0 - j * 52)}" fill="#7fe0ff" opacity="{0.9 - j * 0.16}"/>'
    jet = """<g transform="translate(0 -20)">
      <path d="M512 110 C538 110 548 160 548 215 L548 300 L815 410 L815 452 L548 402 L548 556 L622 608 L622 640 L512 618 L402 640 L402 608 L476 556 L476 402 L209 452 L209 410 L476 300 L476 215 C476 160 486 110 512 110 Z" fill="#000" opacity="0.45" filter="url(#soft)" transform="translate(12 18)"/>
      <path d="M512 110 C538 110 548 160 548 215 L548 300 L815 410 L815 452 L548 402 L548 556 L622 608 L622 640 L512 618 L402 640 L402 608 L476 556 L476 402 L209 452 L209 410 L476 300 L476 215 C476 160 486 110 512 110 Z" fill="url(#jet)" stroke="#0c2440" stroke-width="8" stroke-linejoin="round"/>
      <path d="M500 150 L524 150 L520 175 L504 175 Z" fill="#2a5a8a"/>
      <rect x="300" y="395" width="44" height="70" rx="14" fill="#9fb6cc" stroke="#0c2440" stroke-width="6"/><rect x="680" y="395" width="44" height="70" rx="14" fill="#9fb6cc" stroke="#0c2440" stroke-width="6"/>
    </g>"""
    ok = """<circle cx="770" cy="610" r="170" fill="url(#okg)"/>
    <circle cx="770" cy="610" r="96" fill="#16a34a" stroke="#ffffff" stroke-width="12"/>
    <path d="M722 612 L758 648 L824 574" fill="none" stroke="#ffffff" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>"""
    dims = '<path d="M209 520 L209 560 M815 520 L815 560 M209 540 L815 540" stroke="#7fc4ff" stroke-opacity="0.35" stroke-width="4" fill="none"/>'
    body = grid + dims + bits + jet + ok + f'<rect y="690" width="{S}" height="{S - 690}" fill="url(#fade)"/>'
    return tile(defs, bg, body, 'CLEARED FOR UPLOAD', 'AEROSPACE SOFTWARE ESCAPE ROOM', title_fill='#ffffff', glow='#2f9bd8', tag_fill='#9fd3f2', title_size=100)
ICONS['cleared-for-upload'] = upload

# ---------------------------------------------------------------- FOUR CORNERS: a flat white from above, its latte art a bar chart, one pin per café in each corner
def fourcorners():
    defs = radial('bg', '#4a3326', '#140c08', cy='40%') + """
    <radialGradient id="cof" cx="50%" cy="45%"><stop offset="0" stop-color="#a8673a"/><stop offset="0.8" stop-color="#6b3c1e"/><stop offset="1" stop-color="#3a1f0e"/></radialGradient>
    <radialGradient id="sau" cx="50%" cy="40%"><stop offset="0" stop-color="#fbf6ec"/><stop offset="1" stop-color="#d9cbb2"/></radialGradient>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.85"/></linearGradient>"""
    bg = f'<rect width="{S}" height="{S}" fill="url(#bg)"/>'
    planks = ''.join(f'<rect x="{i * 128}" y="0" width="124" height="{S}" fill="#ffffff" opacity="{0.02 + (i % 3) * 0.012}"/>' for i in range(8))
    cx, cy = 512, 400
    cup = f"""<ellipse cx="{cx + 14}" cy="{cy + 22}" rx="300" ry="290" fill="#000" opacity="0.45" filter="url(#soft)"/>
    <circle cx="{cx}" cy="{cy}" r="290" fill="url(#sau)"/><circle cx="{cx}" cy="{cy}" r="250" fill="none" stroke="#cbb994" stroke-width="4"/>
    <path d="M{cx + 200} {cy - 40} q90 -10 96 40 q6 50 -90 40" fill="none" stroke="#f3ebdc" stroke-width="34" stroke-linecap="round"/>
    <circle cx="{cx}" cy="{cy}" r="205" fill="#f3ebdc"/><circle cx="{cx}" cy="{cy}" r="182" fill="url(#cof)"/>"""
    bars = ''.join(f'<rect x="{cx - 112 + i * 60}" y="{cy + 90 - h}" width="40" height="{h}" rx="14" fill="#fbf1de" opacity="0.95"/>' for i, h in enumerate([150, 92, 128, 108]))
    art = bars + f'<path d="M{cx - 130} {cy + 104} L{cx + 130} {cy + 104}" stroke="#fbf1de" stroke-width="10" stroke-linecap="round" opacity="0.9"/>'
    pins = ''
    for (px, py, col, L) in [(150, 130, '#b5562d', 'F'), (874, 130, '#3f7f8c', 'P'), (874, 640, '#7a5fa0', 'S'), (150, 640, '#5f8a3a', 'C')]:
        pins += f'<circle cx="{px}" cy="{py}" r="62" fill="{col}" stroke="#f3ebdc" stroke-width="8"/><path d="{BLACK.path(L, 62, px, py + 22)}" fill="#f3ebdc"/>'
    body = planks + cup + art + pins + f'<rect y="690" width="{S}" height="{S - 690}" fill="url(#fade)"/>'
    return tile(defs, bg, body, 'FOUR CORNERS', 'POUR DECISIONS · DATA ESCAPE ROOM', title_fill='#f3ebdc', glow='#c8643b', tag_fill='#e0b48a', title_size=140)
ICONS['four-corners'] = fourcorners


# ---------------------------------------------------------------- LOCKDOWN HQ: a floor plan with a walked route to the locked server room
def lockdownhq():
    defs = radial('bg', '#3a0a10', '#0b0d10') + '''
    <linearGradient id="lockb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff5a50"/><stop offset="1" stop-color="#a5161e"/></linearGradient>
    <linearGradient id="shk" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a9198"/><stop offset="0.5" stop-color="#e8ecef"/><stop offset="1" stop-color="#7a8188"/></linearGradient>'''
    bg = f'<rect width="{S}" height="{S}" fill="url(#bg)"/>'
    wall = 'fill="#16202a" stroke="#7fb6e6" stroke-opacity="0.75" stroke-width="8"'
    # rooms as the building is laid out: office left, meeting and server right, reception at the bottom
    rooms = [(110, 90, 430, 400), (540, 90, 374, 210), (540, 300, 187, 190), (300, 490, 614, 90), (390, 580, 250, 150)]
    plan = ''.join(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" {wall}/>' for x, y, w, h in rooms)
    plan += '<rect x="727" y="300" width="187" height="190" rx="10" fill="#3a0d12" stroke="#ff5050" stroke-opacity="0.9" stroke-width="8"/>'
    gaps = ''.join(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="#16202a"/>' for x, y, w, h in [(470, 482, 60, 16), (616, 482, 50, 16), (466, 572, 96, 16), (532, 190, 16, 50)])
    desks = ''.join(f'<rect x="{x}" y="{y}" width="70" height="40" rx="6" fill="#7fb6e6" opacity="0.18"/>' for x, y in [(150, 150), (150, 250), (150, 350), (300, 180), (300, 300)])
    board = '<rect x="880" y="140" width="14" height="110" rx="4" fill="#e8ecef" opacity="0.6"/>'
    # the walked route: footsteps from reception up the corridor to the server room door
    route = '<path d="M515 690 L515 535 L820 535 L820 500" fill="none" stroke="#ffc040" stroke-width="12" stroke-dasharray="4 26" stroke-linecap="round"/>'
    steps = ''.join(f'<ellipse cx="{x}" cy="{y}" rx="13" ry="19" fill="#ffc040" opacity="{o}" transform="rotate({r} {x} {y})"/>' for x, y, r, o in [(500, 700, 0, 0.5), (530, 650, 0, 0.65), (600, 545, 90, 0.8), (680, 525, 90, 0.9)])
    lock = '''
    <ellipse cx="820" cy="470" rx="80" ry="12" fill="#000" opacity="0.5" filter="url(#softer)"/>
    <path d="M778 380 V350 a42 42 0 0 1 84 0 V380" fill="none" stroke="url(#shk)" stroke-width="18" stroke-linecap="round"/>
    <rect x="752" y="372" width="136" height="96" rx="16" fill="url(#lockb)"/>
    <circle cx="820" cy="410" r="14" fill="#2a0508"/><path d="M813 418 h14 l5 30 h-24 z" fill="#2a0508"/>
    <rect x="752" y="372" width="136" height="96" rx="16" fill="#ff4040" opacity="0.35" filter="url(#soft)"/>'''
    body = plan + gaps + desks + board + route + steps + lock
    return tile(defs, bg, body, 'LOCKDOWN HQ', 'WALK-ROUND ESCAPE ROOM', title_fill='#ff4a4a', glow='#ff2020', tag_fill='#b8a0a4', title_size=130)
ICONS['lockdown-hq'] = lockdownhq



# ---------------------------------------------------------------- RAINY DAY: a coffee cup under an umbrella in the storm
def rainyday():
    defs = radial('bg', '#1d3a52', '#070d14', cy='35%') + """
    <linearGradient id="umb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e0773f"/><stop offset="1" stop-color="#a8452a"/></linearGradient>
    <radialGradient id="cupc" cx="50%" cy="40%"><stop offset="0" stop-color="#fbf6ec"/><stop offset="1" stop-color="#d9cbb2"/></radialGradient>
    <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f6f8f"/><stop offset="1" stop-color="#123447"/></linearGradient>"""
    bg = f'<rect width="{S}" height="{S}" fill="url(#bg)"/>'
    import random
    R = random.Random(7)
    rain = ''.join(f'<line x1="{x0}" y1="{y0}" x2="{x0 - 18}" y2="{y0 + 60}" stroke="#9fc8e8" stroke-opacity="{0.25 + R.random() * 0.35:.2f}" stroke-width="4" stroke-linecap="round"/>'
                   for x0, y0 in [(R.randint(20, 1000), R.randint(-20, 640)) for _ in range(70)] if not (300 < x0 < 740 and 150 < y0 < 600))
    bolt = '<path d="M820 70 L760 210 L815 205 L770 330 L880 170 L825 175 L870 70 Z" fill="#ffe27a" opacity="0.9"/>'
    cx = 512
    umbrella = f"""<path d="M{cx - 290} 330 Q{cx} 70 {cx + 290} 330 Q{cx + 218} 300 {cx + 145} 330 Q{cx + 72} 300 {cx} 330 Q{cx - 72} 300 {cx - 145} 330 Q{cx - 218} 300 {cx - 290} 330 Z" fill="url(#umb)"/>
    <path d="M{cx} 330 Q{cx - 70} 200 {cx} 118 M{cx} 330 Q{cx + 70} 200 {cx} 118" stroke="#7a2f1c" stroke-width="5" fill="none" opacity="0.6"/>
    <rect x="{cx - 6}" y="100" width="12" height="24" rx="5" fill="#2e211a"/>
    <path d="M{cx} 330 V470" stroke="#2e211a" stroke-width="12" stroke-linecap="round"/>"""
    cup = f"""<path d="M{cx - 120} 470 H{cx + 120} L{cx + 100} 600 Q{cx} 630 {cx - 100} 600 Z" fill="url(#cupc)"/>
    <path d="M{cx + 115} 495 q70 0 66 45 q-4 40 -78 34" fill="none" stroke="#f3ebdc" stroke-width="22" stroke-linecap="round"/>
    <ellipse cx="{cx}" cy="470" rx="120" ry="22" fill="#6b3c1e"/>
    <path d="M{cx} 520 c-16 22 -22 34 -22 46 a22 22 0 0 0 44 0 c0 -12 -6 -24 -22 -46 z" fill="#2e211a"/>"""
    waves = f'<path d="M0 640 Q128 600 256 640 T512 640 T768 640 T1024 640 V{S} H0 Z" fill="url(#sea)" opacity="0.9"/>'
    body = rain + bolt + umbrella + cup + waves
    return tile(defs, bg, body, 'RAINY DAY', 'DISASTER RECOVERY ESCAPE ROOM', title_fill='#f3ebdc', glow='#3b82f6', tag_fill='#9fc8e8', title_size=150)
ICONS['rainy-day'] = rainyday


def flagged():
    # a learner's draft on the desk, a red flag planted in it, and a scale balancing a score against evidence
    defs = radial('bg', '#155e6e', '#061a20', cy='35%') + """
    <linearGradient id="pap" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbfaf6"/><stop offset="1" stop-color="#dfe4e2"/></linearGradient>
    <linearGradient id="flg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f07a30"/><stop offset="1" stop-color="#b9461a"/></linearGradient>"""
    bg = f'<rect width="{S}" height="{S}" fill="url(#bg)"/>'
    paper = '<g transform="rotate(-6 470 400)"><rect x="250" y="120" width="420" height="540" rx="14" fill="url(#pap)"/>' + \
        ''.join(f'<rect x="300" y="{y}" width="{w}" height="16" rx="8" fill="#9fb3b8" opacity="0.8"/>' for y, w in [(190, 260), (240, 320), (275, 300), (310, 320), (345, 250), (400, 320), (435, 290), (470, 320), (505, 220), (560, 300), (595, 260)]) + \
        '<rect x="292" y="392" width="336" height="128" rx="10" fill="#e36414" opacity="0.18"/></g>'
    flag = '<path d="M640 610 L640 170" stroke="#2a3a40" stroke-width="16" stroke-linecap="round"/><path d="M646 175 Q740 140 830 180 Q760 225 830 270 Q740 235 646 262 Z" fill="url(#flg)"/>'
    stamp = '<g transform="rotate(10 760 470)"><circle cx="760" cy="470" r="92" fill="none" stroke="#e36414" stroke-width="10"/><text x="760" y="492" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="66" fill="#e36414">87%</text></g>'
    body = paper + flag + stamp
    return tile(defs, bg, body, 'FLAGGED', 'AI ETHICS ESCAPE ROOM', title_fill='#f6f1e7', glow='#e36414', tag_fill='#9fd6dc', title_size=160)
ICONS['flagged'] = flagged


def finaldraft():
    # a dissertation in red pen, with the 10am deadline on a clock
    defs = radial('bg', '#3a4a86', '#0d1124', cy='35%') + """
    <linearGradient id="pap" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbfaf6"/><stop offset="1" stop-color="#dfe2ea"/></linearGradient>"""
    bg = f'<rect width="{S}" height="{S}" fill="url(#bg)"/>'
    back = '<g transform="rotate(7 520 400)"><rect x="300" y="130" width="400" height="520" rx="12" fill="#c9cfe0"/></g>'
    paper = '<g transform="rotate(-5 470 400)"><rect x="240" y="120" width="420" height="540" rx="14" fill="url(#pap)"/>' + \
        '<rect x="290" y="170" width="230" height="22" rx="8" fill="#33406a"/>' + \
        ''.join(f'<rect x="290" y="{y}" width="{w}" height="14" rx="7" fill="#a8b2c8"/>' for y, w in [(230, 300), (262, 270), (294, 310), (326, 220), (380, 300), (412, 280), (444, 300), (498, 260), (530, 300), (562, 200)]) + \
        '<path d="M300 405 Q420 395 590 420" stroke="#d63a2f" stroke-width="9" fill="none" stroke-linecap="round"/>' + \
        '<path d="M520 540 l26 30 l52 -70" stroke="#d63a2f" stroke-width="12" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>'
    clock = '<circle cx="770" cy="520" r="118" fill="#fff" stroke="#e36414" stroke-width="16"/>' + \
        ''.join(f'<rect x="766" y="414" width="8" height="22" fill="#33406a" transform="rotate({a} 770 520)"/>' for a in range(0, 360, 30)) + \
        '<path d="M770 520 L712 487" stroke="#33406a" stroke-width="14" stroke-linecap="round"/><path d="M770 520 L770 432" stroke="#33406a" stroke-width="10" stroke-linecap="round"/><circle cx="770" cy="520" r="12" fill="#e36414"/>'
    body = back + paper + clock
    return tile(defs, bg, body, 'FINAL DRAFT', 'DISSERTATION ESCAPE ROOM', title_fill='#f6f1e7', glow='#6b7fe0', tag_fill='#c3cbf0', title_size=140)
ICONS['final-draft'] = finaldraft


# ---------------------------------------------------------------- THE GRID: two racers on a continuous neon track
def thegrid():
    defs = radial('bg', '#142845', '#060912') + """
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#060912" stop-opacity="0"/>
      <stop offset="1" stop-color="#060912"/>
    </linearGradient>"""
    bg = f'<rect width="{S}" height="{S}" fill="url(#bg)"/>'
    grid = ''.join(f'<path d="M0 {y} l1024 512 M0 {y} l1024 -512" fill="none" stroke="#7398cb" stroke-width="3" opacity=".25"/>'
                   for y in range(-512, 1400, 80))

    def racer(colour, route, x, y, turn, scale):
        return f"""<g stroke="{colour}" fill="none" stroke-linejoin="round">
          <path d="{route}" stroke-width="76" opacity=".52" filter="url(#soft)"/>
          <path d="{route}" stroke-width="36"/>
          <path d="{route}" stroke-width="11" stroke="white"/>
          <g transform="translate({x} {y}) rotate({turn}) scale({scale})">
            <path d="M155 0 L-98 88 L-56 0 L-98 -88 Z" fill="{colour}" stroke-width="13" filter="url(#soft)"/>
            <path d="M155 0 L-98 88 L-56 0 L-98 -88 Z" fill="{colour}" stroke="white" stroke-width="7"/>
            <path d="M133 0 L-87 61 L-65 32 L-18 0 L-65 -32 L-87 -61 Z" fill="#091226" stroke-width="3"/>
            <path d="M83 0 L-16 17 L-40 0 L-16 -17 Z" fill="#5682ae" stroke="#091226" stroke-width="6"/>
            <path d="M67 0 L-16 -13 L-33 -2 Z" fill="white" stroke="none"/>
            <path d="M-175 -41 L-98 -41 M-212 41 L-113 41" stroke-width="9"/>
          </g>
        </g>"""

    body = grid + racer('#19e4ff', 'M1100 50 L780 210 530 85 326 187', 326, 187, 153.435, .88)
    body += racer('#c4ff39', 'M-60 360 L180 480 338 401 568 516 763 418', 763, 418, -26.565, 1.15)
    body += '<rect y="550" width="1024" height="180" fill="url(#fade)"/>'
    return tile(defs, bg, body, 'THE GRID', 'LIGHT TRAIL SURVIVAL', title_fill='#c4ff39', glow='#75a923', tag_fill='#bcf4ff', title_size=170)
ICONS['the-grid'] = thegrid

def fruit_frenzy():
    defs = radial('bg', '#ff7855', '#260e49', cy='42%')
    bg = '<rect width="1024" height="1024" fill="url(#bg)"/>'
    body = '<g transform="rotate(-26 512 340)">'
    for dy, angle in ((-38,180),(38,0)):
        body += f'<g transform="translate(512 {340+dy}) rotate({angle})"><path d="M-256 0A256 256 0 0 0 256 0Z" fill="#ff3052" stroke="#2cd37e" stroke-width="32"/><path d="M-233 0A233 233 0 0 0 233 0Z" fill="#ff3857" stroke="#fcffab" stroke-width="17"/>'
        for x,y in ((-164,55),(-100,133),(0,159),(100,133),(164,55),(-53,64),(53,64)):
            body += f'<ellipse cx="{x}" cy="{y}" rx="10" ry="22" fill="#420e39"/>'
        body += '</g>'
    body += '<path d="M22 346 Q410 271 1004 306 Q456 344 22 346" fill="white"/></g>'
    return tile(defs,bg,body,'FRUIT FRENZY','360°  ·  MOTION ARCADE',title_fill='#ffef58',glow='#ff475e',tag_fill='#fffade',title_size=118)
ICONS['fruit-frenzy'] = fruit_frenzy


def neonshift():
    # a cyberpunk skyline at night: lit windows, a pink glow behind the towers, rain and a flying car
    import random
    R = random.Random(42)
    defs = radial('bg', '#5a1a6e', '#0b0518', cy='58%', r='70%') + """
    <linearGradient id="glowsun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff3fa4"/><stop offset="1" stop-color="#ffb02e"/></linearGradient>
    <filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="14"/></filter>"""
    bg = f'<rect width="{S}" height="{S}" fill="url(#bg)"/>'
    sun = '<circle cx="512" cy="430" r="190" fill="url(#glowsun)" opacity="0.85" filter="url(#soft)"/><circle cx="512" cy="430" r="150" fill="url(#glowsun)"/>' + \
        ''.join(f'<rect x="300" y="{y}" width="424" height="{h}" fill="#1a0826"/>' for y, h in [(440, 8), (470, 12), (500, 16), (530, 20), (560, 26)])
    towers = ''
    x = 60
    while x < 964:
        w = R.randint(60, 120); h = R.randint(220, 470); top = 760 - h
        towers += f'<rect x="{x}" y="{top}" width="{w}" height="{h + 10}" fill="#120a24" stroke="#29e0ff" stroke-opacity="0.35" stroke-width="2"/>'
        for wy in range(top + 18, 740, 26):
            for wx in range(x + 10, x + w - 14, 20):
                if R.random() < 0.45:
                    c = R.choice(['#ffcf8a', '#8fe3ff', '#ff8fe0', '#ffcf8a'])
                    towers += f'<rect x="{wx}" y="{wy}" width="10" height="12" fill="{c}" opacity="{R.choice([0.65, 0.9, 1])}"/>'
        x += w + R.randint(4, 18)
    sign = '<rect x="140" y="520" width="150" height="46" rx="6" fill="none" stroke="#ff3fa4" stroke-width="5"/><rect x="740" y="470" width="46" height="130" rx="6" fill="none" stroke="#29e0ff" stroke-width="5"/>'
    car = '<rect x="610" y="300" width="70" height="14" rx="7" fill="#29e0ff"/><rect x="560" y="304" width="44" height="6" rx="3" fill="#29e0ff" opacity="0.4"/>'
    rain = ''.join(f'<line x1="{R.randint(0, 1024)}" y1="{y}" x2="{0}" y2="0" stroke="#bcd0ff" stroke-opacity="0.18" stroke-width="2"/>'.replace('x2="0" y2="0"', '') for y in [])
    for _ in range(70):
        rx, ry = R.randint(0, 1024), R.randint(0, 760)
        rain += f'<line x1="{rx}" y1="{ry}" x2="{rx - 8}" y2="{ry + 40}" stroke="#c8d6ff" stroke-opacity="0.22" stroke-width="2"/>'
    ground = '<rect x="0" y="758" width="1024" height="266" fill="#0b0518"/><rect x="0" y="756" width="1024" height="5" fill="#ff3fa4"/>'
    body = sun + towers + sign + car + rain + ground
    return tile(defs, bg, body, 'NEON SHIFT', 'PHONE PARTY GAME', title_fill='#ffffff', glow='#ff3fa4', tag_fill='#7ff0ff', title_size=150)
ICONS['neon-shift'] = neonshift


def backdoor():
    # a glass tower at night seen head-on: one floor lit pink, a vault door with a glowing keyhole in front
    import random
    R = random.Random(7)
    defs = radial('bg', '#3a0f4e', '#06040f', cy='40%', r='75%') + """
    <linearGradient id="bdglass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#16213a"/><stop offset="1" stop-color="#0a0f1c"/></linearGradient>
    <filter id="bdsoft" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="16"/></filter>"""
    bg = f'<rect width="{S}" height="{S}" fill="url(#bg)"/>'
    tower = '<rect x="292" y="60" width="440" height="720" fill="url(#bdglass)" stroke="#29d8ff" stroke-opacity="0.55" stroke-width="4"/>'
    for y in range(90, 760, 44):
        lit = y == 354
        for x in range(312, 712, 50):
            c = '#ff3fa4' if lit else R.choice(['#1c2a44', '#1c2a44', '#29d8ff', '#22304c'])
            op = 1 if lit else (0.55 if c == '#29d8ff' else 1)
            tower += f'<rect x="{x}" y="{y}" width="38" height="30" fill="{c}" opacity="{op}"/>'
    tower += '<rect x="292" y="344" width="440" height="50" fill="#ff3fa4" opacity="0.35" filter="url(#bdsoft)"/>'
    door = ('<circle cx="512" cy="560" r="230" fill="#ff3fa4" opacity="0.35" filter="url(#bdsoft)"/>'
            '<circle cx="512" cy="560" r="200" fill="#0b0f1a" stroke="#ff3fa4" stroke-width="14"/>'
            '<circle cx="512" cy="560" r="160" fill="none" stroke="#29d8ff" stroke-width="6" stroke-dasharray="26 18"/>'
            '<circle cx="512" cy="530" r="40" fill="#29d8ff"/><path d="M490 548 L534 548 L552 640 L472 640 Z" fill="#29d8ff"/>'
            '<circle cx="512" cy="530" r="70" fill="#29d8ff" opacity="0.3" filter="url(#bdsoft)"/>')
    ground = '<rect x="0" y="778" width="1024" height="246" fill="#06040f"/><rect x="0" y="776" width="1024" height="5" fill="#29d8ff"/>'
    return tile(defs, bg, tower + door + ground, 'BACKDOOR', 'PHONE HEIST FOR TWO', title_fill='#ffffff', glow='#ff3fa4', tag_fill='#7ff0ff', title_size=150)
ICONS['backdoor'] = backdoor


def duskmarch():
    # golden-hour sky, a low sun on the horizon and a rider silhouetted on a ridge
    defs = """<linearGradient id="dmsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1448"/><stop offset="0.45" stop-color="#a8406a"/><stop offset="0.72" stop-color="#f08a3a"/><stop offset="0.82" stop-color="#ffd27a"/></linearGradient>
    <radialGradient id="dmsun" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff4c8"/><stop offset="0.5" stop-color="#ffc85a"/><stop offset="1" stop-color="#ff9a3a" stop-opacity="0"/></radialGradient>
    <filter id="dmsoft" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="14"/></filter>"""
    bg = f'<rect width="{S}" height="{S}" fill="url(#dmsky)"/>'
    sun = '<circle cx="640" cy="640" r="260" fill="url(#dmsun)" opacity="0.8"/><circle cx="640" cy="640" r="110" fill="#fff0c0"/>'
    hills = ('<path d="M0 620 Q180 560 360 610 T720 590 T1024 600 L1024 1024 L0 1024 Z" fill="#5a2a4e" opacity="0.85"/>'
             '<path d="M0 700 Q260 640 520 690 Q760 735 1024 680 L1024 1024 L0 1024 Z" fill="#2a1226"/>')
    # rider on a horse (silhouette), sword raised
    rider = ('<g fill="#140812" transform="translate(300 520)">'
             '<path d="M40 150 Q60 110 130 108 L230 104 Q262 70 290 74 Q312 76 316 98 L296 104 Q280 112 268 134 L262 160 L280 250 L262 252 L240 176 L160 180 L140 252 L122 252 L128 176 Q86 176 70 160 L54 250 L36 250 L46 170 Z"/>'
             '<path d="M150 108 L156 40 Q160 18 182 18 Q200 20 198 40 L196 106 Z"/>'
             '<circle cx="180" cy="0" r="22"/>'
             '<path d="M196 40 L268 -86 L278 -80 L208 46 Z" fill="#fff0c0"/>'
             '<path d="M150 60 Q100 70 80 120 L150 100 Z" fill="#7a1420"/></g>')
    return tile(defs, bg, sun + hills + rider, 'DUSKMARCH', 'TRADE BEFORE NIGHTFALL', title_fill='#fff4d8', glow='#ff9a3a', tag_fill='#ffd27a', title_size=140)
ICONS['duskmarch'] = duskmarch


def continue_show():
    # an arcade continue screen on a TV-studio stage: a big pink "?" coin slot glowing under spotlights
    defs = radial('bg', '#4a1470', '#07030f', cy='38%', r='78%') + """
    <linearGradient id="cqbeam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.5"/><stop offset="1" stop-color="#ff5ab4" stop-opacity="0"/></linearGradient>
    <filter id="cqsoft" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="18"/></filter>"""
    bg = f'<rect width="{S}" height="{S}" fill="url(#bg)"/>'
    beams = ''.join(f'<path d="M{x} 0 L{x - 140 + k * 40} 760 L{x + 140 - k * 40} 760 Z" fill="url(#cqbeam)" opacity="0.35"/>' for k, x in enumerate([180, 512, 844]))
    floor = '<rect x="0" y="700" width="1024" height="324" fill="#0c0418"/>' + ''.join(f'<rect x="{x}" y="{y}" width="96" height="40" fill="{c}" opacity="0.8"/>' for (x, y, c) in [(60,720,'#ff5ab4'),(260,760,'#29d8ff'),(470,720,'#ffd23a'),(680,760,'#ff5ab4'),(880,720,'#29d8ff')])
    q = ('<circle cx="512" cy="370" r="240" fill="#ff5ab4" opacity="0.35" filter="url(#cqsoft)"/>'
         '<text x="512" y="520" text-anchor="middle" font-family="Kanit, Arial Black, sans-serif" font-style="italic" font-weight="900" font-size="430" fill="#ffffff" stroke="#ff5ab4" stroke-width="14">?</text>'
         '<text x="512" y="660" text-anchor="middle" font-family="Kanit, Arial Black, sans-serif" font-style="italic" font-weight="900" font-size="90" fill="#ffd23a">10</text>')
    return tile(defs, bg, beams + floor + q, 'CONTINUE?', 'GAMING GAME SHOW', title_fill='#ffffff', glow='#ff5ab4', tag_fill='#7ff0ff', title_size=150)
ICONS['continue'] = continue_show


# ---------------------------------------------------------------- IGLOO GAMES: the launcher's logo
# A ring of game "screens" seen from above (the launcher's ring round the room), one lit up in amber
# as the chosen game, with a play button in the middle.
RING = ['#22d3ee', '#1fb6f0', '#2a9bf2', '#3b82f6', '#4f73f0', '#6366f1', '#6f5df0', '#6366f1', '#4f73f0', '#3b82f6', '#2a9bf2', '#1fb6f0']


def igloo_mark(cx, cy, R, uid='m'):
    """The launcher mark centred on (cx, cy) with outer radius R. Returns (defs, body)."""
    import math
    defs = f"""<radialGradient id="{uid}core" cx="50%" cy="38%" r="65%"><stop offset="0" stop-color="#16304f"/><stop offset="1" stop-color="#070d18"/></radialGradient>
    <filter id="{uid}glow" filterUnits="userSpaceOnUse" x="{cx - R * 1.3:.0f}" y="{cy - R * 1.3:.0f}" width="{R * 2.6:.0f}" height="{R * 2.6:.0f}"><feGaussianBlur stdDeviation="{R * 0.045:.1f}"/></filter>"""
    n, band, gap = 12, R * 0.19, 15
    r = R - band / 2
    segs, glow = [], ''
    for i in range(n):
        a0, a1 = math.radians(-90 + i * 360 / n + gap / 2), math.radians(-90 + (i + 1) * 360 / n - gap / 2)
        x0, y0, x1, y1 = cx + r * math.cos(a0), cy + r * math.sin(a0), cx + r * math.cos(a1), cy + r * math.sin(a1)
        d = f'M{x0:.1f} {y0:.1f} A{r:.1f} {r:.1f} 0 0 1 {x1:.1f} {y1:.1f}'
        # the chosen game sits just right of the top, like the tile under the pointer
        col = '#fbbf24' if i == 0 else RING[i]
        if i == 0:
            glow = f'<path d="{d}" stroke="#fbbf24" stroke-width="{band * 1.25:.1f}" stroke-linecap="round" fill="none" opacity="0.55" filter="url(#{uid}glow)"/>'
        segs.append(f'<path d="{d}" stroke="{col}" stroke-width="{band:.1f}" stroke-linecap="round" fill="none"/>')
    core = R * 0.66
    t = R * 0.34  # play triangle, nudged right so it looks centred
    px = cx + t * 0.12
    tri = f'M{px - t * 0.5:.1f} {cy - t * 0.62:.1f} L{px + t * 0.62:.1f} {cy:.1f} L{px - t * 0.5:.1f} {cy + t * 0.62:.1f} Z'
    body = (f'<circle cx="{cx}" cy="{cy}" r="{core:.1f}" fill="url(#{uid}core)"/>'
            f'<circle cx="{cx}" cy="{cy}" r="{core:.1f}" fill="none" stroke="#5fb4ff" stroke-opacity="0.35" stroke-width="{R * 0.018:.1f}"/>'
            + glow + ''.join(segs) +
            f'<path d="{tri}" fill="#ffffff" stroke="#ffffff" stroke-width="{R * 0.07:.1f}" stroke-linejoin="round"/>')
    return defs, body


def launcher_icon():
    defs = radial('bg', '#12305a', '#050a14', cy='36%')
    d2, mark = igloo_mark(512, 395, 300)
    bg = f'<rect width="{S}" height="{S}" fill="url(#bg)"/>'
    stars = ''.join(f'<circle cx="{(k * 137) % S}" cy="{(k * 71) % 640}" r="{1.5 + k % 3}" fill="#bfe3ff" opacity="{0.15 + (k % 4) * 0.08}"/>' for k in range(40))
    body = stars + '<ellipse cx="512" cy="430" rx="330" ry="320" fill="#000" opacity="0.45" filter="url(#soft)"/>' + mark
    return tile(defs + d2, bg, body, 'IGLOO GAMES', 'EVERY GAME · ONE LAUNCHER', title_fill='#ffffff', glow='#3b82f6', tag_fill='#8fc4ff', title_size=140)
ICONS['launcher'] = launcher_icon


def igloo_logo(light_text=True):
    """Horizontal lockup: the mark with IGLOO GAMES beside it, on a transparent background."""
    W, H = 1400, 400
    d, mark = igloo_mark(200, 200, 170, 'L')
    fg, sub = ('#ffffff', '#7fc4ff') if light_text else ('#0b1a2e', '#2a6fc0')
    word = BLACK.path('IGLOO', 200, 420, 232, anchor='start', ls=4)
    # GAMES spaced out to exactly the width of IGLOO
    iw = BLACK.width('IGLOO', 200, 4)
    gls = (iw - SEMI.width('GAMES', 112)) / 4
    games = SEMI.path('GAMES', 112, 424, 352, anchor='start', ls=gls)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="1000" height="{1000 * H // W}">'
            f'<defs>{d}</defs>{mark}<path d="{word}" fill="{fg}"/><path d="{games}" fill="{sub}"/></svg>')


def igloo_mark_svg():
    """The mark on its own (square, transparent): favicons and small spaces."""
    d, mark = igloo_mark(256, 256, 236, 'F')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512"><defs>{d}</defs>{mark}</svg>'


LOGOS = {'igloo-games-logo': lambda: igloo_logo(True), 'igloo-games-logo-dark': lambda: igloo_logo(False), 'igloo-games-mark': igloo_mark_svg}

if __name__ == '__main__':
    for name, fn in ICONS.items():
        svg = fn()
        with open(f'{OUT}/{name}.svg', 'w') as fh:
            fh.write(svg)
        print('wrote', name)
    for name, fn in LOGOS.items():
        with open(f'{OUT}/{name}.svg', 'w') as fh:
            fh.write(fn())
        print('wrote', name)
