import json, subprocess, base64, os
V=os.environ.get('PIPER_VOICES', os.path.expanduser('~/piper-voices')) + '/'
F=V+'voice-en-gb-southern_english_female-low/en-gb-southern_english_female-low.onnx'
M=V+'voice-en-gb-alan-low/en-gb-alan-low.onnx'
L=[
 ('n_intro','Network Control',F,1.0,"Hello, packet. This is Network Control. Sam is in the library and has just asked for the university timetable. That request is you. Get to the web server and back as fast as you can. Every wrong turn adds delay."),
 ('sam_1','Sam',M,1.0,"Right. Timetable. Where are my lectures tomorrow?"),
 ('n_laptop','Network Control',F,1.0,"You're inside Sam's laptop. Before you can leave, every header on the front screen needs a value. The screens around you have the answers."),
 ('n_switch','Network Control',F,1.0,"This is the library switch. A switch only cares about MAC addresses. Find your destination in its table, then pick the right port."),
 ('n_router','Network Control',F,1.0,"Welcome to the campus router. Routers work with IP addresses. Check the routing table. The most specific match wins."),
 ('n_edge','Network Control',F,1.0,"The edge router. First the access list: it's checked from the top, and the first match wins. Then NAT gives you a public address."),
 ('n_internet','Network Control',F,1.0,"You're out on the internet. Every router you pass takes one off your time to live."),
 ('n_server','Network Control',F,1.0,"You've reached the web server. Which door leads to the web service?"),
 ('n_reply','Network Control',F,1.0,"Request delivered. The timetable has raced back to Sam. Have a look at what changed along the way."),
 ('n_drop','Network Control',F,1.0,"Packet dropped. Try again."),
 ('sam_2','Sam',M,1.0,"There it is. Networking lab at nine. Thanks!"),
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
