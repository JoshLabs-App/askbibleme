# Mac：首尾定位 → 每个视频的经文范围（按全文顺序排、查重叠/缺口）→ 单元文本 units/{vid}.txt.json
import json,os,re,sys
import bible_index as B
C=os.path.expanduser('~/Desktop/APP/00AIMODEL/teochew-tts/chaoen'); W=C+'/work'
L=json.load(open(W+'/edges_located.json')); RATE=2.95
S=B.S; D='零一二三四五六七八九'
NAMES={b['id']:b for b in json.load(open(os.path.expanduser('~/Desktop/APP/00AIMODEL/teochew-tts/fuxingtang/work/books.json')))}
def cnum(n):
    if n<10: return D[n]
    if n<20: return '十'+(D[n%10] if n%10 else '')
    if n<100: return D[n//10]+'十'+(D[n%10] if n%10 else '')
    r=n%100; s=D[n//100]+'百'
    if r==0: return s
    if r<10: return s+'零'+D[r]
    return s+D[r//10]+'十'+(D[r%10] if r%10 else '')
def header(b,c):
    if NAMES[b]['ch']==1: return NAMES[b]['name']
    return f"{NAMES[b]['name']}第{cnum(c)}{'篇' if b=='PSA' else '章'}"
ORDER=[(b,int(c),int(v)) for b in B.BOOKS for c in sorted(S[b],key=int) for v in sorted(S[b][c],key=int)]
IDX={k:i for i,k in enumerate(ORDER)}
# 重复上传（听写首尾与另一片相同）：不对齐，范围算缺失
DUP={'OO3yMc9xtLA':'q-1JErZIQRU','bwNjA6pYoHs':'mw7wlBLE6tY'}
vids=sorted([x for x in L.values() if x['vid'] not in DUP],key=lambda x:(x['testament']=='新',x['num']))
report=dict(order=[],gaps=[],warn=[],duplicates=DUP)
def cons(a,b): return a['testament']==b['testament'] and b['num']==a['num']+1
# 第一遍：起点。首段命中组 n>=5 才信；否则用上一片尾(n>=5)；再否则用标题
for i,v in enumerate(vids):
    h=v['head']; p=vids[i-1] if i else None; sp=None; why=''
    pred=p['sp']+p['dur']*RATE if p and cons(p,v) else None
    hp=h['pos']-max(0,h['t']-20)*RATE if h else None
    if v['num']==1: sp=B.VSTART[('GEN',1,1) if v['testament']=='舊' else ('MAT',1,1)]; why='book_start'
    elif h and h['n']>=5 and (pred is None or abs(hp-pred)<0.2*p['dur']*RATE): sp=hp; why='head'
    elif h and pred is not None and abs(hp-pred)<0.12*p['dur']*RATE: sp=hp; why='weak_head'
    elif p and cons(p,v) and p['tail'] and p['tail']['n']>=5: sp=p['tail']['pos']; why='prev_tail'
    elif pred is not None: sp=pred; why='pred'
    elif v['tpos'] is not None: sp=v['tpos']; why='title'
    else: sp=hp; why='weak_head'
    v['sp']=int(max(0,sp)); v['why_s']=why
for i,v in enumerate(vids):
    n=vids[i+1] if i+1<len(vids) else None; t=v['tail']
    if n and cons(v,n): ep=n['sp']; why='next_start'
    elif t and t['n']>=3: ep=t['pos']; why='tail'
    else: ep=v['sp']+v['dur']*RATE; why='rate'
    v['ep']=int(min(len(B.TEXT)-1,ep)); v['why_e']=why
    rate=(v['ep']-v['sp'])/v['dur']
    if not 2.4<=rate<=3.5: report['warn'].append(dict(vid=v['vid'],num=v['testament']+str(v['num']),rate=round(rate,2)))
for i,v in enumerate(vids):
    s_i=IDX[B.POS[v['sp']]]; e_i=IDX[B.POS[v['ep']]]
    core=(s_i,e_i); s_i=s_i if v['num']==1 else max(0,s_i-2); e_i=min(len(ORDER)-1,e_i+2)
    items=[]
    for k in ORDER[s_i:e_i+1]:
        b,c,vv=k
        if vv==1: items.append(dict(k=f"{b}.{c}.0",text=header(b,c)))
        t_=re.sub(r'〔[^〕]*〕','',S[b][str(c)][str(vv)]); t_=re.sub(r'[「」『』“”"\'‘’\s]','',t_)
        if t_: items.append(dict(k=f"{b}.{c}.{vv}",text=t_))
    report['order'].append(dict(vid=v['vid'],num=v['testament']+str(v['num']),title=v['title'],first='%s %d:%d'%ORDER[s_i],last='%s %d:%d'%ORDER[e_i],verses=e_i-s_i+1,dur=v['dur'],why=[v['why_s'],v['why_e']],core=['%s %d:%d'%ORDER[core[0]],'%s %d:%d'%ORDER[core[1]]]))
    os.makedirs(W+'/units',exist_ok=True)
    json.dump(dict(vid=v['vid'],core=['%s.%d.%d'%ORDER[core[0]],'%s.%d.%d'%ORDER[core[1]]],items=items),open(f"{W}/units/{v['vid']}.txt.json",'w'),ensure_ascii=False)
json.dump(report,open(W+'/ranges.json','w'),ensure_ascii=False,indent=1)
for r in report['order']: print(r['num'],r['vid'],r['first'],'→',r['last'],r['verses'],r['why'],'|',r['title'][-20:])
print('WARN',report['warn'])
