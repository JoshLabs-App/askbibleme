# Win 端：指定视频前 240s + 末 120s 用 turbo 重听（temperature=0）
import json,os,sys,subprocess,time
import numpy as np, whisper
d=sys.argv[1]; ids=[l.strip() for l in open(os.path.join(d,'redo.txt')) if l.strip()]
out=os.path.join(d,'edges_turbo'); os.makedirs(out,exist_ok=True)
m=whisper.load_model('turbo')
def load(f,ss,t):
    b=subprocess.run(['ffmpeg','-nostdin','-v','error','-ss',str(ss),'-t',str(t),'-i',f,'-f','s16le','-ac','1','-ar','16000','-'],capture_output=True).stdout
    return np.frombuffer(b,np.int16).astype(np.float32)/32768
for vid in ids:
    o=os.path.join(out,vid+'.json')
    if os.path.exists(o): continue
    f=os.path.join(d,'raw',vid+'.webm'); t0=time.time()
    D=float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f],capture_output=True,text=True).stdout)
    res=dict(dur=D,parts={})
    for name,ss,ln in (('head',0,240),('tail',D-120,120)):
        r=m.transcribe(load(f,ss,ln),language='zh',fp16=True,condition_on_previous_text=False,temperature=0)
        res['parts'][name]=dict(ss=ss,segs=[[round(s['start']+ss,2),round(s['end']+ss,2),s['text']] for s in r['segments']])
    json.dump(res,open(o,'w',encoding='utf-8'),ensure_ascii=False); print(vid,round(time.time()-t0),flush=True)
print('TURBODONE',flush=True)
