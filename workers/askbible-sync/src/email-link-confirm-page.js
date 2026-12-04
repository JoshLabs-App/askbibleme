/**
 * 邮件「确认登录」按钮打开的页面：/v1/auth/confirm#t=<一次性码>（也挂在 /api/sync/v1/auth/confirm）
 * 自包含 HTML，移植自 Cabinet-X email-link-confirm-page.ts；只打开不点数字什么也不发生。
 */
const HTML = `<!doctype html>
<html lang="zh">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta name="robots" content="noindex">
<title>AskBible.me</title>
<style>
:root{color-scheme:light dark;--bg:#FAF6EE;--card:#FFFDF8;--ink:#2C241B;--muted:#5C5042;--line:#E6DCC8;--accent:#8A5A2B;--ok:#067647;--err:#B42318}
@media (prefers-color-scheme:dark){:root{--bg:#141619;--card:#1C1F24;--ink:#F1F3F5;--muted:#9CA3AF;--line:#2D323A;--accent:#D9A46A;--ok:#32D583;--err:#F97066}}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,-apple-system,sans-serif}
main{max-width:420px;margin:48px auto;padding:0 16px}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:24px;text-align:center}
h1{font-size:20px;margin:0 0 8px}p{margin:0 0 16px;color:var(--muted)}
.nums{display:flex;gap:12px;justify-content:center;margin:20px 0}
.nums button{width:84px;height:84px;border-radius:16px;border:1px solid var(--line);background:var(--bg);color:var(--ink);
font-size:34px;font-weight:700;cursor:pointer}
.nums button:active{border-color:var(--accent)}
.meta{font-size:14px}.ok{color:var(--ok)}.err{color:var(--err)}
</style>
</head>
<body><main><div class="card" id="box"><p id="msg"></p></div></main>
<script>
const en=!/^zh/i.test(navigator.language||'');
const T=en?{load:'Loading…',title:'Sign in to AskBible.me',pick:'Tap the number shown on the screen where you are signing in.',
from:'Requested from ',ok:'Signed in. Go back to the AskBible.me window — it continues automatically.',
wrong:'That number did not match, so this sign-in was cancelled. Start again from AskBible.me.',
gone:'This link has expired or was already used. Start again from AskBible.me.',done:'Already confirmed.',fail:'Something went wrong. Please try again.'}
:{load:'正在打开…',title:'登录 AskBible.me',pick:'点一下和你登录那个屏幕上一样的数字。',from:'发起登录：',
ok:'已确认。回到 AskBible.me 窗口，会自动登进。',wrong:'数字不对，这次登录已作废。请回到 AskBible.me 重新发起。',
gone:'这个链接已过期或已用过。请回到 AskBible.me 重新发起。',done:'已经确认过了。',fail:'出了点问题，请再试一次。'};
const box=document.getElementById('box');const msg=document.getElementById('msg');msg.textContent=T.load;
const hp=new URLSearchParams(location.hash.slice(1));const token=hp.get('t')||'';
const B={kandao:'看到 · 圣经世界',chadao:'查到',tingdao:'听到',tovcore:'诗歌 · TovCore',selah:'Selah'}[hp.get('app')||'']||'AskBible.me';for(const k in T)T[k]=T[k].split('AskBible.me').join(B);document.title=B;
history.replaceState(null,'',location.pathname);
const base=location.pathname.replace(/\\/confirm\\/?$/,'');
async function post(path,body){const r=await fetch(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
return r.json().catch(()=>({}))}
function say(text,cls){box.replaceChildren();const p=document.createElement('p');p.textContent=text;if(cls)p.className=cls;box.append(p)}
async function choose(n){const j=await post(base+'/link-confirm',{token,pick:n}).catch(()=>({}));
if(j.result==='ok')say(T.ok,'ok');else if(j.result==='wrong')say(T.wrong,'err');else if(j.result==='expired')say(T.gone,'err');else say(T.fail,'err')}
(async()=>{const j=await post(base+'/link-info',{token}).catch(()=>({}));
if(j.state==='done')return say(T.done,'ok');if(j.state!=='pending')return say(T.gone,'err');
box.replaceChildren();const h=document.createElement('h1');h.textContent=T.title;const p=document.createElement('p');p.textContent=T.pick;
const nums=document.createElement('div');nums.className='nums';
for(const n of j.choices){const b=document.createElement('button');b.type='button';b.textContent=String(n);
b.onclick=()=>{nums.querySelectorAll('button').forEach(x=>x.disabled=true);choose(n)};nums.append(b)}
const meta=document.createElement('p');meta.className='meta';
meta.textContent=j.email+' · '+T.from+(j.device||'—')+' · '+new Date(j.createdAt).toLocaleTimeString();
box.append(h,p,nums,meta)})();
</script>
</body></html>`;

export function renderEmailLinkConfirmPage() {
  return new Response(HTML, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "private, no-store",
      "referrer-policy": "no-referrer",
      "x-robots-tag": "noindex",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'",
    },
  });
}
