# Win 端：①抽样节 turbo 转写，比本节/前节/后节文字相似度 ②ECAPA 声纹，按章聚类估朗读者
import json,os,sys,subprocess
import numpy as np, torch
from difflib import SequenceMatcher
d=sys.argv[1]; items=json.load(open(os.path.join(d,'qa_list.json'),encoding='utf-8'))
def load(f):
    b=subprocess.run(['ffmpeg','-nostdin','-v','error','-i',f,'-f','s16le','-ac','1','-ar','16000','-'],capture_output=True).stdout
    return np.frombuffer(b,np.int16).astype(np.float32)/32768
def sim(a,b): return SequenceMatcher(None,a,b,autojunk=False).ratio()
from speechbrain.inference.speaker import EncoderClassifier
from speechbrain.utils.fetching import LocalStrategy
enc=EncoderClassifier.from_hparams(source='speechbrain/spkrec-ecapa-voxceleb',savedir=os.path.join(d,'ecapa'),run_opts={'device':'cuda'},local_strategy=LocalStrategy.COPY)
embs={}
for it in items:
    y=load(os.path.join(d,'clips',it['file']))
    with torch.no_grad(): embs[it['key']]=enc.encode_batch(torch.from_numpy(y)[None].cuda()).squeeze().cpu().numpy().tolist()
json.dump(embs,open(os.path.join(d,'spk_emb.json'),'w'))
del enc; torch.cuda.empty_cache()
import whisper
m=whisper.load_model('turbo')
out=[]
for it in items:
    if not it.get('qa'): continue
    y=load(os.path.join(d,'clips',it['file']))
    hyp=m.transcribe(y,language='zh',fp16=True,condition_on_previous_text=False)['text']
    out.append(dict(key=it['key'],own=round(sim(hyp,it['own']),3),prev=round(sim(hyp,it['prev']),3),next=round(sim(hyp,it['next']),3),hyp=hyp,ref=it['own']))
    print(json.dumps(out[-1],ensure_ascii=False),flush=True)
json.dump(out,open(os.path.join(d,'qa_out.json'),'w',encoding='utf-8'),ensure_ascii=False)
print('QADONE',flush=True)
