# The owner's voice lines for Four Corners, synthesised offline with Piper (en_GB southern English female).
# Run from the game folder: python3 voices/make.py   (voices in ~/piper-voices, or set PIPER_VOICES)
import json, subprocess, base64, os, re
V = os.environ.get('PIPER_VOICES', os.path.expanduser('~/piper-voices'))
if not os.path.isdir(V) and os.path.isdir('voices/models'): V = 'voices/models'
M = V + '/voice-en-gb-southern_english_female-low/en-gb-southern_english_female-low.onnx'
# the voicemail is the same text the phone shows, so read it from the game
VM = re.search(r'const VOICEMAIL = "((?:[^"\\]|\\.)*)"', open('src/apps.js').read()).group(1).replace("\\'", "'")
WHO = 'The owner'
L = [
 ('voicemail', VM),
 ('st_questions', "Oh, you've been through my questions. Good. I want to know which ones the data can actually answer."),
 ('st_clean', "Sorted the data pack out? Sorry about the state of that box. I just kept chucking things in."),
 ('st_model', "All four tills talking to each other. I've wanted that for years."),
 ('st_measures', "Measures done. As long as I can read them, I'll trust them."),
 ('st_charts', "You've fixed the dashboard on the telly? I might actually look at it now."),
 ('st_compare', "So that's my four corners side by side. I'm a bit nervous to read that one."),
 ('three', "Three stations done already? Brilliant. Keep going, you're halfway there."),
 ('all', "That's all six. Now sign it off on my laptop on the counter, and tell me what to do next."),
 ('t10', "Just checking in. I'm opening up in ten minutes. How are you getting on?"),
 ('t5', "Five minutes, love. I need something I can read when I walk in."),
 ('t1', "One minute! Whatever you've got, sign it off on my laptop."),
 ('win', "I've got it, and I can actually read it. I know what I'm doing on Monday now. Thank you. Coffee's on me."),
 ('lose', "It's eight o'clock and I'm opening up. Don't worry. Show me what you've got and we'll go through the rest together."),
]
out = {}
os.makedirs('voices', exist_ok=True)
for id, text in L:
    w, m = f'voices/{id}.wav', f'voices/{id}.mp3'
    if not os.path.exists(m):
        subprocess.run(['python3', '-m', 'piper', '-m', M, '-f', w, '--length-scale', '1.05', '--sentence-silence', '0.3'], input=text.encode(), check=True, capture_output=True)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-af', 'loudnorm=I=-16:TP=-1.5,aresample=24000', '-ac', '1', '-b:a', '40k', m], check=True)
    out[id] = {'who': WHO, 'text': text, 'src': 'data:audio/mpeg;base64,' + base64.b64encode(open(m, 'rb').read()).decode()}
open('src/voices.js', 'w').write('// The owner\'s voice lines, synthesised offline with Piper (en_GB southern English female). Made by voices/make.py.\nexport const VOICES = ' + json.dumps(out) + ';\n')
print('ok', len(out), 'lines', sum(len(v['src']) for v in out.values()) // 1024, 'KB')
