# 不依赖 ASR 的停顿-字数动态规划对齐：从停顿候选里选 n-1 个边界，使每节时长≈字数/语速，且偏好长停顿
import json,numpy as np
def pauses(x16,off,dur):
    s=x16[int(off*16000):int((off+dur)*16000)].astype(np.float32); n=len(s)//160
    db=10*np.log10((s[:n*160].reshape(n,160)**2).mean(1)+1)
    thr=np.percentile(db,15)+8; low=np.concatenate([[0],(db<thr).astype(np.int8),[0]]); d=np.diff(low)
    a=np.where(d==1)[0]; b=np.where(d==-1)[0]; k=(b-a)>=25
    a=a[k]/100;b=b[k]/100
    speech=float(np.mean(db>=thr))*n/100
    return a,b,speech
def han(t): return max(1,sum(1 for c in t if '一'<=c<='鿿'))
def dp(items,a,b,dur,speech):
    L=np.array([han(i['text']) for i in items],float); n=len(L)
    mids=(a+b)/2; plen=np.minimum(b-a,2.0)
    # 首尾：第一个语音起点/最后语音终点
    t0=float(b[0]) if len(a) and a[0]<0.05 else 0.0
    t1=float(a[-1]) if len(b) and b[-1]>dur-0.05 else dur
    C=np.concatenate([[t0],mids[(mids>t0+0.3)&(mids<t1-0.3)],[t1]]); P=np.concatenate([[2.0],plen[(mids>t0+0.3)&(mids<t1-0.3)],[2.0]])
    rate=L.sum()/(t1-t0); cum=np.concatenate([[0],np.cumsum(L)])
    m=len(C); INF=1e18
    cost=np.full((n+1,m),INF); back=np.zeros((n+1,m),int); cost[0,0]=0
    for i in range(1,n+1):
        exp=t0+cum[i]/rate; lo=np.searchsorted(C,exp-max(30,0.25*(exp-t0))); hi=np.searchsorted(C,exp+max(30,0.25*(exp-t0)))
        if i==n: lo,hi=m-1,m
        prev=np.where(cost[i-1]<INF)[0]
        for j in range(max(lo,1),hi):
            d=C[j]-C[prev]; ok=d>0.3
            if not ok.any(): continue
            e=L[i-1]/rate
            c=cost[i-1,prev]+((d-e)/np.sqrt(e+1.0))**2 - 1.5*P[j]
            c[~ok]=INF; k=int(np.argmin(c)); cost[i,j]=c[k]; back[i,j]=prev[k]
    j=m-1; bounds=[]
    for i in range(n,0,-1): bounds.append(j); j=back[i,j]
    bounds=bounds[::-1]; starts=[C[0]]+[C[x] for x in bounds[:-1]]
    return [dict(k=it['k'],start=round(float(s),2),end=round(float(C[e]),2)) for it,s,e in zip(items,starts,bounds)]
