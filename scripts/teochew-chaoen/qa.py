# Win 端抽查：随机 N 节（不含可疑节）turbo 转写，比与本节/前节/后节文字相似度
import json,os,sys,random,subprocess
import numpy as np, whisper
from difflib import SequenceMatcher
d=sys.argv[1]; N=int(sys.argv[2]) if len(sys.argv)>2 else 150
rows=[json.loads(l) for l in open(os.path.join(d,'out','rows.jsonl'),encoding='utf-8')]
idx={r['key']:i for i,r in enumerate(rows)}
def nb(k,dv):
    b,c,v=k.split('.'); kk=f"{b}.{c}.{int(v)+dv}"; return rows[idx[kk]]['text'] if kk in idx else ''
MODE=sys.argv[3] if len(sys.argv)>3 else 'clean'
def tag(r): return set(w.rstrip('0123456789.') for w in r['why'])
pools={'clean':[r for r in rows if not r['flagged']],'lowp':[r for r in rows if tag(r)=={'对齐概率低'}],'unitlow':[r for r in rows if '整段对齐概率低' in tag(r)],'far':[r for r in rows if tag(r)=={'起点不在停顿附近'}]}
random.seed(7); pick=random.sample([r for r in pools[MODE] if r['dur']>=2.5],N)
m=whisper.load_model('turbo'); out=[]
def sim(a,b): return SequenceMatcher(None,a,b,autojunk=False).ratio()
for r in pick:
    b,c,v=r['key'].split('.'); f=os.path.join(d,'out','verses',f"{b}-{c}_{v}.flac")
    y=np.frombuffer(subprocess.run(['ffmpeg','-nostdin','-v','error','-i',f,'-f','s16le','-ac','1','-ar','16000','-'],capture_output=True).stdout,np.int16).astype(np.float32)/32768
    hyp=m.transcribe(y,language='zh',fp16=True,condition_on_previous_text=False,temperature=0)['text']
    o=dict(key=r['key'],own=round(sim(hyp,r['text']),3),prev=round(sim(hyp,nb(r['key'],-1)),3),next=round(sim(hyp,nb(r['key'],1)),3),hyp=hyp,ref=r['text'])
    out.append(o); print(json.dumps(o,ensure_ascii=False),flush=True)
json.dump(out,open(os.path.join(d,'out',f'qa_{MODE}.json'),'w',encoding='utf-8'),ensure_ascii=False)
print('QADONE',flush=True)
