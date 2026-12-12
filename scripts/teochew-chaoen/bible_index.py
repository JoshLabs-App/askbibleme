# 和合本全文串 + 逐字定位（节号），繁→简字表（由 cuv-trad / cuv-simp 同节逐字对出）
import json,os,re
REPO=os.environ.get('ASKBIBLE_REPO') or os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..'))
S=json.load(open(REPO+'/data/bible/uploads/cuv-simp.json'))['books']
T=json.load(open(REPO+'/data/bible/uploads/cuv-trad.json'))['books']
def clean(t):
    t=re.sub(r'〔[^〕]*〕','',t); return re.sub(r'[「」『』“”"\'‘’\s]','',t)
def hanonly(t): return ''.join(c for c in t if '一'<=c<='鿿')
T2S={}
for b in S:
    for c in S[b]:
        for v in S[b][c]:
            a=hanonly(S[b][c][v]); t=hanonly(T.get(b,{}).get(c,{}).get(v,''))
            if len(a)==len(t):
                for x,y in zip(t,a):
                    if x!=y: T2S.setdefault(x,y)
def norm(t): return ''.join(T2S.get(c,c) for c in hanonly(t))
BOOKS=list(S)
TEXT=[];POS=[]  # 只含汉字的全文串，POS[i]=(book,ch,verse)
VSTART={}
for b in BOOKS:
    for c in sorted(S[b],key=int):
        for v in sorted(S[b][c],key=int):
            h=hanonly(clean(S[b][c][v])); VSTART[(b,int(c),int(v))]=len(TEXT)
            TEXT.extend(h); POS.extend([(b,int(c),int(v))]*len(h))
TEXT=''.join(TEXT)
IDX={}
for i in range(len(TEXT)-1): IDX.setdefault(TEXT[i:i+2],[]).append(i)
def locate(q,lo=0,hi=None,band=60):
    """q 归一化后用二字组投票：返回 (全文起点 offset, 票数)"""
    q=norm(q); hi=hi or len(TEXT); votes={}
    for j in range(len(q)-1):
        ps=IDX.get(q[j:j+2])
        if not ps or len(ps)>3000: continue
        for p in ps:
            if lo<=p<hi:
                k=(p-j)//band; votes[k]=votes.get(k,0)+1
    if not votes: return None,0
    k=max(votes,key=lambda k:votes[k]+0.5*votes.get(k-1,0)+0.5*votes.get(k+1,0))
    return k*band,votes[k]+votes.get(k-1,0)+votes.get(k+1,0)
