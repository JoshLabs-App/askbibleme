# 按描述章节标记切「对齐单元」(16k 单声道 flac) + 单元文本；只用 ffmpeg + numpy
import json,os,re,subprocess,sys,glob
import numpy as np
F=os.path.expanduser('~/Desktop/APP/00AIMODEL/teochew-tts/fuxingtang')
REPO=os.environ.get('ASKBIBLE_REPO') or os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..'))
W=F+'/work'; os.makedirs(W+'/units',exist_ok=True); os.makedirs(W+'/wav16',exist_ok=True)
books={b['id']:b for b in json.load(open(W+'/books.json'))}
marks=json.load(open(W+'/marks.json'))
cuv=json.load(open(REPO+'/data/bible/uploads/cuv-simp.json'))['books']
D='零一二三四五六七八九'
def cnum(n):
    if n<10: return D[n]
    if n<20: return '十'+(D[n%10] if n%10 else '')
    if n<100: return D[n//10]+'十'+(D[n%10] if n%10 else '')
    r=n%100; s=D[n//100]+'百'
    if r==0: return s
    if r<10: return s+'零'+D[r]
    return s+D[r//10]+'十'+(D[r%10] if r%10 else '')
def clean(t):
    t=re.sub(r'〔[^〕]*〕','',t); t=re.sub(r'[「」『』“”"\'‘’\s]','',t); return t
def header(bid,ch):
    b=books[bid]
    if b['ch']==1: return b['name']
    return f"{b['name']}第{cnum(ch)}{'篇' if bid=='PSA' else '章'}"
def items_for(bid,ch):
    vs=cuv[bid][str(ch)]
    out=[dict(k=f"{bid}.{ch}.0",text=header(bid,ch))]
    for v in sorted(vs,key=int):
        t=clean(vs[v])
        if t: out.append(dict(k=f"{bid}.{ch}.{v}",text=t))
    return out
def audio_of(vid):
    c=[p for p in glob.glob(f"{F}/raw/{vid}.*") if not p.endswith(('.json','.part','.ytdl'))]
    return c[0] if c else None
def snap(e,t,fr=0.02,lo=-6,hi=4):
    # 在 [t+lo,t+hi] 里找最长的低能量段，返回其中点
    a=max(0,int((t+lo)/fr)); b=min(len(e),int((t+hi)/fr))
    if b<=a: return t
    seg=e[a:b]; thr=np.percentile(e,20)+6
    best=(0,None);run=0
    for i,x in enumerate(seg):
        run=run+1 if x<thr else 0
        if run>best[0]: best=(run,i)
    if best[1] is None or best[0]<10: return t
    mid=a+best[1]-best[0]/2
    return round(mid*fr,2)
def process(bid):
    m=marks[bid]; vid=m['vid']; src=audio_of(vid)
    if not src: return None
    done=f"{W}/units/{bid}.units.json"
    if os.path.exists(done): return 'skip'
    wav=f"{W}/wav16/{bid}.s16"
    if not os.path.exists(wav):
        subprocess.run(['ffmpeg','-nostdin','-v','error','-i',src,'-ac','1','-ar','16000','-f','s16le',wav+'.tmp'],check=True)
        os.rename(wav+'.tmp',wav)
    x=np.memmap(wav,dtype=np.int16,mode='r'); dur=len(x)/16000
    fr=320; n=len(x)//fr
    e=np.empty(n,dtype=np.float32)
    for i in range(0,n,100000):
        blk=x[i*fr:min(n,i+100000)*fr].astype(np.float32).reshape(-1,fr)
        e[i:i+len(blk)]=10*np.log10((blk**2).mean(1)+1)
    nch=books[bid]['ch']
    mk=[(c,t) for c,t in m['marks']]
    # 去掉时间非递增的两侧标记
    bad=set()
    for i in range(1,len(mk)):
        if mk[i][1]<=mk[i-1][1]: bad|={i,i-1}
    mk=[p for i,p in enumerate(mk) if i not in bad and 1<=p[0]<=nch and p[1]<dur-5]
    # 语速离群：按章文字量估算，丢弃让某单元语速偏离中位数 >45% 的标记（反复直到稳定）
    clen={c:sum(len(i['text']) for i in items_for(bid,c)) for c in range(1,nch+1)}
    while len(mk)>1:
        ts=[t for c,t in mk]+[dur]
        rates=[]
        for i,(c,t) in enumerate(mk):
            c2=mk[i+1][0]-1 if i+1<len(mk) else nch
            rates.append(sum(clen[x] for x in range(c,c2+1))/max(1,ts[i+1]-t))
        med=float(np.median(rates)); dev=[abs(r/med-1) for r in rates]
        i=int(np.argmax(dev))
        if dev[i]<=0.45: break
        # 偏离最大的单元：丢掉它与相邻单元之间更可疑的那个标记（偏离更大的一侧）
        left=dev[i-1] if i>0 else -1; right=dev[i+1] if i+1<len(mk) else -1
        j=i if left>=right else i+1
        if j==0: j=1
        bad.add(('rate',mk[j][0])); mk.pop(j)
    if not mk or mk[0][0]!=1: mk=[(1,0)]+[p for p in mk if p[0]!=1]
    cuts=[0.0]+[snap(e,t) for c,t in mk[1:]]+[dur]
    units=[]
    for i,(c,t) in enumerate(mk):
        c2=mk[i+1][0]-1 if i+1<len(mk) else nch
        s,en=cuts[i],cuts[i+1]
        name=f"{bid}-u{i+1:03d}"
        subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-f','s16le','-ar','16000','-ac','1','-ss',str(s),'-to',str(en),'-i',wav,'-c:a','flac',f"{W}/units/{name}.flac"],check=True)
        items=[it for ch in range(c,c2+1) for it in items_for(bid,ch)]
        json.dump(items,open(f"{W}/units/{name}.txt.json",'w'),ensure_ascii=False)
        units.append(dict(unit=name,offset=s,dur=round(en-s,2),chapters=list(range(c,c2+1))))
    json.dump(dict(book=bid,vid=vid,dur=dur,dropped_marks=sorted(map(str,bad)),units=units),open(done,'w'),ensure_ascii=False,indent=1)
    return len(units)
if __name__=='__main__':
    ids=sys.argv[1:] or list(marks)
    for bid in ids:
        try: r=process(bid)
        except Exception as ex: print(bid,'FAIL',ex,flush=True); continue
        if r is not None: print(bid,r,flush=True)
