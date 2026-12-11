# 汇总：单元对齐 → 整卷绝对时间 → 边界吸附停顿 → 切章 mp3 + 产出 A(逐节时间轴) + 产出 B(逐节 24k flac)
import json,os,re,sys,subprocess,statistics
import numpy as np, soundfile as sf
F=os.path.expanduser('~/Desktop/APP/00AIMODEL/teochew-tts/fuxingtang'); W=F+'/work'
REPO=os.environ.get('ASKBIBLE_REPO') or os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..'))
OUTA=REPO+'/data/bible/verse-timings-teochew-fxt'; CH=F+'/chapters'; VB=F+'/verses'
for d in (OUTA,CH,VB): os.makedirs(d,exist_ok=True)
books={b['id']:b for b in json.load(open(W+'/books.json'))}
cuv=json.load(open(REPO+'/data/bible/uploads/cuv-simp.json'))['books']
SR=24000
LOW=json.load(open(W+'/lowconf.json'))
def energy16(bid):
    x=np.memmap(f"{W}/wav16/{bid}.s16",dtype=np.int16,mode='r'); n=len(x)//160
    e=np.empty(n,np.float32)
    for i in range(0,n,200000):
        b=x[i*160:min(n,i+200000)*160].astype(np.float32).reshape(-1,160); e[i:i+len(b)]=10*np.log10((b**2).mean(1)+1)
    return e
def pauses(e):
    thr=np.percentile(e,15)+8; low=np.concatenate([[False],e<thr,[False]]).astype(np.int8)
    d=np.diff(low); s=np.where(d==1)[0]; t=np.where(d==-1)[0]; k=(t-s)>=15
    return s[k]/100.0,t[k]/100.0
def clean_tts(t):
    t=re.sub(r'〔[^〕]*〕','',t); return re.sub(r'[「」『』“”"\'‘’\s]','',t)
def han(t): return sum(1 for c in t if '一'<=c<='鿿')
def raw_audio(vid):
    import glob
    return [p for p in glob.glob(f"{F}/raw/{vid}.*") if not p.endswith(('.json','.part','.ytdl'))][0]
def run(bid):
    U=json.load(open(f"{W}/units/{bid}.units.json"))
    e=energy16(bid); ps,pe=pauses(e)
    seq=[]  # (key, abs_start, abs_end, prob)
    for u in U['units']:
        a=json.load(open(f"{W}/aligned/{u['unit']}.json",encoding='utf-8'))
        lw=LOW.get(u['unit'],[])
        for v in a['verses']: seq.append([v['k'],u['offset']+v['start'],u['offset']+v['end'],u]); u.setdefault('low',set()).update([v['k']] if (lw=='all' or v['k'] in lw) else [])
    # 边界：前一条结束/后一条开始统一，再吸附到 ±0.8s 内最近停顿中点
    snapped=0; far=set()
    for i in range(1,len(seq)):
        if seq[i][3] is not seq[i-1][3]:  # 单元交界=切点，已在静音里
            continue
        t=seq[i][1]; mid=(ps+pe)/2; dist=np.maximum(0,np.maximum(ps-t,t-pe))
        j=int(np.argmin(dist)) if len(ps) else -1
        if j>=0 and dist[j]<=0.8:
            nt=float(mid[j]); lo=seq[i-1][1]+0.2; hi=seq[i][2]-0.2
            if lo<nt<hi: seq[i-1][2]=nt; seq[i][1]=nt; snapped+=1
        if j<0 or dist[j]>0.7: far.add(seq[i][0])
    # 章边界：章名(第0节)开始前的停顿中点；单元首章=单元起点
    chap={}
    for i,(k,s,en,u) in enumerate(seq):
        b,c,v=k.split('.'); c=int(c); v=int(v)
        if v==0:
            if i==0 or seq[i-1][3] is not u: cs=u['offset']
            else: cs=seq[i-1][2]
            chap[c]=dict(start=cs,verses=[])
        else: chap[c]['verses'].append(dict(verse=v,start=s,end=en,key=k))
    cs=sorted(chap); dur=U['dur']
    for idx,c in enumerate(cs):
        nxt=chap[cs[idx+1]]['start'] if idx+1<len(cs) else dur
        chap[c]['end']=min(nxt,chap[c]['verses'][-1]['end']+3.0)
    src=raw_audio(U['vid'])
    # 语速基线
    cps=[han(clean_tts(cuv[bid][str(c)][str(v['verse'])]))/max(0.05,v['end']-v['start']) for c in cs for v in chap[c]['verses']]
    med=statistics.median(cps)
    flags=[];rows=[];manifest=[]
    for c in cs:
        ch=chap[c]; s0=ch['start']; e0=ch['end']
        mp3=f"{CH}/{bid}-{c}.mp3"
        if not os.path.exists(mp3):
            subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-ss',f"{s0:.3f}",'-to',f"{e0:.3f}",'-i',src,'-ac','1','-ar','24000','-c:a','libmp3lame','-b:a','64k',mp3],check=True)
        tl=[dict(verse=v['verse'],start=round(v['start']-s0,2),end=round(v['end']-s0,2)) for v in ch['verses']]
        open(f"{OUTA}/{bid}-{c}.json",'w').write(json.dumps(tl,indent=2)+'\n')
        manifest.append(dict(bookId=bid,chapter=c,localFilename=f"{bid}-{c}.mp3",youtubeId=U['vid'],offset=round(s0,2),duration=round(e0-s0,2),verses=len(tl)))
        # 逐节 flac
        y=None
        for v in ch['verses']:
            txt=clean_tts(cuv[bid][str(c)][str(v['verse'])]); d=v['end']-v['start']; n=han(txt)
            why=[]
            r=n/max(0.05,d)
            if d<0.6: why.append('过短')
            if d>45: why.append('过长')
            if not (med*0.5<=r<=med*2): why.append(f'语速异常{r:.1f}字/秒')
            if v['key'] in far: why.append('起点不在停顿附近')
            if any(v['key'] in uu.get('low',()) for uu in U['units']): why.append('低置信对齐(录音含文本外内容)')
            if why: flags.append(dict(key=v['key'],dur=round(d,2),why=why))
            out=f"{VB}/{bid}-{c}_{v['verse']}.flac"
            if not os.path.exists(out):
                if y is None:
                    raw=subprocess.run(['ffmpeg','-nostdin','-v','error','-ss',f"{s0:.3f}",'-to',f"{e0:.3f}",'-i',src,'-ac','1','-ar',str(SR),'-f','s16le','-'],capture_output=True,check=True).stdout
                    y=np.frombuffer(raw,np.int16)
                seg=y[int((v['start']-s0)*SR):int((v['end']-s0)*SR)]
                if len(seg)>SR//10:
                    fe=seg[:len(seg)//240*240].astype(np.float32).reshape(-1,240); db=10*np.log10((fe**2).mean(1)+1)
                    on=np.where(db>db.max()-40)[0]
                    if len(on): seg=seg[max(0,on[0]-5)*240:min(len(fe),on[-1]+6)*240]
                sf.write(out,seg,SR,subtype='PCM_16')
            rows.append(dict(audio=out,text=txt,key=v['key'],dur=round(d,2),flagged=bool(why)))
    json.dump(dict(book=bid,median_cps=round(med,2),snapped=snapped,flags=flags,manifest=manifest),open(f"{W}/assembled/{bid}.json",'w'),ensure_ascii=False,indent=1)
    with open(f"{W}/assembled/{bid}.rows.jsonl",'w') as fo:
        for r in rows: fo.write(json.dumps(r,ensure_ascii=False)+'\n')
    print(bid,len(cs),'章',len(rows),'节 flagged',len(flags),'med',round(med,2),flush=True)
if __name__=='__main__':
    os.makedirs(W+'/assembled',exist_ok=True)
    for b in sys.argv[1:]: run(b)
