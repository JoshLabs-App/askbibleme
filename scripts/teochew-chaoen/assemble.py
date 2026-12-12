# Win 端汇总：整片对齐 → 边界吸附停顿 → 剔除片首/片尾多出来的边缘节 → 跨片去重 → 章 mp3 + 逐节时间轴 + 逐节 24k flac
import json,os,sys,glob,subprocess,statistics,re
import numpy as np, soundfile as sf
d=sys.argv[1]; SR=24000
U=d+'/units'; A=d+'/aligned'; P=d+'/pauses'; R=d+'/raw'
OUT=d+'/out'; CH=OUT+'/chapters'; VB=OUT+'/verses'; TL=OUT+'/timings'
for x in (CH,VB,TL): os.makedirs(x,exist_ok=True)
def han(t): return sum(1 for c in t if '一'<=c<='鿿')
def kk(k): b,c,v=k.split('.'); return b,int(c),int(v)
cand={}; text={}; unitinfo={}
for f in sorted(glob.glob(A+'/*.json')):
    a=json.load(open(f,encoding='utf-8')); vid=a['vid']; off=a.get('offset',0)
    uj=json.load(open(f"{U}/{a['unit']}.txt.json",encoding='utf-8')); items={i['k']:i['text'] for i in uj['items']}
    keys_=[i['k'] for i in uj['items']]; c0=keys_.index(uj['core'][0]); c1=keys_.index(uj['core'][1])
    # 核心范围起点前的章名(第0节)也算核心
    if c0>0 and keys_[c0-1].endswith('.0'): c0-=1
    text.update(items)
    pz=json.load(open(f"{P}/{vid}.json")); ps=np.array(pz['ps']); pe=np.array(pz['pe']); mid=(ps+pe)/2
    W=a['words']; up=float(np.mean([w[3] for w in W])) if W else 0.0; ws=np.array([w[1] for w in W]) if W else np.zeros(0); wp=np.array([w[3] for w in W]) if W else np.zeros(0)
    vs=[dict(k=v['k'],s=v['start']+off,e=v['end']+off) for v in a['verses']]
    # 吸附停顿
    far=set()
    for i in range(1,len(vs)):
        t=vs[i]['s']; dist=np.maximum(0,np.maximum(ps-t,t-pe)); j=int(np.argmin(dist)) if len(ps) else -1
        if j>=0 and dist[j]<=0.8:
            nt=float(mid[j])
            if vs[i-1]['s']+0.2<nt<vs[i]['e']-0.2: vs[i-1]['e']=nt; vs[i]['s']=nt
        if j<0 or dist[j]>0.7: far.add(vs[i]['k'])
    for v in vs:
        m=(ws>=v['s']-off)&(ws<v['e']-off); v['p']=float(wp[m].mean()) if m.any() else 0.0; v['d']=v['e']-v['s']
    # 片首/片尾：零长或低概率的节视为录音里没有（多给的余量节），剔除
    lo=0; hi=len(vs)
    # 余量节（核心范围外）：零长或低概率就剔除；核心范围内只剔零长
    while lo<hi and (vs[lo]['d']<0.5 or (lo<c0 and vs[lo]['p']<0.2)): lo+=1
    while hi>lo and (vs[hi-1]['d']<0.5 or (hi-1>c1 and vs[hi-1]['p']<0.2)): hi-=1
    kept=vs[lo:hi]; n=len(kept)
    unitinfo[vid]=dict(first=kept[0]['k'] if kept else None,last=kept[-1]['k'] if kept else None,dropped_head=lo,dropped_tail=len(vs)-hi,dur=pz['dur'])
    for i,v in enumerate(kept):
        v.update(vid=vid,edge=min(i,n-1-i),far=v['k'] in far,unit=a['unit'],up=up)
        cand.setdefault(v['k'],[]).append(v)
# 跨片去重：同一节取离片边缘最远的那份
best={k:max(c,key=lambda v:v['edge']) for k,c in cand.items()}
keys=sorted(best,key=lambda k:(list(text).index(k) if False else 0))
ORDER=json.load(open(d+'/order.json'))  # 全本顺序 [k...]（含第0节）
oi={k:i for i,k in enumerate(ORDER)}
keys=sorted(best,key=lambda k:oi[k])
# 语速基线
cps=[han(text[k])/max(0.05,best[k]['d']) for k in keys if kk(k)[2]>0]; med=statistics.median(cps)
chap={}
for k in keys:
    b,c,v=kk(k); chap.setdefault((b,c),[]).append(best[k])
cache={}
def pcm(vid):
    if vid not in cache:
        cache.clear()
        raw=subprocess.run(['ffmpeg','-nostdin','-v','error','-i',f"{R}/{vid}.webm",'-ac','1','-ar',str(SR),'-f','s16le','-'],capture_output=True,check=True).stdout
        cache[vid]=np.frombuffer(raw,np.int16)
    return cache[vid]
rows=[];flags=[];manifest=[]
for (b,c),vl in sorted(chap.items(),key=lambda x:oi[x[1][0]['k']]):
    # 章音频：按片分段（一章跨两片时拼接）
    pieces=[]
    for v in vl:
        if not pieces or pieces[-1]['vid']!=v['vid']: pieces.append(dict(vid=v['vid'],s=v['s'],e=v['e'],vs=[v]))
        else: pieces[-1]['e']=v['e']; pieces[-1]['vs'].append(v)
    tl=[];acc=0.0;segs=[]
    for pc in pieces:
        s0=max(0,pc['s']-(0.3 if pc is pieces[0] else 0)); e0=pc['e']+(0.5 if pc is pieces[-1] else 0)
        y=pcm(pc['vid']); segs.append(y[int(s0*SR):int(e0*SR)])
        for v in pc['vs']:
            if kk(v['k'])[2]>0: tl.append(dict(verse=kk(v['k'])[2],start=round(acc+v['s']-s0,2),end=round(acc+v['e']-s0,2)))
        acc+=e0-s0
    mp3=f"{CH}/{b}-{c}.mp3"
    if not os.path.exists(mp3):
        p=subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-f','s16le','-ar',str(SR),'-ac','1','-i','-','-c:a','libmp3lame','-b:a','64k',mp3],input=np.concatenate(segs).tobytes(),check=True)
    open(f"{TL}/{b}-{c}.json",'w').write(json.dumps(tl,indent=2)+'\n')
    manifest.append(dict(bookId=b,chapter=c,localFilename=f"{b}-{c}.mp3",sources=[dict(youtubeId=pc['vid'],start=round(pc['s'],2),end=round(pc['e'],2)) for pc in pieces],duration=round(acc,2),verses=len(tl)))
    for pc in pieces:
        y=pcm(pc['vid'])
        for v in pc['vs']:
            bb,cc,vv=kk(v['k'])
            if vv==0: continue
            txt=text[v['k']]; dd=v['d']; r=han(txt)/max(0.05,dd); why=[]
            if dd<0.6: why.append('过短')
            if dd>45: why.append('过长')
            if not (med*0.5<=r<=med*2): why.append(f'语速异常{r:.1f}字/秒')
            if v['far']: why.append('起点不在停顿附近')
            if v['edge']<3: why.append('片首/片尾边缘(可能被切断)')
            if v['p']<0.3: why.append(f"对齐概率低{v['p']:.2f}")
            if v['up']<0.3: why.append(f"整段对齐概率低{v['up']:.2f}")
            if why: flags.append(dict(key=v['k'],dur=round(dd,2),why=why))
            out=f"{VB}/{bb}-{cc}_{vv}.flac"
            if not os.path.exists(out):
                seg=y[int(v['s']*SR):int(v['e']*SR)]
                if len(seg)>SR//10:
                    fe=seg[:len(seg)//240*240].astype(np.float32).reshape(-1,240); db=10*np.log10((fe**2).mean(1)+1)
                    on=np.where(db>db.max()-40)[0]
                    if len(on): seg=seg[max(0,on[0]-5)*240:min(len(fe),on[-1]+6)*240]
                sf.write(out,seg,SR,subtype='PCM_16')
            rows.append(dict(key=v['k'],text=txt,dur=round(dd,2),vid=v['vid'],start=round(v['s'],2),end=round(v['e'],2),prob=round(v['p'],3),flagged=bool(why),why=why))
    print(b,c,len(tl),flush=True)
json.dump(dict(median_cps=round(med,2),units=unitinfo,flags=flags,manifest=manifest),open(OUT+'/assembled.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
with open(OUT+'/rows.jsonl','w',encoding='utf-8') as fo:
    for r in rows: fo.write(json.dumps(r,ensure_ascii=False)+'\n')
print('ASSEMBLEDONE',len(rows),'flagged',len(flags),flush=True)
