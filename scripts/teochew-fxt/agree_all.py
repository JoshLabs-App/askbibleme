import json,numpy as np,glob,dp_align as D
U={u['unit']:(f.split('/')[-1].split('.')[0],u) for f in glob.glob('units/*.units.json') for u in json.load(open(f))['units']}
X={};out={}
for name,(b,u) in sorted(U.items()):
    if b not in X: X[b]=np.memmap(f'wav16/{b}.s16',dtype=np.int16,mode='r')
    a_,b_,sp=D.pauses(X[b],u['offset'],u['dur']); items=json.load(open(f'units/{name}.txt.json'))
    dp=D.dp(items,a_,b_,u['dur'],sp); st=json.load(open(f'aligned/{name}.json'))['verses']
    d=np.array([abs(p['start']-q['start']) for p,q in zip(dp,st)])
    out[name]=dict(agree=round(float(np.mean(d<=1.5)),3),med=round(float(np.median(d)),2),n=len(d),dp=dp)
json.dump(out,open('agree.json','w'),ensure_ascii=False)
ag=np.array([v['agree'] for v in out.values()]); n=np.array([v['n'] for v in out.values()])
print('units',len(ag),'加权一致率',round(float((ag*n).sum()/n.sum()),3))
for th in (0.5,0.7,0.8): print('<',th,int((ag<th).sum()))
print(sorted([(k,v['agree'],v['med']) for k,v in out.items() if v['agree']<0.5],key=lambda x:x[1])[:40])
