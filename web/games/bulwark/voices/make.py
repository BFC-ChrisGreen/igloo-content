import json, subprocess, base64, os
V=os.environ.get('PIPER_VOICES', os.path.expanduser('~/piper-voices')) + '/'
M=V+'voice-en-gb-alan-low/en-gb-alan-low.onnx'
L=[
 ('c_intro',1.0,"Crew, this is Command. You are manning the heavy gun Bulwark. You can't see the battlefield, so you'll fight it from your instruments. Orders come in on the teleprinter. Work together, and work your way round the room."),
 ('c_m1',1.0,"First order. An enemy fuel depot, at a grid reference. Plot it, measure it, and put a shell on it."),
 ('c_m2',1.0,"Second order. A hidden enemy battery has found us. Our spotters have seen its flashes. Triangulate it, and silence it, before it finds its range."),
 ('c_m3',1.0,"Final order. An armoured train crosses the level crossing at fourteen thirty six exactly. Time your shot."),
 ('c_hit',1.0,"Direct hit. Target destroyed. Good shooting."),
 ('c_miss',1.0,"Splash reported. Check the teleprinter, and correct."),
 ('c_incoming',0.95,"Incoming! They're ranging on us."),
 ('c_train',1.0,"The train is through. Next crossing. Last chance."),
 ('c_fail',1.0,"Bulwark is hit. We have to pull back."),
 ('c_win',1.0,"All targets destroyed. Outstanding gunnery, crew."),
]
out={}
for id,ls,text in L:
    w=f'voices/{id}.wav'; m=f'voices/{id}.mp3'
    if not os.path.exists(m):
        subprocess.run(['python3','-m','piper','-m',M,'-f',w,'--length-scale',str(ls),'--sentence-silence','0.3'],input=text.encode(),check=True,capture_output=True)
        subprocess.run(['ffmpeg','-y','-loglevel','error','-i',w,'-af','loudnorm=I=-16:TP=-1.5,aresample=24000','-ac','1','-b:a','40k',m],check=True)
    out[id]={'who':'Command','text':text,'src':'data:audio/mpeg;base64,'+base64.b64encode(open(m,'rb').read()).decode()}
open('src/voices.js','w').write('// Voice lines, synthesised offline with Piper (en_GB alan voice).\nexport const VOICES = '+json.dumps(out)+';\n')
print('ok', sum(len(v['src']) for v in out.values())//1024,'KB')
