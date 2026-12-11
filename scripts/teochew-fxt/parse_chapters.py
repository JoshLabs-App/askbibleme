import json,re,os,sys
F=os.path.expanduser('~/Desktop/APP/00AIMODEL/teochew-tts/fuxingtang')
books={b['id']:b for b in json.load(open(F+'/work/books.json'))}
vids=json.load(open(F+'/work/videos.json'))
CN='零一二三四五六七八九'
def cn2i(s):
    if s.isdigit(): return int(s)
    n=0;cur=0
    for c in s:
        if c=='百': n+=(cur or 1)*100;cur=0
        elif c=='十': n+=(cur or 1)*10;cur=0
        else: cur=CN.index(c)
    return n+cur
out={};report=[]
for bid,v in vids.items():
    info=json.load(open(f"{F}/work/info/{v['vid']}.info.json"))
    desc=info['description']; dur=info['duration']
    marks=[]
    for line in desc.splitlines():
        mm=re.match(r'\s*(\d+):(\d\d):(\d\d)\s*[-–—]+\s*(.*)',line) or re.match(r'\s*()(\d+):(\d\d)\s*[-–—]+\s*(.*)',line)
        if not mm: continue
        h,m_,s,rest=mm.groups(); t=int(h or 0)*3600+int(m_)*60+int(s)
        c=re.search(r'第\s*([0-9一二三四五六七八九十百]+)\s*(?:[-–—~]\s*[0-9]+\s*)?[章篇]',rest)
        if c: marks.append((cn2i(c.group(1)),t,line.strip()))
        elif '全卷' in rest or 'Full' in rest: pass
        elif not marks and ('第1' in rest or rest): marks.append((None,t,line.strip()))
    marks=[m for m in marks if m[0] is not None]
    nch=books[bid]['ch']
    chs=[m[0] for m in marks]
    issues=[]
    if chs!=list(range(1,nch+1)):
        missing=sorted(set(range(1,nch+1))-set(chs)); extra=[c for c in chs if c>nch]
        dup=sorted({c for c in chs if chs.count(c)>1})
        issues.append(f"章标记 {len(chs)}/{nch}" + (f" 缺{missing}" if missing else "") + (f" 多{extra}" if extra else "")+(f" 重复{dup}" if dup else ""))
    ts=[m[1] for m in marks]
    bad=[marks[i][0] for i in range(1,len(ts)) if ts[i]<=ts[i-1]]
    if bad: issues.append(f"时间非递增于第{bad}章")
    out[bid]=dict(vid=v['vid'],dur=dur,marks=[[c,t] for c,t,_ in marks],yt_chapters=len(info.get('chapters') or []))
    if issues: report.append(f"{bid} {books[bid]['name']}: "+'; '.join(issues))
json.dump(out,open(F+'/work/marks.json','w'),ensure_ascii=False)
print('\n'.join(report) or 'all ok'); print(len(out))
