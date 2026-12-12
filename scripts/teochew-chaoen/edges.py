# Win 端：每个视频首 150s / 中间 150s / 尾 150s 用 turbo 听写（带分段时间），用来定经文起止、核实译本
import json,os,sys,glob,subprocess,time
import numpy as np, whisper
d=sys.argv[1]; raw=os.path.join(d,'raw'); out=os.path.join(d,'edges'); os.makedirs(out,exist_ok=True)
NMID=int(os.environ.get('NMID','12')); nmid=0
m=whisper.load_model(os.environ.get('EDGE_MODEL','small'))
def load(f,ss,t):
    b=subprocess.run(['ffmpeg','-nostdin','-v','error','-ss',str(ss),'-t',str(t),'-i',f,'-f','s16le','-ac','1','-ar','16000','-'],capture_output=True).stdout
    return np.frombuffer(b,np.int16).astype(np.float32)/32768
def dur(f):
    r=subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f],capture_output=True,text=True).stdout
    return float(r.strip())
while True:
    todo=[f for f in sorted(glob.glob(os.path.join(d,'fxtbase','raw','*.webm')))+sorted(glob.glob(os.path.join(raw,'*.webm'))) if not os.path.exists(os.path.join(os.path.dirname(os.path.dirname(f)),'edges',os.path.basename(f)[:-5]+'.json'))]
    for f in todo:
        D=dur(f); res=dict(dur=D,parts={})
        t0=time.time(); parts=[('head',0,150),('tail',max(0,D-90),90)]
        if nmid<NMID or 'fxtbase' in f: parts.append(('mid',max(0,D/2-75),150)); nmid+=1
        for name,ss,ln in parts:
            y=load(f,ss,ln)
            r=m.transcribe(y,language='zh',fp16=True,condition_on_previous_text=False,temperature=0)
            res['parts'][name]=dict(ss=ss,segs=[[round(s['start']+ss,2),round(s['end']+ss,2),s['text']] for s in r['segments']])
        json.dump(res,open(os.path.join(os.path.dirname(os.path.dirname(f)),'edges',os.path.basename(f)[:-5]+'.json'),'w',encoding='utf-8'),ensure_ascii=False)
        print(os.path.basename(f),round(time.time()-t0),flush=True)
    if os.path.exists(os.path.join(d,'ALLSENT')) and not todo: break
    if not todo: time.sleep(60)
print('EDGESDONE',flush=True)
