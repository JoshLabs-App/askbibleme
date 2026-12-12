# Mac：按片号顺序串接定位。先验=上一片尾（断链时用标题起点），只在先验附近找首段；尾段在「首+时长×语速」附近找
import json,os,re,glob
from difflib import SequenceMatcher
import bible_index as B
C=os.path.expanduser('~/Desktop/APP/00AIMODEL/teochew-tts/chaoen'); E=C+'/work/edges'
rows=[l.rstrip('\n').split('\t') for l in open(C+'/reading.tsv')]
BK={'創世記':'GEN','出埃及記':'EXO','利未記':'LEV','民數記':'NUM','申命記':'DEU','約書亞記':'JOS','士師記':'JDG','路得記':'RUT','撒上':'1SA','撒下':'2SA','王上':'1KI','王下':'2KI','歷代志上':'1CH','歷代志下':'2CH','以斯拉記':'EZR','尼希米記':'NEH','以斯帖記':'EST','約伯記':'JOB','詩篇':'PSA','箴言':'PRO','傳道書':'ECC','雅歌':'SNG','以賽亞':'ISA','耶利米書':'JER','耶利米哀歌':'LAM','以西結書':'EZK','但以理書':'DAN','何西阿書':'HOS','約珥書':'JOL','阿摩司書':'AMO','俄巴底亞書':'OBA','約拿書':'JON','彌迦書':'MIC','馬太福音':'MAT','馬可福音':'MRK','路加福音':'LUK','約翰福音':'JHN','使徒行傳':'ACT','羅馬書':'ROM','林前':'1CO','林後':'2CO','加拉太書':'GAL','以弗所書':'EPH','腓力比書':'PHP','歌羅西書':'COL','帖前':'1TH','帖後':'2TH','提前':'1TI','提後':'2TI','提多書':'TIT','腓利門書':'PHM','希伯來書':'HEB','雅各書':'JAS','彼得前書':'1PE','彼得後書':'2PE','約翰壹書':'1JN','約翰二書':'2JN','約翰三書':'3JN','猶大書':'JUD','啟示錄':'REV'}
def parse(title):
    m=re.search(r'(舊|新)約[^0-9]*?(\d+)\s*[:：]\s*(.*)',title); t=m.group(3)
    for name in sorted(BK,key=len,reverse=True):
        i=t.find(name)
        if i>=0:
            mm=re.match(r'\s*(\d+)(?:\s*[:：]\s*(\d+))?',t[i+len(name):])
            c,v=(int(mm.group(1)),int(mm.group(2) or 1)) if mm else (1,1)
            k=(BK[name],c,v)
            if k not in B.VSTART: k=(BK[name],c,1) if (BK[name],c,1) in B.VSTART else (BK[name],1,1)
            return m.group(1),int(m.group(2)),B.VSTART[k]
    return m.group(1),int(m.group(2)),None
def best_in(one,lo,hi):
    lo=max(0,lo); hi=min(len(B.TEXT)-len(one),hi); best=(0,None)
    bg={one[j:j+2] for j in range(len(one)-1)}
    for p in range(lo,hi):
        if B.TEXT[p:p+2] not in bg and B.TEXT[p+2:p+4] not in bg: continue
        r=SequenceMatcher(None,one,B.TEXT[p:p+len(one)],autojunk=False).ratio()
        if r>best[0]: best=(r,p)
    return best
def scan(segs,lo,hi,from_end=False,thr=0.4):
    """窗口内每段找最佳位置，再找「位置-时间×语速」一致的最大一组（±200 字），用这组定首(尾)"""
    hits=[]
    for s in segs:
        one=B.norm(s[2])
        if len(one)<5: continue
        r,p=best_in(one,lo,hi)
        if p is not None and r>=thr: hits.append((s[0],s[1],p,len(one),r))
    if not hits: return None
    best=[]
    for h in hits:
        c0=h[2]-h[0]*RATE
        grp=[x for x in hits if abs((x[2]-x[0]*RATE)-c0)<=200]
        if len(grp)>len(best) or (len(grp)==len(best) and sum(x[4] for x in grp)>sum(x[4] for x in best)): best=grp
    if len(best)<2 and best[0][4]<0.6: return None
    best.sort()
    if from_end:
        x=best[-1]; return dict(pos=x[2]+x[3]-1,t=x[1],r=round(x[4],2),n=len(best),seg=None)
    x=best[0]; return dict(pos=x[2],t=x[0],r=round(x[4],2),n=len(best),seg=None)
RATE=2.95
vids=[]
for vid,dur,title in rows:
    tm,num,tpos=parse(title); vids.append(dict(vid=vid,title=title,testament=tm,num=num,tpos=tpos,dur=float(dur)))
vids.sort(key=lambda x:(x['testament']=='新',x['num']))
out={}; prev=None
for v in vids:
    tf=f"{C}/work/edges_turbo/{v['vid']}.json"; d=json.load(open(tf if os.path.exists(tf) else f"{E}/{v['vid']}.json",encoding='utf-8')); segs_h=d['parts']['head']['segs']; segs_t=d['parts']['tail']['segs']
    priors=[]
    consec=prev is not None and prev.get('testament')==v['testament'] and prev.get('num')==v['num']-1
    if prev and prev.get('tail') and consec: priors.append(('chain',prev['tail']['pos']))
    if v['tpos'] is not None: priors.append(('title',v['tpos']))
    if prev and prev.get('tail') and not consec: priors.append(('chain',prev['tail']['pos']))
    if v['testament']=='新' and v['num']==1: priors=[('title',B.VSTART[('MAT',1,1)])]
    h=None;src=None
    for name,pr in priors:
        h=scan(segs_h,pr-1500,pr+1500)
        if h: src=name; break
    if not h:
        r=None; pr=priors[0][1] if priors else 0
        h=scan(segs_h,pr-8000,pr+8000,thr=0.5); src='wide' if h else None
    t=None
    if h:
        exp=h['pos']+(v['dur']-h['t'])*RATE
        t=scan(segs_t,int(exp-0.3*v['dur']*RATE),int(exp+0.25*v['dur']*RATE),from_end=True)
    for x in (h,t):
        if x: x['verse']=B.POS[min(x['pos'],len(B.POS)-1)]
    rec=dict(v,head=h,tail=t,src=src); out[v['vid']]=rec
    f=lambda x:'%s %d:%d'%tuple(x['verse']) if x else '?'
    span=(t['pos']-h['pos'])/max(1,(t['t']-h['t'])) if h and t else 0
    print(('舊' if v['testament']=='舊' else '新')+str(v['num']),v['vid'],src,f(h),(h or {}).get('n'),'→',f(t),(t or {}).get('n'),'%.2f字/秒'%span,'|',v['title'][-24:],flush=True)
    prev=rec if h else (dict(testament=v['testament'],num=v['num'],tail=dict(pos=int(prev['tail']['pos']+v['dur']*RATE))) if prev and prev.get('tail') else None)
json.dump(out,open(C+'/work/edges_located.json','w'),ensure_ascii=False,indent=1)
