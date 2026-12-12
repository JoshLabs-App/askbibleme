# Mac：每个视频首/中/尾听写 → 和合本定位；输出起止节 + 与和合本相似度（核实译本）
import json,os,glob,sys
from difflib import SequenceMatcher
import bible_index as B
E=os.path.expanduser('~/Desktop/APP/00AIMODEL/teochew-tts/chaoen/work/edges')
title={l.split('\t')[0]:l.strip().split('\t')[2] for l in open(os.path.expanduser('~/Desktop/APP/00AIMODEL/teochew-tts/chaoen/reading.tsv'))}
def first_verse(segs,from_end=False):
    """整段粗定位 → 在粗位置 ±1500 字内逐段精配，取首(末)个相似度够高的段"""
    q=B.norm(''.join(s[2] for s in segs)); off,v=B.locate(q)
    if off is None: return None
    lo=max(0,off-1500); hi=min(len(B.TEXT),off+len(q)+1500)
    seq=segs[::-1] if from_end else segs
    for k,s in enumerate(seq):
        one=B.norm(s[2])
        if len(one)<6: continue
        best=(0,None)
        for p in range(lo,hi-len(one)):
            if B.TEXT[p]!=one[0] and B.TEXT[p+1]!=one[1] and B.TEXT[p+2]!=one[2]: continue
            r=SequenceMatcher(None,one,B.TEXT[p:p+len(one)],autojunk=False).ratio()
            if r>best[0]: best=(r,p)
        if best[0]<0.45: continue
        p=best[1]+(len(one)-1 if from_end else 0)
        return dict(pos=p,verse=B.POS[p],t=s[1] if from_end else s[0],skip=k,r=round(best[0],2),seg=s[2])
    return None
def sim_window(segs):
    q=B.norm(''.join(s[2] for s in segs))
    off,v=B.locate(q)
    if off is None: return None
    best=0
    for p in range(max(0,off-200),off+200,20):
        best=max(best,SequenceMatcher(None,q,B.TEXT[p:p+len(q)],autojunk=False).ratio())
    return round(best,3),len(q)
out={}
for f in sorted(glob.glob(E+'/*.json')):
    vid=os.path.basename(f)[:-5]; d=json.load(open(f,encoding='utf-8'))
    h=first_verse(d['parts']['head']['segs']); t=first_verse(d['parts']['tail']['segs'],True)
    out[vid]=dict(title=title.get(vid),dur=d['dur'],head=h,tail=t,sim_mid=sim_window(d['parts']['mid']['segs']) if 'mid' in d['parts'] else None)
    fmt=lambda x:'%s %d:%d'%x['verse'] if x else '?'
    print(vid,title.get(vid),'|',fmt(h),'→',fmt(t),'| mid',out[vid]['sim_mid'],flush=True)
json.dump(out,open(os.path.join(os.path.dirname(E),'edges_located.json'),'w'),ensure_ascii=False,indent=1)
