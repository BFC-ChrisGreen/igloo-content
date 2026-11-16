import json, subprocess, base64, os
V=os.environ.get('PIPER_VOICES', os.path.expanduser('~/piper-voices')) + '/'
F=V+'voice-en-gb-southern_english_female-low/en-gb-southern_english_female-low.onnx'
M=V+'voice-en-gb-alan-low/en-gb-alan-low.onnx'
L=[
 ('h_start','Handler',F,1.0,"Okay crew, we're in. The Kessler Sapphire is in the vault, at the far end of the museum. Thief, you move. Hacker, you watch the cameras and open the doors. Keep talking to each other."),
 ('h_door','Handler',F,1.0,"Door open."),
 ('h_denied','Handler',F,1.0,"Wrong code. That's raised their alert."),
 ('h_loop','Handler',F,1.0,"Camera looped."),
 ('h_lasers','Handler',F,0.95,"Lasers down. Eight seconds. Go!"),
 ('h_sensor','Handler',F,1.0,"Case sensor off. It's safe to lift."),
 ('h_alarm','Handler',F,0.9,"That's the alarm! The doors have sealed. Hacker, open them again. Thief, run!"),
 ('h_caught','Handler',F,1.0,"They spotted you. Back to the last safe spot. That cost us thirty seconds."),
 ('h_win','Handler',F,1.0,"Clean getaway. Beautiful work, crew."),
 ('h_escape','Handler',F,1.0,"You've got the sapphire. Now get back to the lobby, nice and quiet."),
 ('h_fail','Handler',F,1.0,"They've got you. It's over."),
 ('h_dawn','Handler',F,1.0,"The dawn shift is here. We're out of time."),
 ('h_2min','Handler',F,1.0,"Two minutes until the dawn shift."),
 ('h_laser','Handler',F,1.0,"You walked into the lasers!"),
 ('g_huh','Guard',M,1.0,"Huh? Who's there?"),
 ('g_hey','Guard',M,0.9,"Hey! You! Stop right there!"),
 ('g_wind','Guard',M,1.05,"Must have been the wind."),
 ('g_phone','Guard',M,1.0,"Who keeps ringing this phone at this hour?"),
 ('g_alarm','Guard',M,0.9,"Intruder in the vault! Seal the exits!"),
 ('g_got','Guard',M,0.9,"Got you!"),
]
out={}
for id,who,model,ls,text in L:
    w=f'voices/{id}.wav'; m=f'voices/{id}.mp3'
    if not os.path.exists(m):
        subprocess.run(['python3','-m','piper','-m',model,'-f',w,'--length-scale',str(ls),'--sentence-silence','0.3'],input=text.encode(),check=True,capture_output=True)
        subprocess.run(['ffmpeg','-y','-loglevel','error','-i',w,'-af','loudnorm=I=-16:TP=-1.5,aresample=24000','-ac','1','-b:a','40k',m],check=True)
    out[id]={'who':who,'text':text,'src':'data:audio/mpeg;base64,'+base64.b64encode(open(m,'rb').read()).decode()}
open('src/voices.js','w').write('// Voice lines, synthesised offline with Piper (en_GB voices; southern_english_female is CC BY-SA 4.0).\nexport const VOICES = '+json.dumps(out)+';\n')
print('ok', sum(len(v['src']) for v in out.values())//1024,'KB')
