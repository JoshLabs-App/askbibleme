"""从原版图标字体导出 24×24 矢量路径（components/shell/original-icon-glyphs.ts 的来源）。
用法（需 fonttools，装在临时 venv 里即可）：
  python -I tools/export-original-icon-glyphs.py node_modules names.txt out.json
names.txt 每行一个图标名；输出 {"mdi": {...}, "mat": {...}}，只含字体里真有的名字。
"""
import sys,re,json
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
R,NAMES,OUT=sys.argv[1],sys.argv[2],sys.argv[3]
names=[l.strip() for l in open(NAMES) if l.strip()]
fmt=lambda v:('%.2f'%v).rstrip('0').rstrip('.')
def draw(f,g):
    gs=f.getGlyphSet(); upm=f['head'].unitsPerEm; asc=f['hhea'].ascent
    pen=SVGPathPen(gs,ntos=fmt); s=24/upm
    gs[g].draw(TransformPen(pen,(s,0,0,-s,0,asc*s))); return pen.getCommands(), (upm,asc)
# MDI
css=open(R+"/@mdi/font/css/materialdesignicons.css").read()
cmapcss={m.group(1):int(m.group(2),16) for m in re.finditer(r'\.mdi-([a-z0-9-]+)::before\s*\{\s*content:\s*"\\([0-9A-Fa-f]+)"',css)}
f=TTFont(R+"/@mdi/font/fonts/materialdesignicons-webfont.ttf"); cm=f.getBestCmap()
mdi={}
for n in names:
    k=n.replace('_','-')
    if k in cmapcss and k not in mdi: mdi[k]=draw(f,cm[cmapcss[k]])[0]
# Material Icons (filled) ligatures
f2=TTFont(R+"/material-icons/iconfont/material-icons.woff")
gsub=f2['GSUB'].table; rev={}
cmap=f2.getBestCmap(); ch2g={chr(c):g for c,g in cmap.items()}
ligs={}
for lk in gsub.LookupList.Lookup:
    for st in lk.SubTable:
        t=st if lk.LookupType==4 else (st.ExtSubTable if lk.LookupType==7 else None)
        if t is None or not hasattr(t,'ligatures'): continue
        for first,lst in t.ligatures.items():
            for L in lst: ligs[(first,)+tuple(L.Component)]=L.LigGlyph
mat={}
info=None
for n in names:
    k=n.replace('-','_')
    try: seq=tuple(ch2g[c] for c in k)
    except KeyError: continue
    if seq in ligs and k not in mat:
        mat[k],info=draw(f2,ligs[seq])
json.dump({"mdi":mdi,"mat":mat},open(OUT,"w"))
print(len(mdi),len(mat),info,file=sys.stderr)
