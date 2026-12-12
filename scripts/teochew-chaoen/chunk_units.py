# Mac：整片对齐失败的片 → 用整片转写定锚，切成约 6 分钟的小段（切在节边界、吸附停顿），各自再对齐
import json,os,sys
from difflib import SequenceMatcher
import bible_index as B
W=os.path.expanduser('~/Desktop/APP/00AIMODEL/teochew-tts/chaoen/work')
def run(vid,step=360):
    u=json.load(open(f"{W}/units/{vid}.txt.json")); items=u['items']; keys=[i['k'] for i in items]
    txt='';starts=[]
    for it in items: starts.append(len(txt)); txt+=B.hanonly(it['text'])
    segs=json.load(open(f"{W}/fulltr/{vid}.json")); pz=json.load(open(f"{W}/pauses/{vid}.json"))
    hits=[]
    for s in segs:
        one=B.norm(s[2])
        if len(one)<6: continue
        best=(0,None)
        bg={one[j:j+2] for j in range(len(one)-1)}
        for p in range(0,max(1,len(txt)-len(one))):
            if txt[p:p+2] not in bg: continue
            r=SequenceMatcher(None,one,txt[p:p+len(one)],autojunk=False).ratio()
            if r>best[0]: best=(r,p)
        if best[1] is not None and best[0]>=0.5: hits.append((s[0],best[1],best[0]))
    # 最长单调链（时间↑ 位置↑，且语速 1.5–5 字/秒）
    n=len(hits); L=[1]*n; prv=[-1]*n
    for i in range(n):
        for j in range(i):
            dt=hits[i][0]-hits[j][0]; dp=hits[i][1]-hits[j][1]
            if dt>0 and dp>0 and 1.5<=dp/dt<=5 and L[j]+1>L[i]: L[i]=L[j]+1; prv[i]=j
    i=max(range(n),key=lambda k:L[k]); chain=[]
    while i>=0: chain.append(hits[i]); i=prv[i]
    chain=chain[::-1]
    print(vid,'hits',n,'chain',len(chain))
    cuts=[]  # (time, item index)
    t=step
    import bisect
    while t<pz['dur']-120:
        a=min(chain,key=lambda h:abs(h[0]-t))
        k=bisect.bisect_left(starts,a[1])  # 锚点之后第一个节起点
        if k>=len(items): break
        tc=a[0]+(starts[k]-a[1])/3.0
        mids=[(ps+pe)/2 for ps,pe in zip(pz['ps'],pz['pe']) if abs((ps+pe)/2-tc)<4]
        if mids: tc=min(mids,key=lambda m:abs(m-tc))
        if not cuts or (k>cuts[-1][1]+5 and tc>cuts[-1][0]+120): cuts.append((round(tc,2),k))
        t+=step
    bounds=[(0.0,0)]+cuts+[(pz['dur'],len(items))]
    out=[]
    for ci in range(len(bounds)-1):
        (s,a),(e,b)=bounds[ci],bounds[ci+1]
        sub=items[a:b]; name=f"{vid}-c{ci+1:02d}"
        core=[u['core'][0] if ci==0 else sub[0]['k'], u['core'][1] if ci==len(bounds)-2 else sub[-1]['k']]
        if core[0] not in [x['k'] for x in sub]: core[0]=sub[0]['k']
        if core[1] not in [x['k'] for x in sub]: core[1]=sub[-1]['k']
        json.dump(dict(vid=vid,ss=s,to=e,core=core,items=sub,chunk=True),open(f"{W}/units_chunk/{name}.txt.json",'w'),ensure_ascii=False)
        out.append((name,s,e,sub[0]['k'],sub[-1]['k']))
    for o in out: print(' ',*o)
os.makedirs(W+'/units_chunk',exist_ok=True)
for v in sys.argv[1:]: run(v)
