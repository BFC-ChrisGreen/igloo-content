import json, subprocess, base64, os
V=os.environ.get('PIPER_VOICES', os.path.expanduser('~/piper-voices')) + '/'
F=V+'voice-en-gb-southern_english_female-low/en-gb-southern_english_female-low.onnx'
L=[
 ('s_intro',"Welcome to the gatehouse. I'm your supervisor. Everyone who comes to that window wants to get in. Your job is to work out who should."),
 ('s_shift1',"First night. Staff need a valid badge. Guests must be on tonight's list, with photo I D. Check everything against the rulebook."),
 ('s_shift2',"Second night. Staff badges now carry a silver hologram. Contractors and couriers are coming too, so check their paperwork carefully."),
 ('s_shift3',"Third night. We are being targeted. Phone the host for every guest and every contractor. And watch the cameras."),
 ('s_breach',"That was an attacker, and you let them in!"),
 ('s_shiftend',"That's the shift over. Let's look at what really happened."),
 ('s_end',"That's your last shift done. Here is the report."),
 ('s_fired',"Three breaches in one shift. You're off the gate."),
]
out={}
for id,text in L:
    w=f'voices/{id}.wav'; m=f'voices/{id}.mp3'
    if not os.path.exists(m):
        subprocess.run(['python3','-m','piper','-m',F,'-f',w,'--length-scale','1.0','--sentence-silence','0.3'],input=text.encode(),check=True,capture_output=True)
        subprocess.run(['ffmpeg','-y','-loglevel','error','-i',w,'-af','loudnorm=I=-16:TP=-1.5,aresample=24000','-ac','1','-b:a','40k',m],check=True)
    out[id]={'who':'Supervisor','text':text.replace('I D','ID'),'src':'data:audio/mpeg;base64,'+base64.b64encode(open(m,'rb').read()).decode()}
open('src/voices.js','w').write('// Voice lines, synthesised offline with Piper (en_GB southern_english_female, CC BY-SA 4.0).\nexport const VOICES = '+json.dumps(out)+';\n')
print('ok', sum(len(v['src']) for v in out.values())//1024,'KB')
