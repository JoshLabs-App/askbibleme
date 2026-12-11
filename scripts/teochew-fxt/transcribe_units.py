import json,os,sys,importlib.util
here=os.path.dirname(os.path.abspath(__file__))
spec=importlib.util.spec_from_file_location('wva',os.path.join(here,'whisper-verse-align.py')); wva=importlib.util.module_from_spec(spec); spec.loader.exec_module(wva)
model,udir,odir=sys.argv[1:4]; os.makedirs(odir,exist_ok=True)
for name in sys.argv[4:]:
    items=json.load(open(os.path.join(udir,name+'.txt.json'),encoding='utf-8'))
    m=wva._load_model_once(model)
    r=m.transcribe(os.path.join(udir,name+'.flac'),language='zh',word_timestamps=True,condition_on_previous_text=False)
    words=wva._flatten_aligned_words(r); recon=''.join(w['word'] for w in words)
    vs=[dict(verse=i['k'],text=i['text']) for i in items]
    t=wva.transcribe_verses(os.path.join(udir,name+'.flac'),vs,model) if False else None
    full=''.join(i['text'] for i in items); mp=wva._build_ref_to_recon_map(full,recon); pos=0; res=[]
    for it in items:
        b=pos+len(it['text']); s=wva._time_at_recon_char(words,recon,mp[pos],0); e=wva._time_at_recon_char(words,recon,mp[b],0)
        res.append(dict(k=it['k'],start=round(s,2),end=round(max(s,e),2))); pos=b
    json.dump(dict(unit=name,recon=recon,verses=res),open(os.path.join(odir,name+'.json'),'w',encoding='utf-8'),ensure_ascii=False)
    print(name,len(recon),len(full),flush=True)
