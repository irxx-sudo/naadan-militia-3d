export function consolePage(nonce: string, csrf?: string) {
  return `<!doctype html><meta charset=utf-8><meta name="viewport" content="width=device-width,initial-scale=1"><title>Junction · Developer</title>
<style nonce="${nonce}">
body{font:16px system-ui;color:#ecf6f8;background:#091924;margin:4% auto;padding:0 4%;max-width:1100px}
h2,summary,b{color:#ffc858}section,details{background:#132f40;padding:18px;margin:16px 0;border-radius:12px}
input,select,button{font:inherit;background:#082130;color:white;padding:8px;margin:4px;border:1px solid #50758a;border-radius:6px}
button,summary{cursor:pointer}button:hover{color:#ffc858}input[type=number]{width:85px}label{display:inline-block}
iframe{width:100%;aspect-ratio:16/9;border:0}output{display:block;color:#ffc858}#notice{position:sticky;top:0;background:#091924}
</style><h2>NAADAN MILITIA 3D · Developer</h2><output id="notice"></output>
${
  !csrf
    ? '<form><input aria-label="Password" type="password" id="password" autocomplete="current-password" required><button>Sign in</button></form>'
    : `<button id="logout">Log out</button><section><b>Server monitor</b><p id="metrics"></p><div id="rooms"></div>
<h3>Game management</h3><button id="maintenance"></button><input id="announcement" maxlength="120" placeholder="Announcement"><button id="announce">Broadcast</button></section>
<details><summary>Weapon balancing · Movement and jetpack · Bots · Aim assist</summary>
<p>Applies until restart. Finish active games before applying. Shotgun damage is per pellet. Difficulty runs from 0 to 2.</p>
<div id="tuning"></div><button id="apply">Apply balance</button></details>
<section><b>Private testing · Local simulation</b><div><input type="number" id="bots" min="0" max="7" value="3"><button id="sandbox">Start test match</button>
${['Health', 'Ammunition', 'Fuel', 'Hitboxes', 'Colliders', 'Camera', 'HideHUD'].map((k) => '<label><input type="checkbox" id="' + k + '">' + k + '</label>').join('')}
<p>Health, ammunition and fuel grant unlimited supplies. In free camera use WASD, Space and C.</p></div>
<h3>Audio debugger</h3><input type="range" id="steps" min="0" max="1" step=".05" value=".85">
<select id="sound">${['road', 'grass', 'concrete', 'water', 'wood', 'tile', 'floor', 'soil', 'fire0', 'fire1', 'fire2', 'fire3', 'fire4', 'fire7'].map((v) => '<option>' + v + '</option>').join('')}</select>
<button id="left">Preview left</button><button id="right">Preview right</button><output id="debug"></output>
<h3>Cinematic tools</h3><button id="hero">Preview character</button><button id="record">Record canvas</button><button id="stop">Save capture</button>
<iframe id="lab" allow="fullscreen" title="Private lab"></iframe></section>`
}
<script nonce="${nonce}">
const $=id=>document.getElementById(id),token='${csrf || ''}'
async function send(action,value,code,player){
 const start=performance.now(),r=await fetch(action==='login'?'/developer/login':'/developer',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':token},body:JSON.stringify(action==='login'?{password:value}:{action,value,code,player})})
 if(!r.ok){$('notice').textContent=r.status===429?'Try again in a minute':r.status===409?'Finish active matches first':'Access denied or action unavailable'
 if(r.status===403)location.reload();throw Error('Request rejected')}
 if(action==='logout'||action==='login'){location.reload();return}
 const s=await r.json()
 if(action==='lab')return s
 $('metrics').textContent='V'+s.version+' · '+s.rooms.length+' rooms · '+s.rooms.reduce((n,r)=>n+r.players.length,0)+' online · '+s.rooms.reduce((n,r)=>n+r.bots,0)+' bots · '+s.memory+' MB · '+Math.round(performance.now()-start)+' ms HTTP round trip'
 $('rooms').replaceChildren()
 for(const r of s.rooms){
 const row=document.createElement('div')
 row.textContent=r.code+' · '+r.phase+' · '+r.tick.toFixed(2)+' ms/tick '
 for(const [id,name] of [['','Close room'],...r.players]){
 const b=document.createElement('button');b.textContent=id?'Remove '+name:name
 b.onclick=()=>{if(confirm(b.textContent+'?'))send(id?'kick':'close',null,r.code,id)}
 row.append(b)}
 $('rooms').append(row)}
 $('maintenance').textContent=s.maintenance?'Resume joins':'Pause joins'
 $('maintenance').onclick=()=>send('maintenance',!s.maintenance)
 if(!$('tuning').children.length)for(const [key,val] of Object.entries(s.balance)){
 const el=document.createElement('input'),label=document.createElement('label')
 el.type='number';el.step='any';el.value=val;el.dataset.key=key;[el.min,el.max]=s.bounds[key]
 label.textContent=key;label.append(el);$('tuning').append(label)}
 if(action!=='status')$('notice').textContent='Saved · '+action
}
if(!token)document.querySelector('form').onsubmit=e=>{e.preventDefault();send('login',$('password').value);$('password').value=''}
else{
send('status');setInterval(()=>send('status'),5000)
$('logout').onclick=()=>send('logout')
$('announce').onclick=()=>send('announce',$('announcement').value)
$('apply').onclick=()=>send('balance',Object.fromEntries(Array.from(document.querySelectorAll('[data-key]'),el=>[el.dataset.key,+el.value])))
const frame=$('lab')
async function post(mode){
 const {balance}=await send('lab')
 const msg={mode,balance,bots:+$('bots').value,steps:+$('steps').value,sound:$('sound').value,...Object.fromEntries(Array.from(document.querySelectorAll('[type=checkbox]'),el=>[el.id,el.checked]))}
 frame.contentWindow.postMessage(msg,location.origin)
}
frame.src='/#developer-test'
onmessage=e=>{if(e.source===frame.contentWindow&&e.origin===location.origin&&e.data.audio)$('debug').textContent=e.data.audio}
for(const key of ['sandbox','hero','left','right'])$(key).onclick=()=>post(key)
for(const box of document.querySelectorAll('input[type=checkbox],#steps'))box.onchange=()=>post('update')
let rec
$('record').onclick=()=>{
 if(rec?.state==='recording')return
 const stream=frame.contentDocument.querySelector('#view').captureStream(30)
 rec=new MediaRecorder(stream)
 rec.ondataavailable=e=>{const a=document.createElement('a');a.href=URL.createObjectURL(e.data);a.download='junction.'+(e.data.type.includes('mp4')?'mp4':'webm');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);stream.getTracks().forEach(t=>t.stop())}
 rec.start()}
$('stop').onclick=()=>{if(rec?.state==='recording')rec.stop()}
}
</script>`
}
