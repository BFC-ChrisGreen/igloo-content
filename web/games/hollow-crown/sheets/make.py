# Builds the four pregenerated character sheets for The Hollow Crown as print-ready HTML
# (docs/games/hollow-crown/). Print to PDF from Chrome or Edge: A4, margins none, background graphics on.
import html, base64, os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
OUT = '../../../../docs/games/hollow-crown/hollow-crown-character-sheets.html'
from heroes import *
E = html.escape
LOGO = ''
def page1(h):
    s = h['scores']; m = {a: mod(s[a]) for a in AB}
    init = m['DEX'] + h.get('init_bonus', 0)
    pp = 10 + m['WIS'] + (PB * (2 if 'Perception' in h['expertise'] else 1) if 'Perception' in h['skills'] else 0)
    abil = ''.join(f'<div class="ab"><div class="an">{AB_NAME[a]}</div><div class="am">{sgn(m[a])}</div><div class="as">{s[a]}</div></div>' for a in AB)
    saves = ''.join(f'<li><span class="dot{" on" if a in h["saves"] else ""}"></span><b>{sgn(m[a] + (PB if a in h["saves"] else 0))}</b> {AB_NAME[a]}</li>' for a in AB)
    def skb(k):
        p = PB * (2 if k in h['expertise'] else 1 if k in h['skills'] else 0)
        mark = 'exp' if k in h['expertise'] else 'on' if k in h['skills'] else ''
        return f'<li><span class="dot {mark}"></span><b>{sgn(m[SK[k]] + p)}</b> {k} <i>({SK[k][:3].title()})</i></li>'
    skills = ''.join(skb(k) for k in SK)
    atk = ''.join(f'<tr><td><b>{E(n)}</b></td><td class="c">{E(b)}</td><td>{E(d)}</td><td class="n">{E(note)}</td></tr>' for n, b, d, note in h['attacks'])
    return f'''<section class="pg">
<header style="--c:{h['colour']}"><div class="nm"><div class="big">{E(h['name'])}</div><div class="lab">Character name</div></div>
<div class="hd"><div><b>{h['cls']} 3</b><span>Class &amp; level</span></div><div><b>{E(h['sub'])}</b><span>Subclass</span></div><div><b>{E(h['species'])}</b><span>Species</span></div><div><b>{h['bg']}</b><span>Background</span></div></div></header>
<div class="grid">
 <div class="col1">{abil}
  <div class="box small"><b>+2</b> Proficiency Bonus</div>
  <div class="box small"><span class="ins"></span> Heroic Inspiration</div>
  <div class="box"><h4>Saving Throws</h4><ul>{saves}</ul></div>
 </div>
 <div class="col2"><div class="box"><h4>Skills</h4><ul class="sk">{skills}</ul><p class="key"><span class="dot on"></span> proficient &nbsp; <span class="dot exp"></span> expertise</p></div>
  <div class="box small"><b>{pp}</b> Passive Perception</div></div>
 <div class="col3">
  <div class="stats"><div class="shield"><b>{h['ac']}</b><span>Armor Class</span><i>{E(h['ac_note'])}</i></div><div><b>{sgn(init)}</b><span>Initiative</span><i>{E(h['init_note'])}</i></div><div><b>{E(h['speed'])}</b><span>Speed</span><i>{h['size']}</i></div></div>
  <div class="hp"><div><b>{h['hp']}</b><span>HP maximum</span></div><div class="write"><span>Current HP</span></div><div class="write"><span>Temp HP</span></div></div>
  <div class="hp"><div><b>{h['hd']}</b><span>Hit Dice</span></div><div class="ds"><span>Death saves</span><div>Successes ○ ○ ○</div><div>Failures ○ ○ ○</div></div></div>
  <div class="box"><h4>Weapons &amp; Damage Cantrips</h4><table class="atk"><tr><th>Name</th><th>Atk / DC</th><th>Damage</th><th>Notes</th></tr>{atk}</table></div>
  <div class="box"><h4>Equipment</h4><p>{E(h['gear'])}</p></div>
  <div class="box"><h4>Proficiencies &amp; Languages</h4><p>{E(h['profs'])}</p><p><b>Languages:</b> {E(h['langs'])}</p><p class="warn">{E(h['notes'])}</p></div>
 </div>
</div>
<footer>The Hollow Crown · level 3 pregenerated hero · Includes material from SRD 5.2.1 by Wizards of the Coast LLC (CC BY 4.0)</footer></section>'''
def page2(h):
    feats = ''.join(f'<div class="ft"><b>{E(n)}.</b> {E(t)}</div>' for n, t in h['feats'])
    sp = ''
    if h.get('spells'):
        S = h['spells']
        slots = ''.join(f'<div class="slot"><b>Level {i+1}</b> {" ".join(["□"] * n)}</div>' for i, n in enumerate(S['slots']))
        cards = ''
        for g, names in S['groups']:
            cards += f'<h5>{E(g)}</h5><div class="cards">'
            for n in names:
                lv, t, r, d, eff = SP[n]
                cards += f'<div class="card"><div class="ct"><b>{E(n)}</b><span>{"Cantrip" if lv == 0 else "Level " + str(lv)}</span></div><div class="cm">{E(t)} · {E(r)} · {E(d)}</div><div class="ce">{E(eff)}</div></div>'
            cards += '</div>'
        sp = f'<div class="box spells"><h4>Spellcasting · {S["ability"]} · Save DC {S["dc"]} · Attack {S["atk"]}</h4><div class="slots">{slots}<span>Tick slots as you use them.</span></div>{cards}<p class="note">{E(S["note"])}</p></div>'
    tips = ''.join(f'<li>{E(t)}</li>' for t in h['tips'])
    return f'''<section class="pg p2"><header style="--c:{h['colour']}"><div class="nm"><div class="big">{E(h['name'])}</div><div class="lab">{h['cls']} 3 · {E(h['sub'])} · {E(h['species'])} · {h['bg']}</div></div></header>
<div class="two"><div class="box feats"><h4>Class Features, Species Traits &amp; Feats</h4>{feats}</div>
<div class="side"><div class="box"><h4>Who you are</h4><p class="bio">{E(h['bio'])}</p></div><div class="box"><h4>Big moments to try</h4><ul class="tips">{tips}</ul></div><div class="box notes"><h4>Notes</h4></div></div></div>
{sp}
<footer>The Hollow Crown · level 3 pregenerated hero · Includes material from SRD 5.2.1 by Wizards of the Coast LLC (CC BY 4.0)</footer></section>'''
CSS = open('sheet.css').read()
body = ''.join(page1(h) + page2(h) for h in HEROES)
open(OUT, 'w').write(f'<!doctype html><html><head><meta charset="utf-8"><title>The Hollow Crown: character sheets</title><style>{CSS}</style></head><body>{body}</body></html>')
print('ok')
