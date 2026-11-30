import json, subprocess, base64, os
M=os.environ.get('PIPER_VOICES', os.path.expanduser('~/piper-voices')) + '/voice-en-gb-alan-low/en-gb-alan-low.onnx'
L=[
 ('king_threat','The Hollow King',"Thieves. Give me back my heart, and I will make it quick."),
 ('king_bloodied','The Hollow King',"You will rot here with me. All of you."),
 ('king_death','The Hollow King',"My heart. My... heart..."),
]
out={}
for id,who,text in L:
    w=f'voices/{id}.wav'; m=f'voices/{id}.mp3'
    if not os.path.exists(m):
        subprocess.run(['python3','-m','piper','-m',M,'-f',w,'--length-scale','1.35','--sentence-silence','0.5'],input=text.encode(),check=True,capture_output=True)
        # deeper and slower: drop the pitch, add a stone-room echo
        subprocess.run(['ffmpeg','-y','-loglevel','error','-i',w,'-af','asetrate=16000*0.82,aresample=24000,aecho=0.8:0.7:90|210:0.35|0.2,loudnorm=I=-16:TP=-1.5','-ac','1','-b:a','48k',m],check=True)
    out[id]={'who':who,'text':text,'src':'data:audio/mpeg;base64,'+base64.b64encode(open(m,'rb').read()).decode()}
open('src/voices.js','w').write('// Voice lines, synthesised offline with Piper (en_GB alan), pitched down.\nexport const VOICES = '+json.dumps(out)+';\n')
print('ok')
