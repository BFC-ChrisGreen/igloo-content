# The voices for Rainy Day, synthesised offline with Piper (en_GB). Run from the game folder:
#   python3 voices/make.py        (voices in ~/piper-voices, or set PIPER_VOICES)
# The voicemail and the storm-night messages are read from the game's own text (src/apps.js and
# src/data.js), so the subtitles and the voices always match.
import json, subprocess, base64, os, re
V = os.environ.get('PIPER_VOICES', os.path.expanduser('~/piper-voices'))
if not os.path.isdir(V) and os.path.isdir('voices/models'): V = 'voices/models'
FEMALE = V + '/voice-en-gb-southern_english_female-low/en-gb-southern_english_female-low.onnx'
MALE = V + '/voice-en-gb-alan-low/en-gb-alan-low.onnx'
# speaker: (model, pitch factor, length scale). Two Piper voices, pitched to make four people.
SPEAKERS = {
    'The owner': (FEMALE, 1.0, 1.05),
    'Priya': (FEMALE, 1.09, 1.0),
    'Dan': (MALE, 1.0, 1.0),
    'Coastline IT': (MALE, 0.9, 1.08),
}
apps = open('src/apps.js').read()
data = open('src/data.js').read()
VM = re.search(r'const VOICEMAIL = "((?:[^"\\]|\\.)*)"', apps).group(1).replace("\\'", "'")
INJ = re.findall(r"\{ id: '(i\d)', at: '[^']*', who: '([^']*)', role: '[^']*', voice: '[^']*', say: \"((?:[^\"\\\\]|\\\\.)*)\"", data)
assert len(INJ) == 7, INJ
L = [
    ('voicemail', 'The owner', VM),
    ('st_bia', 'The owner', "So that's what we can't do without. I'd never thought of food safety records as critical, but you're right."),
    ('st_targets', 'The owner', "Recovery times and recovery points for every system. Now I know what we're aiming for."),
    ('st_backups', 'The owner', "Three copies, one off site, one out of reach. I'll take that USB drive home every Friday if I have to."),
    ('st_site', 'The owner', "Poulton as the standby. Of course. It's the only one that isn't on the sea front."),
    ('st_people', 'The owner', "Everyone knows their job, and we've got the numbers on paper. Good."),
    ('all', 'The owner', "That's all five. Choose how we'll test it, and sign it off in the binder on my laptop."),
    ('t10', 'The owner', "Ten minutes until high tide. How's the plan coming along?"),
    ('t5', 'The owner', "Five minutes. The wind's really picking up out there."),
    ('storm', 'The owner', "It's twenty to midnight, and it's here. The sea's coming over the wall. Get some rest. If anything goes wrong tonight, we're using your plan."),
    *[(i, who, text.replace('\\"', '"')) for i, who, text in INJ],
    ('win', 'The owner', "We're trading. Three cafés open, Fleetwood's work running from Poulton, and we never paid a penny to those criminals. That plan saved the business."),
    ('lose', 'The owner', "We ran out of time. Let's go through what happened, and make the plan stronger for next time."),
]
out = {}
os.makedirs('voices', exist_ok=True)
for id, who, text in L:
    model, pitch, length = SPEAKERS[who]
    w, m = f'voices/{id}.wav', f'voices/{id}.mp3'
    if not os.path.exists(m):
        subprocess.run(['python3', '-m', 'piper', '-m', model, '-f', w, '--length-scale', str(length), '--sentence-silence', '0.3'], input=text.encode(), check=True, capture_output=True)
        af = 'loudnorm=I=-16:TP=-1.5,aresample=24000'
        if pitch != 1.0:
            af = f'asetrate=16000*{pitch},atempo={1 / pitch:.4f},' + af
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-af', af, '-ac', '1', '-b:a', '40k', m], check=True)
    out[id] = {'who': who, 'text': text, 'src': 'data:audio/mpeg;base64,' + base64.b64encode(open(m, 'rb').read()).decode()}
open('src/voices.js', 'w').write("// The voices for Rainy Day, synthesised offline with Piper (en_GB). Made by voices/make.py.\nexport const VOICES = " + json.dumps(out) + ';\n')
print('ok', len(out), 'lines', sum(len(v['src']) for v in out.values()) // 1024, 'KB')
