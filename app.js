'use strict';
const $=id=>document.getElementById(id), paper=$('paper'), desk=$('desk'), modal=$('modal'), version='4.1-D1.7';
const storeName='rakugaki-workshop-pages-v1';
const guideLinks='<div class="guide-links"><a href="./guide.html#how" target="_blank" rel="noopener noreferrer">参加手順</a><a href="./guide.html#privacy" target="_blank" rel="noopener noreferrer">作品の扱い</a><a href="./guide.html#withdraw" target="_blank" rel="noopener noreferrer">同意の撤回</a></div>';
const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
const palette='172632 FFFFFF B2C6D8 58637B EF5967 A6364F FFAE62 FFE682 71D594 308B64 4FBCE8 6456A7'.split(' ');
const names=['ペン','消しゴム','塗りつぶし','スポイト','移動'],keys=['pen','eraser','fill','picker','pan'];
const icons=['M4 16L16 4L20 8L8 20L3 21Z M13 7L17 11','M3 13L13 3L21 11L12 20H10Z M7 9L15 17M11 20H22','M2 13L11 4L20 13L11 22Z M5 2L13 10 M3 13H19 M21 16V19','M5 16L14 7L17 10L8 19L3 21Z M12 5L19 12M16 7L20 3L22 5L18 9','M12 2V22M2 12H22M8 6L12 2L16 6M8 18L12 22L16 18M6 8L2 12L6 16M18 8L22 12L18 16'];
function fox(c){
 const art=['.##..........##.','.#+#........#+#.','.#++########++#.','.#++++++++++++#.','.#+++*++++*+++#.','#++++++++++++++#','#+++##++++##+++#','#+++##++++##+++#','#**++++++++++**#','.#****+##+****#.','..#**********#..','...##########...','....#rrr#rr#....','.....###.##.....'];
 c.width=16;c.height=14;let ctx=c.getContext('2d');
 art.forEach((s,y)=>[...s].forEach((v,x)=>{if(v!='.'){ctx.fillStyle={'#':'#101c33','+':'#ffae62','*':'#fff9e8',r:'#ef5967'}[v];ctx.fillRect(x,y,1,1)}}))
}
fox(document.querySelector('.fox'));
function button(parent,text,fn,cls=''){
 const b=document.createElement('button');b.textContent=text;b.onclick=fn;b.className=cls;parent.append(b);return b
}
let db,participant=id(),work,art,tool=0,ink='#ef5967',widths=[3,9],grid=true,zoom=1,dx=0,dy=0,rect,undo=[],redo=[],toastTimer,seq=0;
const memory=new Map(),device=/iPhone|Android.*Mobile/i.test(navigator.userAgent)?'phone':navigator.maxTouchPoints>1?'tablet-or-touch':'computer';
function notify(s){$('notice').textContent=s;$('notice').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('notice').hidden=true,3000)}
function dialog(body,close=true){
 $('inside').innerHTML=body+(close?'<div class=bar><button id=closeBtn>閉じる</button></div>':'')+guideLinks;
 if(close)$('closeBtn').onclick=()=>modal.close();
 modal.oncancel=e=>{if(!close)e.preventDefault()};
 if(!modal.open)modal.showModal();modal.scrollTop=0;
}
const isId=v=>typeof v==='string'&&/^[0-9a-f]{32}$/.test(v);
const eligible=w=>w.finished===true&&w.consent===true&&w.consentVersion===version;
const bounded=v=>Number.isSafeInteger(v)&&v>=0;
const answersOK=(obj,ks)=>obj&&typeof obj==='object'&&Object.keys(obj).length===ks.length&&ks.every(k=>typeof obj[k]==='string'&&obj[k].length<=(k==='comment'?300:80));
function validWork(w,key){
 if(!w||!isId(key)||w.id!==key||![32,64,128].includes(w.n)||!bounded(w.ms)||!bounded(w.order)||
    !['computer','tablet-or-touch','phone'].includes(w.device)||typeof w.finished!=='boolean'||typeof w.consent!=='boolean')return false;
 const a=w.art;
 if(!a||!Array.isArray(a.layers)||a.layers.length<1||a.layers.length>6||!bounded(a.active)||a.active>=a.layers.length||!bounded(a.next))return false;
 if(!a.layers.every(l=>l&&bounded(l.num)&&l.num<a.next&&typeof l.show==='boolean'&&l.data instanceof Uint32Array&&l.data.length===w.n*w.n&&l.data.byteOffset===0&&l.data.buffer.byteLength===w.n*w.n*4))return false;
 if(!w.uses||Object.getPrototypeOf(w.uses)!==Object.prototype||!Object.entries(w.uses).every(([k,v])=>[...keys,'pinch'].includes(k)&&bounded(v)))return false;
 if(w.format===undefined){
  if(w.reference!==undefined||w.referenceUsed!==undefined||w.consentVersion===version)return false;
  if(w.finished||w.intent||w.feedback){
   if(!answersOK(w.intent,['name','motif','attack','ability'])||!answersOK(w.feedback,['experience','usability','comment']))return false;
   // Retain free text locally. Never infer choices from old prose or carry consent forward.
   w.previous={ability:w.intent.ability,experience:w.feedback.experience,usability:w.feedback.usability};
   w.intent.ability=[];w.intent.abilityCatalog="survey-v2";w.intent.abilityDetails=[];w.feedback.experience=w.feedback.usability=null
  }
  w.consent=false;delete w.consentVersion;
  w.format=version;w.referenceUsed=false;w.reference=null
 }
 if(!WorkshopSurvey.migrate(w))return false;
 if(w.previous&&!answersOK(w.previous,['ability','experience','usability']))return false;
 if(w.format!==version||typeof w.referenceUsed!=='boolean'||(w.reference!==null&&(!w.referenceUsed||!Underlay.validMeta(w.reference))))return false;
 return WorkshopSurvey.valid(w)
}
let ignored=0;
function storage(){
 return new Promise((ok,no)=>{
 const r=indexedDB.open(storeName,1);
 r.onupgradeneeded=()=>r.result.createObjectStore('works');
 r.onerror=()=>no(r.error);r.onsuccess=()=>{
 db=r.result;const tx=db.transaction('works','readwrite'),s=tx.objectStore('works'),read=s.openCursor();
 let last,known=false;const restored=[];
 read.onsuccess=()=>{const cur=read.result;if(!cur){
 restored.sort((a,b)=>a.order-b.order).forEach(w=>{
 if(!known||!eligible(w)){w.consent=false;delete w.consentVersion}
 memory.set(w.id,w)
 });
 s.put(participant,'pid');return}
 if(cur.key==='pid'){if(isId(cur.value)){participant=cur.value;known=true}}
 else if(cur.key==='last')last=cur.value;
 else if(typeof cur.key==='string'&&cur.key.startsWith('ref:')){cur.continue();return}
 else if(validWork(cur.value,cur.key))restored.push(cur.value);
 else ignored++;
 cur.continue()};
 tx.oncomplete=()=>ok(last);tx.onabort=no;
 }})
}
function persist(remove,other){
 const tag=++seq;
 if(remove){memory.delete(remove);Underlay.forget(remove)}
 if(work){work.art=art;memory.set(work.id,work)}
 return new Promise(resolve=>{
 const fail=()=>{if(tag===seq)$('state').textContent='保存できません • 閉じる前に確認';resolve(false)};
 if(!db)return fail();
 let tx;
 try{
 tx=db.transaction('works','readwrite');const s=tx.objectStore('works');
 const finishReference=Underlay.save(s,work,remove);
 if(remove)s.delete(remove);
 if(other&&other!==work)s.put(other,other.id);
 if(work){s.put(work,work.id);s.put(work.id,'last')}else s.delete('last');
 $('state').textContent='保存中…';
 tx.oncomplete=()=>{finishReference();if(tag===seq)$('state').textContent=work?.finished?'✓ 完成作品を保存済み':'✓ 下描きを自動保存';resolve(true)};
 tx.onabort=fail;
 }catch{try{tx?.abort()}catch{}fail()}
 })
}
const layer=(n,num)=>({num,show:true,data:new Uint32Array(n*n)});
function openWork(w){
 work=w;art=w.art;undo=[];redo=[];zoom=1;dx=dy=0;
 $('right').classList.remove('open');modal.close();select(0);refresh();Underlay.restore(w,db);persist()
}
function create(n){
 const order=1+[...memory.values()].reduce((max,w)=>Math.max(max,w.order||0),0);
 openWork({id:id(),order,n,device,ms:0,uses:{},format:version,reference:null,referenceUsed:false,finished:false,consent:false,art:{layers:[layer(n,1)],active:0,next:2}})
}
function intro(){
 dialog('<div class=intro><canvas class=fox></canvas><h2>きみのラクガキを描こう！</h2>キャラ工房　体験版</div><p>指やマウスで描き、２本指で拡大・移動。色や道具はいつでも切り替えられます。作品はこのブラウザに保存されます。</p><p>協力は任意です。同意して自分で共有した作品は、外部AIへの画像送信を伴う認識評価とゲーム改善に使用します。自動送信はありません。個人情報や他人の作品は入れないでください。未成年の方は共有を控えてください。</p><div class=bar><button class=gold id=start>紙のサイズを選ぶ</button></div>',false);
 fox(modal.querySelector('canvas'));$('start').onclick=sizes;
 modal.querySelector('p').append(' 上の「下絵」から自分の画像を読み込めます。')
}
function sizes(){
 dialog('<h2>どの紙に描く？</h2><p>32 はざっくり、64 はほどよく、128 は細かく描けます。あとからサイズ変更はできません。</p><div class=bar id=sizes></div><div class=bar><button id=theme>お題をひとつ見る</button></div><p class=intro id=idea>自由に描いてもOK！</p>',!!work);
 for(let n of [32,64,128])button($('sizes'),n+' × '+n,()=>create(n),n===64?'gold':'');
 $('theme').onclick=()=>$('idea').textContent=['空を旅するどうぶつ','動き出した文房具','森の小さな守り手','海の底のロボット','ふしぎな形のおばけ'][Math.floor(Math.random()*5)]
}
function select(t){
 tool=t;[...$('tools').children].forEach((b,i)=>b.classList.toggle('on',i===t));
 $('brush').disabled=t>1;$('brush').value=widths[t]||widths[0];$('px').value=$('brush').value+'px';
 desk.style.cursor=t===4?'grab':'crosshair';$('cursor').style.display='none'
}
names.forEach((s,i)=>{let b=button($('tools'),s,()=>select(i));b.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="'+icons[i]+'"/></svg>')});
function color(c){
 ink=c.toLowerCase();$('ink').value=ink;$('hex').textContent=ink.toUpperCase();
 [...$('colors').children].forEach((b,i)=>b.classList.toggle('chosen',ink==='#'+palette[i].toLowerCase()));
 if(tool!==2)select(0)
}
palette.forEach(c=>{const b=button($('colors'),'',()=>color('#'+c));b.style.background='#'+c;b.setAttribute('aria-label','#'+c)});
color(ink);$('ink').oninput=e=>color(e.target.value);
$('brush').oninput=e=>{if(tool<2)widths[tool]=+e.target.value;$('px').value=e.target.value+'px'};
function merged(a=art){
 const data=new Uint32Array(a.layers[0].data.length);
 for(const l of a.layers)if(l.show)for(let i=0;i<data.length;i++)if(l.data[i])data[i]=l.data[i];
 return data
}
function paint(c,data){
 const n=Math.sqrt(data.length);if(c.width!==n||c.height!==n)c.width=c.height=n;
 c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data.buffer),n,n),0,0);return c
}
function render(){const data=merged();paint(paper,data);paint($('preview'),data)}
function position(){
 if(!work)return;
 const w=desk.clientWidth,h=desk.clientHeight,s=Math.round(Math.max(1,Math.min(w,h)-14)*zoom);
 const bound=(x,m)=>Math.sign(x)*Math.min(Math.abs(x),Math.max(0,(s-m)/2+7));
 dx=bound(dx,w);dy=bound(dy,h);
 rect={x:Math.round((w-s)/2+dx),y:Math.round((h-s)/2+dy),s};
 for(const el of [$('backboard'),paper,$('lines')])Object.assign(el.style,{left:rect.x+'px',top:rect.y+'px',width:s+'px',height:s+'px'});
 $('lines').hidden=!grid||s/work.n<5;$('lines').style.backgroundSize=(100/work.n)+'% '+(100/work.n)+'%';
 $('grid').classList.toggle('on',grid);$('fit').textContent=Math.round(zoom*100)+'%';
}
new ResizeObserver(position).observe(desk);
function refresh(){
 if(!work)return;
 render();position();$('size').textContent=work.n+' × '+work.n;
 const ls=art.layers;$('layers').replaceChildren();
 for(let i=ls.length-1;i>=0;i--){
 const l=ls[i],r=document.createElement('div');r.className='row';$('layers').append(r);
 const b=button(r,'層 '+l.num,()=>{art.active=i;refresh();persist()},'pick'+(art.active===i?' on':''));
 const c=paint(document.createElement('canvas'),l.data);c.className='tile';b.prepend(c);
 button(r,l.show?'表示':'非表示',()=>edit(()=>l.show=!l.show),l.show?'':'gold')
 }
 $('up').disabled=art.active===ls.length-1;$('down').disabled=!art.active;$('add').disabled=ls.length>=6;$('del').disabled=ls.length===1;
 $('undo').disabled=!undo.length;$('redo').disabled=!redo.length;
 $('mobileLayer').textContent='層 '+ls[art.active].num;
 $('tip').textContent=ls[art.active].show?'２本指かホイールで拡大 ・ 移動で紙をドラッグ':'この層は非表示です';
}
function changed(){work.finished=work.consent=false;delete work.consentVersion;refresh();return persist()}
function commit(old){undo.push(old);if(undo.length>24)undo.shift();redo=[];changed()}
function edit(fn){if(!work||points.size)return;const old=structuredClone(art);fn();commit(old)}
function historyStep(src,dst){if(src.length&&!points.size){dst.push(art);art=src.pop();changed()}}
$('undo').onclick=()=>historyStep(undo,redo);$('redo').onclick=()=>historyStep(redo,undo);
$('add').onclick=()=>edit(()=>art.layers.splice(++art.active,0,layer(work.n,art.next++)));
$('del').onclick=()=>{if(confirm('この層を削除しますか？'))edit(()=>{art.layers.splice(art.active,1);art.active=Math.max(0,art.active-1)})};
for(const [key,d] of [['up',1],['down',-1]])$(key).onclick=()=>edit(()=>{const l=art.layers.splice(art.active,1)[0];art.active+=d;art.layers.splice(art.active,0,l)});
$('mobileLayer').onclick=()=>$('right').classList.toggle('open');
$('refButton').onclick=$('refLayer').onclick=()=>{
 if(!work||points.size)return;
 $('right').classList.remove('open');Underlay.edit(work,dialog,async()=>{
  if(!await changed())alert('下絵の変更を端末に保存できませんでした。再度開くと以前の下絵が残る場合があります。')
 })
};
function packed(){return new Uint32Array(new Uint8Array([...ink.slice(1).match(/../g).map(x=>parseInt(x,16)),255]).buffer)[0]}
function fill(x,y){
 const n=work.n,p=art.layers[art.active].data,index=y*n+x,src=p[index],dest=packed();
 if(src===dest)return;
 const q=[];function push(i){if(p[i]===src){p[i]=dest;q.push(i)}}push(index);
 while(q.length){const i=q.pop();if(i%n)push(i-1);if(i%n<n-1)push(i+1);if(i>=n)push(i-n);if(i<n*(n-1))push(i+n)}
}
function stroke(x,y,X,Y){
 const n=work.n,p=art.layers[art.active].data,w=widths[tool],off=(w-1)>>1,v=tool===1?0:packed();
 const a=Math.abs(X-x),b=-Math.abs(Y-y),sx=x<X?1:-1,sy=y<Y?1:-1;let err=a+b;
 while(true){
 for(let j=0;j<w;j++)for(let i=0;i<w;i++){
 const u=x+i-off,t=y+j-off;
 if(u>=0&&t>=0&&u<n&&t<n&&(w<4||(2*i-w+1)**2+(2*j-w+1)**2<=w*w))p[t*n+u]=v
 }
 if(x===X&&y===Y)break;
 const e=2*err;if(e>=b){err+=b;x+=sx}if(e<=a){err+=a;y+=sy}
 }
}

const points=new Map();
let active=null,pinch=null,ignore=false;
const local=e=>{const r=desk.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
function pixel(p){return [Math.floor((p[0]-rect.x)*work.n/rect.s),Math.floor((p[1]-rect.y)*work.n/rect.s)]}
function inside(p){return p.every(v=>v>=0&&v<work.n)}
function zoomAt(z,from=[desk.clientWidth/2,desk.clientHeight/2],to=from){
 const next=Math.min(16,Math.max(1,z)),ratio=next/zoom;
 dx=to[0]-desk.clientWidth/2-(from[0]-desk.clientWidth/2-dx)*ratio;
 dy=to[1]-desk.clientHeight/2-(from[1]-desk.clientHeight/2-dy)*ratio;
 zoom=next;position()
}
$('grid').onclick=()=>{grid=!grid;position()};$('minus').onclick=()=>zoomAt(zoom/1.5);$('plus').onclick=()=>zoomAt(zoom*1.5);
$('fit').onclick=()=>{zoom=1;dx=dy=0;position()};
desk.onwheel=e=>{e.preventDefault();if(work&&!points.size)zoomAt(zoom*(e.deltaY<0?1.2:1/1.2),local(e))};
function pair(){
 const [[x,y],[u,v]]=points.values();return {mid:[(x+u)/2,(y+v)/2],dist:Math.max(1,Math.hypot(x-u,y-v))}
}
function sample([x,y]){
 const i=y*work.n+x,p=merged(),b=new Uint8Array(p.buffer,i*4,4);
 if(b[3]){ink='#'+Array.from(b.slice(0,3),x=>x.toString(16).padStart(2,'0')).join('');$('ink').value=ink}
}
function finish(cancel=false){
 if(!active)return;
 const {old,start,t,original}=active;active=null;
 if(cancel){if(old){art=old;render()}if(t===3)color(original);return}
 const k=keys[t];work.uses[k]=(work.uses[k]||0)+1;
 if(t===3)color(ink);
 if(old){work.ms+=Math.round(performance.now()-start);commit(old)}else persist()
}
desk.onpointerdown=e=>{
 if(!work||e.button!==0)return;
 if($('right').classList.contains('open')){$('right').classList.remove('open');return}
 const p=local(e);points.set(e.pointerId,p);desk.setPointerCapture(e.pointerId);
 if(points.size>=2){finish(true);pinch=pair();ignore=true;return}
 if(ignore)return;
 const xy=pixel(p);
 if(tool!==4&&!inside(xy))return;
 if(tool<3&&!art.layers[art.active].show){notify('非表示の層は描けません');return}
 active={old:tool<3?structuredClone(art):null,t:tool,start:performance.now(),last:xy,original:ink};
 if(tool===3)sample(xy);
 if(tool===2)fill(...xy);
 if(tool<2)stroke(...xy,...xy);
 if(tool<3)render()
};
function move(e){
 if(!work)return;
 const p=local(e),xy=pixel(p);
 if(e.pointerType==='mouse'&&tool<2&&inside(xy)){
 const w=widths[tool],u=rect.s/work.n,off=(w-1)>>1;
 Object.assign($('cursor').style,{display:'block',left:rect.x+(xy[0]-off)*u+'px',top:rect.y+(xy[1]-off)*u+'px',width:w*u+'px',height:w*u+'px',borderRadius:w>3?'50%':'0'})
 }else $('cursor').style.display='none';
 const prev=points.get(e.pointerId);if(!prev)return;
 points.set(e.pointerId,p);
 if(points.size>=2){const b=pair();zoomAt(zoom*b.dist/pinch.dist,pinch.mid,b.mid);pinch=b;return}
 if(!active||ignore)return;
 if(active.t===4){dx+=p[0]-prev[0];dy+=p[1]-prev[1];position();return}
 if(active.t===3&&inside(xy))sample(xy);
 if(active.t<2){
 if(!inside(xy)){active.last=null;return}
 stroke(...(active.last||xy),...xy);active.last=xy
 }
}
desk.onpointermove=e=>{
 const list=e.getCoalescedEvents?.()||[];
 for(const ev of list)move(ev);move(e);if(active?.t<2)render()
};
desk.onpointerleave=()=>$('cursor').style.display='none';
desk.onpointerup=desk.onpointercancel=desk.onlostpointercapture=e=>{
 if(!points.has(e.pointerId))return;
 if(e.type==='pointerup'&&active)move(e);
 points.delete(e.pointerId);
 if(points.size>=2)pinch=pair();
 if(!points.size){if(ignore){work.uses.pinch=(work.uses.pinch||0)+1;persist()}ignore=false;finish(e.type==='pointercancel')}
};
desk.oncontextmenu=e=>e.preventDefault();
function endInput(){finish();points.clear();ignore=false}
document.addEventListener('visibilitychange',()=>{if(document.hidden)endInput()});
window.addEventListener('pagehide',endInput);
document.addEventListener('pointerdown',e=>{if(points.size&&!desk.contains(e.target))endInput()},true);
document.onkeydown=e=>{
 if(!work||modal.open)return;
 if((e.ctrlKey||e.metaKey)&&['z','y'].includes(e.key.toLowerCase())){
 e.preventDefault();$(e.shiftKey||e.key==='y'?'redo':'undo').click()}
};
const encoder=new TextEncoder();
const crcTable=Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=(i>>>1)^((i&1)?0xedb88320:0);return i});
function crc(bytes){let c=-1;for(const b of bytes)c=(c>>>8)^crcTable[(c^b)&255];return (c^-1)>>>0}
function zip(entries){
 let offset=0;const parts=[],dir=[];
 const b2=x=>[x&255,(x>>>8)&255],b4=x=>[...b2(x),...b2(x>>>16)];
 for(const [path,body] of entries){
 const file=encoder.encode('Rakugaki-Workshop-Export/'+path);
 const info=[20,0,0,8,0,0,0,0,33,0,...b4(crc(body)),...b4(body.length),...b4(body.length),...b2(file.length),0,0];
 const h=Uint8Array.from([80,75,3,4,...info,...file]);
 parts.push(h,body);dir.push(Uint8Array.from([80,75,1,2,20,0,...info,...Array(10).fill(0),...b4(offset),...file]));
 offset+=h.length+body.length;
 }
 return new Blob([...parts,...dir,Uint8Array.from([80,75,5,6,0,0,0,0,...b2(dir.length),...b2(dir.length),...b4(dir.reduce((n,a)=>n+a.length,0)),...b4(offset),0,0])],{type:'application/zip'})
}
function pngBytes(w){
 const c=paint(document.createElement('canvas'),merged(w.art));
 return Uint8Array.from(atob(c.toDataURL('image/png').split(',')[1]),v=>v.charCodeAt(0))
}
function download(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
function individual(w){download(new Blob([pngBytes(w)],{type:'image/png'}),'character_'+w.id+'.png')}
$('png').onclick=$('mobilePNG').onclick=()=>individual(work);
function pack(){
 const entries=[],manifest={version,participantId:participant,works:[]},feedback=[];
 const put=(path,obj)=>entries.push([path,encoder.encode(JSON.stringify(obj,null,2))]);
 for(const w of memory.values()){
 if(!eligible(w))continue;
 if(!validWork(w,w.id)||!merged(w.art).some(Boolean))throw Error('作品を確認できません。該当の作品を共有対象から外してください。');
 const key='character_'+String(manifest.works.length+1).padStart(3,'0');
 const item={id:w.id,image:'images/'+key+'.png',metadata:'metadata/'+key+'.json'};
 manifest.works.push(item);entries.push([item.image,pngBytes(w)]);
 put(item.metadata,{version,participantId:participant,id:w.id,resolution:w.n,drawingMs:w.ms,device:w.device,tools:w.uses,referenceUsed:w.referenceUsed,consent:true,consentVersion:w.consentVersion,origin:'human_workshop',authorIntent:w.intent});
 feedback.push({id:w.id,...w.feedback})
 }
 if(!manifest.works.length)throw Error('同意済みの完成作品がありません');
 put('manifest.json',manifest);put('feedback.json',feedback);return zip(entries)
}
const zipName='Rakugaki-Workshop-Export.zip';
function exportAll(){try{download(pack(),zipName)}catch(e){alert(e.message)}}
async function shareZip(){
 try{
 const files=[new File([pack()],zipName,{type:'application/zip'})];
 if(!navigator.canShare?.({files}))throw Error();
 await navigator.share({files})
 }catch(e){if(e.name!=='AbortError')alert('この端末では直接共有できません。「一括ZIP保存」から保存し、ファイルを選んで送ってください。')}
}
function library(){
 dialog('<h2>作品帳</h2><p>PNGは絵だけ、ZIPには「共有対象」の全作品と回答が入ります。送る前に内容と宛先を確認してください。</p><div id=list></div><div class=bar><button id=batch class=gold></button><button id=again>新規</button></div><p>保存後にファイルから送れます。依頼者から利用条件の案内を受けた方だけ、非公開の宛先へ送ってください。</p>');
 let count=0;
 for(const w of [...memory.values()].reverse()){
 const r=document.createElement('div');r.className='row';$('list').append(r);
 const c=paint(document.createElement('canvas'),merged(w.art));c.className='tile';r.append(c);
 const label=document.createElement('span');label.textContent=(w.intent?.name||'無題')+' · '+w.n+'px '+(w.finished?eligible(w)?'共有対象':'完成':'下描き');r.append(label);
 if(w.referenceUsed)label.append(' ・ 下絵使用');
 const detail=document.createElement('details'),head=document.createElement('summary'),code=document.createElement('code');
 head.textContent='作品ID';code.className='identity';code.textContent=w.id;detail.append(head,code);label.append(detail);
 button(r,'開く',()=>openWork(w));button(r,'PNG',()=>individual(w));
 if(eligible(w)){count++;button(r,'対象外にする',async()=>{
 w.consent=false;delete w.consentVersion;library();
 if(!await persist(null,w))alert('今回のZIPから除外しました。端末への変更保存に失敗したため、再度開くときに対象を確認してください。')
 })}
 button(r,'削除',()=>{if(!confirm('端末からこの作品を削除しますか？ 元に戻せません。'))return;
 if(work===w){work=null;Underlay.clear()}
 persist(w.id).then(ok=>{if(!ok)alert('端末からの削除を確認できません。再度開いたときに確認してください。')});if(!work&&memory.size)openWork(memory.values().next().value);
 if(memory.size)library();else sizes()})
 }
 $('batch').textContent='一括ZIP保存（'+count+'件）';$('batch').disabled=!count;$('batch').onclick=exportAll;$('again').onclick=sizes
 if(count&&navigator.share&&navigator.canShare?.({files:[new File([''],zipName,{type:'application/zip'})]})){
 const b=button($('batch').parentElement,'ZIPを共有',shareZip);b.id='shareZip'
 }
}
$('library').onclick=library;$('newArt').onclick=sizes;
$('help').onclick=()=>dialog('<h2>描き方</h2><p>ペン・消しゴムは1〜25px。バケツは同じ層のつながった色を置き換えます。スポイトで色を拾うとペンに戻ります。四角い色見本から自由な色も選べます。</p><p>２本指で拡大・移動。PCはホイールと移動ツール。倍率を押すと全体に戻ります。細かい格子は拡大すると現れます。</p><p>上の層が手前です。スマホは「層」を押して操作。↶で戻す、↷でやり直し。描き直すと共有対象から外れます。</p><p>作品はこのブラウザだけに保存されます。サイトデータの消去に注意。完成したら作品帳から保存してください。自動送信はありません。</p>');
$('done').onclick=()=>{
 if(!merged().some(Boolean))return notify(work.reference?'下絵の上に自分の絵を描いてね':'表示中の層に絵を描いてね');
 dialog('<h2>どんな子が生まれた？</h2><p>すべて任意です。個人情報は入力しないでください。</p><div id=fields></div><p id=usage></p><p>ZIPには匿名ID、絵、描画時間、端末区分、道具の使用回数、下絵の使用有無と回答が入ります。下絵の画像は入りません。他人の作品を写した絵や個人情報を含む絵は提出しないでください。未成年の方は端末保存だけにしてください。</p><label><input type=checkbox id=agree> 成人で、共有した画像を外部AIへ送信して認識を評価し、作品・回答をゲーム改善に使うことに同意します。</label><div class=bar><button class=gold id=save>作品を端末に保存</button></div>');
 if(work.previous){
  const old=document.createElement('details'),summary=document.createElement('summary');
  summary.textContent='旧版の自由回答（この端末でのみ表示）';old.append(summary);
  for(const [k,label] of Object.entries({ability:'特殊能力',experience:'経験',usability:'使いやすさ'})){
   const p=document.createElement('p');p.textContent=label+'　'+(work.previous[k]||'未回答');old.append(p)
  }
  $('fields').before(old)
 }
 if(work.previous15){
  const old=document.createElement('details'),head=document.createElement('summary'),text=document.createElement('p');
  head.textContent='旧15種の回答（端末内のみ）';
  text.textContent='旧ID　'+(work.previous15.join('、')||'未回答')+'。新しい一覧への変換はしていません。';
  old.append(head,text);$('fields').before(old)
 }
 WorkshopSurvey.mount($('fields'),work);
 $('usage').textContent=work.referenceUsed?'下絵を使用した作品です。':'下絵を使用していない作品です。';
 $('agree').checked=false;
 if(eligible(work))$('agree').parentElement.before('今回チェックせず保存すると共有対象から外れます。');
 $('save').onclick=async()=>{
 $('save').disabled=true;
 const response=WorkshopSurvey.read($('fields'));
 if(!WorkshopSurvey.valid({...response,finished:true})){
  $('save').disabled=false;alert('入力内容を確認してください。');return
 }
 Object.assign(work,response);
 work.consent=$('agree').checked;work.consentVersion=work.consent?version:null;work.finished=true;
 const current=$('save'),saved=await persist();
 if(!modal.open||current!==$('save'))return;
 dialog((saved?'<h2>作品帳に追加！</h2>':'<h2>端末に保存できません</h2><p class=status-warning>この画面を閉じる前に作品を出力してください。</p>')+'<p>'+(work.consent?'ZIPの共有対象です。まだ送信されていません。':'評価用ZIPには含まれません。')+'</p><div class=bar id=next></div>');
 button($('next'),'次を描く',sizes,'gold');button($('next'),'作品帳・ZIP',library);button($('next'),'PNG',()=>individual(work))
 }
};
async function boot(){
 let last;
 try{last=await storage()}catch{db=null;alert('このブラウザでは自動保存できません。閉じる前にPNGやZIPを保存してください。')}
 if(ignored)alert('読み込めない作品がありました。該当作品は変更せず、表示と共有から除外しました。');
 if(memory.has(last))openWork(memory.get(last));else if(memory.size)openWork(memory.values().next().value);else intro()
}
// One editor per origin avoids exporting stale consent from a second tab.
dialog('<h2>作品帳を確認中…</h2>',false);
if(navigator.locks&&location.protocol!=='file:'){
 navigator.locks.request(storeName,{ifAvailable:true},async lock=>{
 if(!lock){
 dialog('<h2>ほかのタブで編集中です</h2><p>同じ作品を守るため、先に開いた工房を閉じてください。</p><button id=retry>もう一度開く</button>',false);
 $('retry').onclick=()=>location.reload();return
 }
 const closed=new Promise(resolve=>window.addEventListener('pagehide',()=>resolve(),{once:true}));
 await boot();await closed
 });
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
}else boot();
