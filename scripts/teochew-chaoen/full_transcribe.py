# Win 端：整片 small 转写（temperature=0，带段时间），给对齐失败的片定锚点
import json,os,sys,subprocess,time
import numpy as np, whisper
d=sys.argv[1]; ids=sys.argv[2:]; out=os.path.join(d,'fulltr'); os.makedirs(out,exist_ok=True)
m=whisper.load_model('small')
for vid in ids:
    o=os.path.join(out,vid+'.json')
    if os.path.exists(o): continue
    w=os.path.join(d,'wav16',vid+'.wav'); t0=time.time()
    r=m.transcribe(w,language='zh',fp16=True,condition_on_previous_text=False,temperature=0)
    json.dump([[round(s['start'],2),round(s['end'],2),s['text']] for s in r['segments']],open(o,'w',encoding='utf-8'),ensure_ascii=False)
    print(vid,round(time.time()-t0),flush=True)
print('FULLDONE',flush=True)
