# The voices for Flagged, synthesised offline with Piper (en_GB). Run from the game folder:
#   python3 voices/make.py        (voices in ~/piper-voices, or set PIPER_VOICES)
# The voicemail and the case lines are read from the game's own text (src/apps.js and src/data.js),
# so the subtitles and the voices always match.
import json, subprocess, base64, os, re
V = os.environ.get('PIPER_VOICES', os.path.expanduser('~/piper-voices'))
if not os.path.isdir(V) and os.path.isdir('voices/models'): V = 'voices/models'
FEMALE = V + '/voice-en-gb-southern_english_female-low/en-gb-southern_english_female-low.onnx'
MALE = V + '/voice-en-gb-alan-low/en-gb-alan-low.onnx'
# speaker: (model, pitch factor, length scale). Two Piper voices, pitched to make three people.
SPEAKERS = {
    'Jo': (FEMALE, 1.0, 1.05),
    'Mark': (MALE, 0.94, 1.0),
    'Daria': (FEMALE, 1.1, 1.08),
}
apps = open('src/apps.js').read()
data = open('src/data.js').read()
VM = re.search(r'const VOICEMAIL = "((?:[^"\\]|\\.)*)"', apps).group(1).replace("\\'", "'")
CASE = re.findall(r"\{ id: '(c\d)', at: '[^']*', who: '([^']*)', role: '[^']*', voice: '[^']*', exhibit: '[^']*',\s*say: \"((?:[^\"\\\\]|\\\\.)*)\"", data)
assert len(CASE) == 7, CASE
L = [
    ('voicemail', 'Jo', VM),
    ('st_risk', 'Jo', "Seven uses, seven risks, and something we can actually do about each one. That's a risk map the committee can use."),
    ('st_policy', 'Jo', "So we know where every clause comes from, and where practice hasn't caught up. That's honest."),
    ('st_assess', 'Jo', "A brief that says what AI is allowed, and asks for evidence of the process. Much better."),
    ('st_cards', 'Jo', "Every decision has a reason. That's the professional judgement the committee wants to see."),
    ('st_swot', 'Jo', "A clear SWOT. The briefs really are our biggest weakness, aren't they."),
    ('all', 'Jo', "That's all five. Sign off the notes on my laptop, and I'll leave you the case file."),
    ('t15', 'Jo', "Fifteen minutes until the committee. How are the notes coming along?"),
    ('t5', 'Jo', "Five minutes. The committee is gathering."),
    ('case', 'Jo', "It's Friday morning. The committee meets at twelve, and Daria's case file is on my desk. Let's get this right."),
    *[(i, who, text.replace('\\"', '"')) for i, who, text in CASE],
    ('win', 'Jo', "That's the case settled fairly, and a plan the committee can act on. Daria rewrites one section, and every brief gets fixed. Thank you, everyone."),
    ('lose', 'Jo', "We ran out of time, and the committee only saw a score. Let's go through what happened."),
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
open('src/voices.js', 'w').write("// The voices for Flagged, synthesised offline with Piper (en_GB). Made by voices/make.py.\nexport const VOICES = " + json.dumps(out) + ';\n')
print('ok', len(out), 'lines', sum(len(v['src']) for v in out.values()) // 1024, 'KB')
