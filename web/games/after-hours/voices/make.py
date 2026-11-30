import json, subprocess, base64, os
M=os.environ.get('PIPER_VOICES', os.path.expanduser('~/piper-voices')) + '/voice-en-gb-alan-low/en-gb-alan-low.onnx'
L=[
 ('intro','Caretaker',"Hello? Is somebody still in there? It's Dave, the caretaker. I've locked up and I'm already on the bus home. Listen: the alarm sets itself in thirty minutes, and then every door locks for the night. The exit code is split into six key digits. Each one is behind a lock around the school, and every lock needs a maths answer. Good luck. And show your working!"),
 ('half','Caretaker',"Three locks open already? Not bad at all. Keep going. Remember, the exit wants the digits in rainbow order."),
 ('allsix','Caretaker',"That's all six locks. Now head to the exit door and put the key digits in. Red first, violet last."),
 ('low','Caretaker',"Five minutes until that alarm sets! Get a move on!"),
 ('win','Caretaker',"You're out! Brilliant. I'll lock up behind you. Now get home, you've earned it."),
 ('lose','Caretaker',"Oh, that's the alarm. Hang on, I'm coming back to switch it off and let you out. Have another go tomorrow."),
]
out={}
for id,who,text in L:
    w=f'voices/{id}.wav'; m=f'voices/{id}.mp3'
    if not os.path.exists(m):
        subprocess.run(['python3','-m','piper','-m',M,'-f',w,'--length-scale','1.0','--sentence-silence','0.3'],input=text.encode(),check=True,capture_output=True)
        subprocess.run(['ffmpeg','-y','-loglevel','error','-i',w,'-af','loudnorm=I=-16:TP=-1.5,aresample=24000','-ac','1','-b:a','40k',m],check=True)
    out[id]={'who':who,'text':text,'src':'data:audio/mpeg;base64,'+base64.b64encode(open(m,'rb').read()).decode()}
open('src/voices.js','w').write('// Voice lines, synthesised offline with Piper (en_GB alan).\nexport const VOICES = '+json.dumps(out)+';\n')
print('ok', sum(len(v['src']) for v in out.values())//1024,'KB')
