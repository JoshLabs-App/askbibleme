# Mac：rows.jsonl 对全本和合本 → 覆盖了哪些卷/章、缺哪些连续范围
import json,os
import bible_index as B
W=os.path.expanduser('~/Desktop/APP/00AIMODEL/teochew-tts/chaoen/work')
have={json.loads(l)['key'] for l in open(W+'/rows.jsonl',encoding='utf-8')}
ORDER=[f"{b}.{c}.{v}" for b in B.BOOKS for c in sorted(B.S[b],key=int) for v in sorted(B.S[b][c],key=int)]
gaps=[];cur=None
for k in ORDER:
    if k not in have:
        if cur is None: cur=[k,k,0]
        cur[1]=k; cur[2]+=1
    elif cur: gaps.append(cur); cur=None
if cur: gaps.append(cur)
big=[dict(first=a,last=b,verses=n) for a,b,n in gaps if n>=10]
small=[dict(first=a,last=b,verses=n) for a,b,n in gaps if n<10]
books={}
for b in B.BOOKS:
    tot=sum(len(B.S[b][c]) for c in B.S[b]); h=sum(1 for c in B.S[b] for v in B.S[b][c] if f"{b}.{c}.{v}" in have)
    chs=sum(1 for c in B.S[b] if all(f"{b}.{c}.{v}" in have for v in B.S[b][c]))
    books[b]=dict(verses=tot,have=h,full_chapters=chs,chapters=len(B.S[b]))
json.dump(dict(total=len(ORDER),have=len(have),missing_ranges=big,small_holes=small,books=books),open(W+'/coverage.json','w'),ensure_ascii=False,indent=1)
print('have',len(have),'/',len(ORDER))
for g in big: print('MISSING',g)
print('small holes',len(small),sum(g['verses'] for g in small))
print('full books',[b for b,x in books.items() if x['have']==x['verses']].__len__(),'none',[b for b,x in books.items() if x['have']==0])
