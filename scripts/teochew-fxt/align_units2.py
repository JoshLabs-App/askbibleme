# Win 端：沿用仓库 scripts/whisper-verse-align.py 的 stable-ts 强制对齐 + 字符映射，逐单元出逐节时间
import json,os,sys,glob,time,importlib.util
here=os.path.dirname(os.path.abspath(__file__))
spec=importlib.util.spec_from_file_location('wva',os.path.join(here,'whisper-verse-align.py')); wva=importlib.util.module_from_spec(spec); spec.loader.exec_module(wva)
model_name=sys.argv[1]; udir=sys.argv[2]; odir=sys.argv[3]; only=sys.argv[4:]
os.makedirs(odir,exist_ok=True)
model=wva._load_model_once(model_name)
files=sorted(glob.glob(os.path.join(udir,'*.flac')))
if only: files=[f for f in files if any(os.path.basename(f).startswith(o) for o in only)]
for f in files:
    name=os.path.basename(f)[:-5]; out=os.path.join(odir,name+'.json')
    if os.path.exists(out): continue
    if not os.path.exists(os.path.join(udir,name+'.txt.json')): continue
    items=json.load(open(os.path.join(udir,name+'.txt.json'),encoding='utf-8'))
    full=''.join(i['text'] for i in items); t0=time.time()
    try:
        r=model.align(f,full,language='zh',token_step=200,fast_mode=(os.environ.get('FAST','1')=='1'),verbose=None)
        words=wva._flatten_aligned_words(r) if r is not None else []
        probs=[float(getattr(w,'probability',0) or 0) for s in (r.segments if r else []) for w in (s.words or [])]
    except Exception as e:
        print(name,'ERR',e,flush=True); continue
    recon=''.join(w['word'] for w in words); m=wva._build_ref_to_recon_map(full,recon)
    res=[];pos=0;pi=0
    for it in items:
        a,b=pos,pos+len(it['text'])
        s=wva._time_at_recon_char(words,recon,m[a],0); e=wva._time_at_recon_char(words,recon,m[b],0)
        res.append(dict(k=it['k'],start=round(s,2),end=round(max(s,e),2)))
        pos=b
    # 本节平均词概率（stable-ts 对齐置信度）
    ci=0;wspan=[]
    for w,p in zip(words,probs+[0]*len(words)):
        wspan.append((ci,ci+len(w['word']),p)); ci+=len(w['word'])
    for it,rr in zip(items,res): pass
    json.dump(dict(unit=name,model=model_name,recon_len=len(recon),ref_len=len(full),words=[[w['word'],round(w['start'],2),round(w['end'],2),round(p,3)] for w,p in zip(words,probs)],verses=res),open(out,'w',encoding='utf-8'),ensure_ascii=False)
    print(name,len(items),f'{time.time()-t0:.1f}s',flush=True)
