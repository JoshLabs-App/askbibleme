# Win 端：整段视频一次 stable-ts 强制对齐（沿用 scripts/whisper-verse-align.py 的字符映射），并算 10ms 能量出停顿表
import json,os,sys,glob,time,subprocess,importlib.util
import numpy as np
here=os.path.dirname(os.path.abspath(__file__))
spec=importlib.util.spec_from_file_location('wva',os.path.join(here,'whisper-verse-align.py')); wva=importlib.util.module_from_spec(spec); spec.loader.exec_module(wva)
d=sys.argv[1]; model_name=sys.argv[2] if len(sys.argv)>2 else 'small'
U=os.path.join(d,'units'); O=os.path.join(d,'aligned'); P=os.path.join(d,'pauses'); W16=os.path.join(d,'wav16')
for x in (O,P,W16): os.makedirs(x,exist_ok=True)
model=wva._load_model_once(model_name)
def wav16(vid):
    w=os.path.join(W16,vid+'.wav')
    if not os.path.exists(w):
        subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-i',os.path.join(d,'raw',vid+'.webm'),'-ac','1','-ar','16000',w+'.tmp.wav'],check=True); os.replace(w+'.tmp.wav',w)
    return w
def pauses(w,out):
    import soundfile as sf
    x,_=sf.read(w,dtype='int16'); n=len(x)//160
    e=10*np.log10((x[:n*160].astype(np.float32).reshape(-1,160)**2).mean(1)+1)
    thr=np.percentile(e,15)+8; low=np.concatenate([[False],e<thr,[False]]).astype(np.int8)
    df=np.diff(low); s=np.where(df==1)[0]; t=np.where(df==-1)[0]; k=(t-s)>=15
    json.dump(dict(dur=len(x)/16000,ps=(s[k]/100).tolist(),pe=(t[k]/100).tolist()),open(out,'w'))
while True:
    todo=[f for f in sorted(glob.glob(os.path.join(U,'*.txt.json'))) if not os.path.exists(os.path.join(O,os.path.basename(f)[:-9]+'.json'))]
    for f in todo:
        name=os.path.basename(f)[:-9]; spec_=json.load(open(f,encoding='utf-8')); vid=spec_['vid']; items=spec_['items']
        w=wav16(vid); t0=time.time()
        pf=os.path.join(P,vid+'.json')
        if not os.path.exists(pf): pauses(w,pf)
        src=w
        if spec_.get('ss') is not None:   # 只对齐视频的一段
            src=os.path.join(W16,name+'.cut.wav')
            subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-ss',str(spec_['ss']),'-to',str(spec_['to']),'-i',w,src],check=True)
        full=''.join(i['text'] for i in items)
        try:
            r=model.align(src,full,language='zh',token_step=200,fast_mode=True,verbose=None)
            words=wva._flatten_aligned_words(r) if r is not None else []
            probs=[float(getattr(x,'probability',0) or 0) for s in (r.segments if r else []) for x in (s.words or [])]
        except Exception as e:
            print(name,'ERR',e,flush=True); continue
        recon=''.join(x['word'] for x in words); m=wva._build_ref_to_recon_map(full,recon)
        res=[];pos=0
        for it in items:
            a,b=pos,pos+len(it['text'])
            s=wva._time_at_recon_char(words,recon,m[a],0); e=wva._time_at_recon_char(words,recon,m[b],0)
            res.append(dict(k=it['k'],start=round(s,2),end=round(max(s,e),2))); pos=b
        json.dump(dict(unit=name,vid=vid,offset=spec_.get('ss') or 0,model=model_name,recon_len=len(recon),ref_len=len(full),words=[[x['word'],round(x['start'],2),round(x['end'],2),round(p,3)] for x,p in zip(words,probs)],verses=res),open(os.path.join(O,name+'.json'),'w',encoding='utf-8'),ensure_ascii=False)
        print(name,len(items),f'{time.time()-t0:.0f}s',flush=True)
    if os.path.exists(os.path.join(d,'UNITSDONE')) and not todo: break
    if not todo: time.sleep(60)
print('ALIGNDONE',flush=True)
