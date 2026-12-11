# 节边界与停顿的距离：每个边界找最近的低能量段(>=150ms)中点，输出距离
import json,sys,os,subprocess,glob
import numpy as np
udir,adir=sys.argv[1],sys.argv[2]; only=sys.argv[3:]
def energy(f):
    b=subprocess.run(['ffmpeg','-nostdin','-v','error','-i',f,'-f','s16le','-ac','1','-ar','16000','-'],capture_output=True).stdout
    x=np.frombuffer(b,np.int16).astype(np.float32); n=len(x)//160
    return 10*np.log10((x[:n*160].reshape(n,160)**2).mean(1)+1)  # 10ms
def pauses(e):
    thr=np.percentile(e,15)+8; low=e<thr; out=[];i=0
    while i<len(low):
        if low[i]:
            j=i
            while j<len(low) and low[j]: j+=1
            if j-i>=15: out.append(((i+j)/2/100,(j-i)/100))
            i=j
        else: i+=1
    return out
alld=[]
for f in sorted(glob.glob(os.path.join(adir,'*.json'))):
    if os.path.basename(f).startswith('_'): continue
    a=json.load(open(f,encoding='utf-8'))
    if only and not any(a['unit'].startswith(o) for o in only): continue
    P=np.array([p[0] for p in pauses(energy(os.path.join(udir,a['unit']+'.flac')))])
    vs=a['verses']
    for i in range(1,len(vs)):
        t=vs[i]['start']; d=float(np.min(np.abs(P-t))) if len(P) else 99
        alld.append((a['unit'],vs[i]['k'],round(d,2)))
d=np.array([x[2] for x in alld])
print(f"边界数 {len(d)}  中位距停顿 {np.median(d):.2f}s  ≤0.3s {np.mean(d<=0.3):.0%}  ≤0.7s {np.mean(d<=0.7):.0%}  >1.5s {np.sum(d>1.5)}")
json.dump(alld,open(os.path.join(adir,'_pause.json'),'w'),ensure_ascii=False)
