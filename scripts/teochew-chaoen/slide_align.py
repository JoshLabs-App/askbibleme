# Win 端：滑窗对齐。每窗 WIN 秒音频 + 估计文字×1.4，对齐后取「结束时间离窗尾 >15s」的最后一节为本窗终点，下一窗从该节结束处接着
import json,os,sys,subprocess,importlib.util,time
import numpy as np
here=os.path.dirname(os.path.abspath(__file__))
spec=importlib.util.spec_from_file_location('wva',os.path.join(here,'whisper-verse-align.py')); wva=importlib.util.module_from_spec(spec); spec.loader.exec_module(wva)
d=sys.argv[1]; vid=sys.argv[2]; WIN=float(sys.argv[3]) if len(sys.argv)>3 else 300
model=wva._load_model_once('small')
u=json.load(open(os.path.join(d,'units',vid+'.txt.json'),encoding='utf-8')); items=u['items']
w=os.path.join(d,'wav16',vid+'.wav'); import soundfile as sf
dur=sf.info(w).duration
def han(t): return sum(1 for c in t if '一'<=c<='鿿')
pos=0; t0=0.0; allv=[]; allw=[]; wins=[]
while pos<len(items) and t0<dur-3:
    t1=min(dur,t0+WIN); budget=(t1-t0)*2.95*1.4; j=pos; acc=0
    while j<len(items) and acc<budget: acc+=han(items[j]['text']); j+=1
    sub=items[pos:j]; full=''.join(i['text'] for i in sub)
    cut=os.path.join(d,'wav16',f'{vid}.slide.wav')
    subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-ss',str(t0),'-to',str(t1),'-i',w,cut],check=True)
    r=model.align(cut,full,language='zh',token_step=200,fast_mode=True,verbose=None)
    words=wva._flatten_aligned_words(r) if r is not None else []
    probs=[float(getattr(x,'probability',0) or 0) for s in (r.segments if r else []) for x in (s.words or [])]
    recon=''.join(x['word'] for x in words); m=wva._build_ref_to_recon_map(full,recon)
    res=[];p=0
    for it in sub:
        a,b=p,p+len(it['text']); s=wva._time_at_recon_char(words,recon,m[a],0); e=wva._time_at_recon_char(words,recon,m[b],0)
        res.append(dict(k=it['k'],start=round(s+t0,2),end=round(max(s,e)+t0,2))); p=b
    last=t1>=dur-1
    # 本窗采用到哪节：结束点离窗尾 15s 以上且时长正常的最后一节
    keep=len(res) if last else 0
    if not last:
        for i,v in enumerate(res):
            if v['end']<=t1-15 and v['end']-v['start']>=0.4: keep=i+1
    if keep==0: keep=1
    allv+=res[:keep]; endt=res[keep-1]['end']
    allw+=[[x['word'],round(x['start']+t0,2),round(x['end']+t0,2),round(q,3)] for x,q in zip(words,probs) if x['start']+t0<endt]
    wp=np.mean([q for x,q in zip(words,probs) if x['start']+t0<endt]) if words else 0
    wins.append(dict(t0=t0,t1=t1,first=sub[0]['k'],last=res[keep-1]['k'],n=keep,p=round(float(wp),3)))
    print(vid,wins[-1],flush=True)
    pos+=keep; t0=endt
json.dump(dict(unit=vid,vid=vid,offset=0,model='small-slide',words=allw,verses=allv,windows=wins),open(os.path.join(d,'aligned_slide',vid+'.json'),'w',encoding='utf-8'),ensure_ascii=False)
print('SLIDEDONE',vid,flush=True)
