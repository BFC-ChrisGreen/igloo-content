import json, subprocess, base64, os
V=os.environ.get('PIPER_VOICES', os.path.expanduser('~/piper-voices')) + '/'
M=V+'voice-en-gb-alan-low/en-gb-alan-low.onnx'
F=V+'voice-en-gb-southern_english_female-low/en-gb-southern_english_female-low.onnx'
L=[
 ('cc_intro',F,'Cabin crew',"Hello? Is anyone there? I'm Sam, from the cabin crew. Both of our pilots have been taken ill and they can't fly. I need your help. We have about thirty minutes of fuel. Please, try the radio. Air traffic control will know what to do."),
 ('atc_callsign',M,'London Control',"Station calling on one two one decimal five, this is London Control. We hear you. Say your callsign, spelled the way pilots say it."),
 ('atc_mayday',M,'London Control',"Radar contact, November Golf Two One Four. Mayday acknowledged. Your autopilot has dropped out. The fault codes are on your main display. Find the matching breakers in the avionics bay. Careful: some breakers must never be reset in flight."),
 ('atc_ap',M,'London Control',"Your autopilot is engaged. Well done. Now pick somewhere to land. Check the distance, your fuel and your reserve, the runway length, and the weather. A wet runway needs more room."),
 ('atc_airport_ok',M,'London Control',"Kelvin Bay. Good choice. I've turned you towards it. Before you land, set your altimeter to the Kelvin Bay pressure. You'll find it in their weather report."),
 ('atc_runway_ok',M,'London Control',"Runway three two, cleared to land. Last job. Run the landing checklist in the galley, in the right order. Every card depends on another."),
 ('atc_squawk',M,'London Control',"November Golf Two One Four, I need to find you on radar. Squawk the emergency code on your transponder."),
 ('atc_qnh_ok',M,'London Control',"Altimeter set. Now choose your runway at Kelvin Bay. Check the wind in their weather report, and land into it."),
 ('atc_checklist_ok',M,'London Control',"Checklist complete. You are lined up perfectly. Hold on, and let the autopilot bring you in."),
 ('atc_wrong',M,'London Control',"Negative. That's not right. Have another look. That mistake has cost you some fuel."),
 ('cc_lowfuel',F,'Cabin crew',"The fuel warning has just come on. We don't have long. Please hurry!"),
 ('atc_win',M,'London Control',"November Golf Two One Four, welcome to Kelvin Bay. Outstanding work. Emergency crews are on their way to you now."),
 ('cc_win',F,'Cabin crew',"Ladies and gentlemen, we have landed. Our pilots are getting help, and everyone is safe. Thank you, all of you."),
 ('cc_lose',F,'Cabin crew',"We've run out of fuel. Brace, brace! We're gliding down into a field. It's going to be bumpy, but we'll be all right."),
]
out={}
for id,mod,who,text in L:
    w=f'voices/{id}.wav'; m=f'voices/{id}.mp3'
    if not os.path.exists(m):
        subprocess.run(['python3','-m','piper','-m',mod,'-f',w,'--length-scale','1.0','--sentence-silence','0.3'],input=text.encode(),check=True,capture_output=True)
        subprocess.run(['ffmpeg','-y','-loglevel','error','-i',w,'-af','loudnorm=I=-16:TP=-1.5,aresample=24000','-ac','1','-b:a','40k',m],check=True)
    out[id]={'who':who,'text':text,'src':'data:audio/mpeg;base64,'+base64.b64encode(open(m,'rb').read()).decode()}
open('src/voices.js','w').write('// Voice lines, synthesised offline with Piper (en_GB alan; en_GB southern_english_female, CC BY-SA 4.0).\nexport const VOICES = '+json.dumps(out)+';\n')
print('ok', sum(len(v['src']) for v in out.values())//1024,'KB')
