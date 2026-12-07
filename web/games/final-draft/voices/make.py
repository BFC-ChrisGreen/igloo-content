# The voices for Final Draft, synthesised offline with Piper (en_GB). Run from the game folder:
#   python3 voices/make.py        (voices in ~/piper-voices, or set PIPER_VOICES)
# The voicemail and the poster-event questions are read from the game's own text (src/apps.js and
# src/data.js, through node), so the subtitles and the voices always match.
import json, subprocess, base64, os, re
V = os.environ.get('PIPER_VOICES', os.path.expanduser('~/piper-voices'))
if not os.path.isdir(V) and os.path.isdir('voices/models'): V = 'voices/models'
FEMALE = V + '/voice-en-gb-southern_english_female-low/en-gb-southern_english_female-low.onnx'
MALE = V + '/voice-en-gb-alan-low/en-gb-alan-low.onnx'
# speaker: (model, pitch factor, length scale). Two Piper voices, pitched to make three people.
SPEAKERS = {
    'Ellie': (FEMALE, 1.09, 1.02),
    'Dr Kerr': (FEMALE, 0.95, 1.06),
    'Professor Reeve': (MALE, 0.93, 1.05),
}
apps = open('src/apps.js').read()
VM = re.search(r'const VOICEMAIL = "((?:[^"\\]|\\.)*)"', apps).group(1).replace("\\'", "'")
VIVA = json.loads(subprocess.run(['node', '--input-type=module', '-e', "const D = await import('./src/data.js'); console.log(JSON.stringify(D.VIVA.map(v => [v.voice, v.who, v.say])))"],
                                 capture_output=True, text=True, check=True).stdout)
assert len(VIVA) == 6
L = [
    ('voicemail', 'Ellie', VM),
    ('st_ethics', 'Ellie', "Oh, that's so much better. Nobody's tricked, nobody's named, and they can stop whenever they want."),
    ('st_plan', 'Ellie', "My aim, real objectives, and every deadline. Tonight's the formative. I can see it now."),
    ('st_lit', 'Ellie', "So the vendor's ninety percent was too good to be true. That paragraph is properly critical now."),
    ('st_method', 'Ellie', "One page of problem domain, and the right test for each kind of data. Dr Kerr will be pleased."),
    ('st_pilot', 'Ellie', "That's what the pilot was for. Every problem fixed before the real study."),
    ('st_write', 'Ellie', "Every paragraph in the right chapter. And I've cut the one that said brilliant."),
    ('all', 'Ellie', "That's all six parts. Check the A I declaration on my laptop, then submit it."),
    ('t15', 'Ellie', "Fifteen minutes until the deadline. How's it looking?"),
    ('t5', 'Ellie', "Five minutes! Canvas closes at ten."),
    ('case', 'Dr Kerr', "Well done, Ellie. It's April now, and the final version is in. This is the poster event, and the external examiner is coming over. Stay calm, and be honest."),
    *[(i, who, say) for i, who, say in VIVA],
    ('win', 'Dr Kerr', "Excellent. Honest about the limits, clear about the evidence, and a working demo. That's exactly what the examiner wants to see."),
    ('lose', 'Ellie', "It's ten o'clock. Canvas has closed, and the draft didn't go in."),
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
    out[id] = {'who': who, 'text': text.replace('A I', 'AI'), 'src': 'data:audio/mpeg;base64,' + base64.b64encode(open(m, 'rb').read()).decode()}
open('src/voices.js', 'w').write("// The voices for Final Draft, synthesised offline with Piper (en_GB). Made by voices/make.py.\nexport const VOICES = " + json.dumps(out) + ';\n')
print('ok', len(out), 'lines', sum(len(v['src']) for v in out.values()) // 1024, 'KB')
