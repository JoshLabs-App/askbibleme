# Mac：rows.jsonl → verses/metadata.jsonl（全部，带 flagged/why）+ train_raw.jsonl（训练用）+ 参考音 ref/ref_chaoen.wav；时间轴进仓库
import json,os,sys,shutil,subprocess,glob
C=os.path.expanduser('~/Desktop/APP/00AIMODEL/teochew-tts/chaoen'); W=C+'/work'; VB=C+'/verses'
REPO=os.environ.get('ASKBIBLE_REPO') or os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..'))
# 抽查后定的可疑规则：词概率 0.25–0.3 的节不再算可疑（抽查转写相似度与正常节相当；<0.2 的基本对不上），见 README
LOWP=0.25
rows=[json.loads(l) for l in open(W+'/rows.jsonl',encoding='utf-8')]
def tag(w): return w.split('{')[0].rstrip('0123456789.')
os.makedirs(C+'/ref',exist_ok=True)
meta=[];train=[]
for r in rows:
    why=[w for w in r['why'] if not (w.startswith('对齐概率低') and float(w[5:])>=LOWP)]
    b,c,v=r['key'].split('.'); a=f"{VB}/{b}-{c}_{v}.flac"
    meta.append(dict(audio=a,text=r['text'],key=r['key'],speaker='chaoen',dur=r['dur'],flagged=bool(why),why=why,youtubeId=r['vid'],start=r['start'],end=r['end'],prob=r['prob']))
# 参考音：6–9 秒、未标可疑、词概率最高的一节
cand=[m for m in meta if not m['flagged'] and 6<=m['dur']<=9]
ref=max(cand,key=lambda m:m['prob'])
rw=C+'/ref/ref_chaoen.wav'
subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-i',ref['audio'],'-ar','24000','-ac','1',rw],check=True)
json.dump({'chaoen':dict(path=rw,text=ref['text'],src=ref['key'])},open(C+'/ref/refs.json','w'),ensure_ascii=False,indent=1)
with open(VB+'/metadata.jsonl','w',encoding='utf-8') as f:
    for m in meta: f.write(json.dumps(m,ensure_ascii=False)+'\n')
with open(VB+'/train_raw.jsonl','w',encoding='utf-8') as f:
    for m in meta:
        if not m['flagged']: f.write(json.dumps(dict(audio=m['audio'],text=m['text'],ref_audio=rw,speaker='chaoen'),ensure_ascii=False)+'\n')
# 仓库：逐节时间轴 + 清单（不接网站）
OUTA=REPO+'/data/bible/verse-timings-teochew-chaoen'
if os.path.isdir(OUTA): shutil.rmtree(OUTA)
shutil.copytree(W+'/timings',OUTA)
asm=json.load(open(W+'/assembled.json',encoding='utf-8'))
man=dict(source='YouTube 潮恩堂 UCicpA2a3wBBcQ1mpgYK2vDg（潮州話舊約/新約錄音檔）',reader='洪鸿骧（2007，潮安口音）',text='和合本 cuv-simp',
         chapters=asm['manifest'],lowConfidenceVerses=[m['key'] for m in meta if m['flagged']],ranges=json.load(open(W+'/ranges.json',encoding='utf-8')),coverage=json.load(open(W+'/coverage.json',encoding='utf-8')))
json.dump(man,open(REPO+'/data/bible/teochew-chaoen-audio-manifest.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
n=len(meta); nt=sum(not m['flagged'] for m in meta)
print('verses',n,'train',nt,'hours all %.2f train %.2f'%(sum(m['dur'] for m in meta)/3600,sum(m['dur'] for m in meta if not m['flagged'])/3600),'ref',ref['key'])
