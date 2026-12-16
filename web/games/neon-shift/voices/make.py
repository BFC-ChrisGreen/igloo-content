# The City Control announcer for Neon Shift, synthesised offline with Piper (en_GB). The words are in
# src/lines.json (the game shows them as captions even before the voices are made). Run from the game folder:
#   python3 voices/make.py        (voices in ~/piper-voices, or set PIPER_VOICES)
import json, subprocess, base64, os
V = os.environ.get('PIPER_VOICES', os.path.expanduser('~/piper-voices'))
if not os.path.isdir(V) and os.path.isdir('voices/models'): V = 'voices/models'
FEMALE = V + '/voice-en-gb-southern_english_female-low/en-gb-southern_english_female-low.onnx'
LINES = json.load(open('src/lines.json'))
WHO, L = LINES['who'], list(LINES['lines'].items())
out = {}
for id, text in L:
    w, m = f'voices/{id}.wav', f'voices/{id}.mp3'
    if not os.path.exists(m):
        subprocess.run(['python3', '-m', 'piper', '-m', FEMALE, '-f', w, '--length-scale', '0.98', '--sentence-silence', '0.2'], input=text.encode(), check=True, capture_output=True)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-af', 'asetrate=16000*0.97,atempo=1.0309,loudnorm=I=-15:TP=-1.5,aresample=24000', '-ac', '1', '-b:a', '40k', m], check=True)
    out[id] = {'who': WHO, 'text': text, 'src': 'data:audio/mpeg;base64,' + base64.b64encode(open(m, 'rb').read()).decode()}
open('src/voices.js', 'w').write("// The City Control announcer for Neon Shift, synthesised offline with Piper (en_GB). Made by voices/make.py.\nexport const VOICES = " + json.dumps(out) + ';\n')
print('ok', len(out), 'lines', sum(len(v['src']) for v in out.values()) // 1024, 'KB')
