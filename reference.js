'use strict';
// The guide is stored separately from the six drawing planes and never sampled by the paint tools.
const Underlay=(()=>{
 const el=id=>document.getElementById(id);
 const suffix=id=>'ref:'+id;
 const pending=new Map();
 let current=null,generation=0;
 const finite=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
 const validMeta=m=>!!m&&Number.isInteger(m.width)&&Number.isInteger(m.height)&&
   finite(m.width,1,1024)&&finite(m.height,1,1024)&&finite(m.x,-4.5,4.5)&&finite(m.y,-4.5,4.5)&&
   finite(m.scale,10,800)&&finite(m.opacity,0,100)&&typeof m.visible==='boolean'&&typeof m.locked==='boolean';
 function inspect(buffer){
  const bytes=new Uint8Array(buffer),d=new DataView(buffer),len=bytes.length;
  const word=i=>String.fromCharCode(...bytes.subarray(i,i+4));
  const u16=i=>d.getUint16(i),u32=i=>d.getUint32(i),le=i=>d.getUint32(i,true);
  const stop=()=>{throw Error('PNG・JPEG・WebPの静止画を選んでください。')};
  const check=(type,w,h)=>{
   if(!w||!h)stop();
   if(Math.max(w,h)>8192||w*h>20000000)throw Error('長辺8,192px・2,000万画素以内の画像を選んでください。');
   return {type,w,h}
  };
  if(len<24)stop();
  if(u32(0)===0x89504e47&&u32(4)===0x0d0a1a0a&&word(12)==='IHDR'&&u32(8)===13){
   for(let i=8;i+12<=len;i+=12+u32(i)){
    if(word(i+4)==='acTL')stop();
    if(word(i+4)==='IEND'&&i+12===len)return check('image/png',u32(16),u32(20))
   }
  }else if(u16(0)===0xffd8){
   for(let i=2;i+4<=len;){
    if(bytes[i++]!==255)stop();
    while(bytes[i]===255)i++;
    const m=bytes[i++];if(m===0xda||m===0xd9||i+2>len)stop();
    const n=u16(i);if(n<2||i+n>len)stop();
    if([0xc0,0xc1,0xc2].includes(m)&&n>=8)return check('image/jpeg',u16(i+5),u16(i+3));
    i+=n
   }
  }else if(word(0)==='RIFF'&&word(8)==='WEBP'&&le(4)+8===len){
   let frame=null,canvas=null;
   for(let i=12;i+8<=len;){
    const chunk=word(i),n=le(i+4),start=i+8;
    if(start+n>len||chunk==='ANIM'||chunk==='ANMF')stop();
    if(chunk==='VP8X'){
     if(n!==10||bytes[start]&2||canvas)stop();
     canvas=check('image/webp',1+(le(start+4)&0xffffff),1+(le(start+6)>>>8))
    }
    if(chunk==='VP8 '||chunk==='VP8L'){
     if(frame)stop();
     if(chunk==='VP8 '&&n>=10)frame=check('image/webp',d.getUint16(start+6,true)&16383,d.getUint16(start+8,true)&16383);
     else if(chunk==='VP8L'&&n>=5&&bytes[start]===47){
      const v=le(start+1);frame=check('image/webp',1+(v&16383),1+((v>>>14)&16383))
     }else stop()
    }
    i=start+n+n%2
   }
   if(frame&&(!canvas||(canvas.w===frame.w&&canvas.h===frame.h)))return frame
  }
  stop()
 }
 async function decode(file){
  if(!file.size||file.size>12*1024*1024)throw Error('12 MiB以内の画像を選んでください。');
  const buffer=await file.arrayBuffer(),spec=inspect(buffer);
  if(file.type&&file.type!=='application/octet-stream'&&file.type!==spec.type)throw Error('画像の種類と内容が一致しません。');
  const url=URL.createObjectURL(new Blob([buffer],{type:spec.type}));
  try{
   const img=new Image();img.src=url;await img.decode();
   const w=img.naturalWidth,h=img.naturalHeight;
   if(!w||!h||w*h!==spec.w*spec.h||Math.max(w,h)!==Math.max(spec.w,spec.h))throw Error();
   const c=document.createElement('canvas'),ratio=Math.min(1,1024/Math.max(w,h));
   c.width=Math.max(1,Math.round(w*ratio));c.height=Math.max(1,Math.round(h*ratio));
   const ctx=c.getContext('2d');ctx.drawImage(img,0,0,c.width,c.height);
   const data=ctx.getImageData(0,0,c.width,c.height).data;
   if(!data.some((v,i)=>i%4===3&&v))throw Error();
   return {width:c.width,height:c.height,data}
  }catch{throw Error('画像を読み込めません。破損や全透明でないか確認してください。')}
  finally{URL.revokeObjectURL(url)}
 }
 function sourceOf(raw,m){
  if(!raw||raw.width!==m.width||raw.height!==m.height||!(raw.data instanceof Uint8ClampedArray)||
      raw.data.length!==4*m.width*m.height)return null;
  const c=document.createElement('canvas');c.width=m.width;c.height=m.height;
  c.getContext('2d').putImageData(new ImageData(raw.data,m.width,m.height),0,0);
  return c
 }
 function view(canvas,source,m,foreground){
  const ctx=canvas.getContext('2d'),s=canvas.width;
  ctx.clearRect(0,0,s,s);
  if(source&&m?.visible){
   const z=s*m.scale/100/Math.max(m.width,m.height);
   ctx.globalAlpha=m.opacity/100;ctx.imageSmoothingEnabled=true;
   ctx.drawImage(source,s*(.5+m.x)-m.width*z/2,s*(.5+m.y)-m.height*z/2,m.width*z,m.height*z);
   ctx.globalAlpha=1
  }
  if(foreground){ctx.imageSmoothingEnabled=false;ctx.drawImage(foreground,0,0,s,s)}
 }
 function paintWork(w){
  const m=w.reference,c=el('reference');
  c.hidden=!m?.visible||!current;
  view(c,current,m);
  el('refButton').classList.toggle('hasRef',!!m);
  el('refLayer').textContent=m?'下絵　'+(!current?'復元不可':!m.visible?'非表示':m.opacity+'%')+(m.locked?'・固定':''):'＋ 下絵を追加'
 }
 async function restore(w,db){
  const job=++generation;
  current=null;paintWork(w);
  el('refButton').disabled=el('refLayer').disabled=false;
  if(!w.reference)return;
  el('refButton').disabled=el('refLayer').disabled=true;
  try{
   const raw=pending.has(w.id)?pending.get(w.id):await new Promise((ok,no)=>{
    const q=db.transaction('works').objectStore('works').get(suffix(w.id));
    q.onsuccess=()=>ok(q.result);q.onerror=no
   });
   if(job!==generation)return;
   current=sourceOf(raw,w.reference)
  }catch{current=null}
  finally{
   if(job===generation){
    el('refButton').disabled=el('refLayer').disabled=false;
    paintWork(w);
    if(!current)alert('下絵を復元できませんでした。描画した絵はそのままです。下絵を削除するか差し替えてください。')
   }
  }
 }
 // The pixel record is written atomically with the small document on replacement/deletion only.
 function save(store,w,removed){
  if(removed)store.delete(suffix(removed));
  if(!w||!pending.has(w.id))return ()=>{};
  const key=w.id,raw=pending.get(key);
  if(raw)store.put(raw,suffix(key));else store.delete(suffix(key));
  return ()=>{if(pending.get(key)===raw)pending.delete(key)}
 }
 function forget(key){pending.delete(key)}
 function clear(){
  ++generation;current=null;
  const c=el('reference');c.hidden=true;
  c.getContext('2d').clearRect(0,0,c.width,c.height);
  el('refButton').classList.remove('hasRef');el('refLayer').textContent='＋ 下絵を追加'
 }
 function edit(w,dialog,apply){
  let m=w.reference?{...w.reference}:null,source=current,raw,loading=false,drag;
  dialog(`<div id="refEditor"><h2>下絵レイヤー</h2>
   <div id="refLayout"><div class="refStage">
   <canvas width="640" height="640" id="refCanvas" aria-label="下絵の位置をドラッグで調整"></canvas>
   <div id="refEmpty"><strong>手元の絵を下絵にしよう</strong><span>PNG・JPEG・WebP</span></div>
   </div>
   <div id="refOptions"><input id="refFile" type="file" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp" hidden>
   <div class="refActions"><button class="primary" id="chooseRef">画像を選ぶ</button><button id="refDelete">削除</button></div>
   <p id="refMsg" role="status"></p>
   <div id="refControls">
   <div class="refActions"><button id="refShow"></button><button id="refLock"></button></div>
   <label>大きさ <input id="refScale" type="range" min="10" max="800" step="1"><output id="scaleOut"></output></label>
   <label>不透明度 <input id="refOpacity" type="range" min="0" max="100"><output id="opacityOut"></output></label>
   <button id="refCenter">位置・大きさを戻す</button></div></div></div>
   <p>下絵は端末内だけに保存し、PNG・ZIPには含めません。使用の有無は削除後も記録します。他人の作品や個人情報を含む絵は提出しないでください。</p>
   <div class="refActions"><button id="refCancel">キャンセル</button><button class="gold" id="refApply">適用して描く</button></div></div>`,false);
  const popup=el('modal'),editor=el('refEditor'),canvas=el('refCanvas'),file=el('refFile');
  popup.classList.add('refModal');
  function close(){
   file.value='';popup.classList.remove('refModal');popup.oncancel=null;popup.close();editor.remove()
  }
  popup.oncancel=e=>{e.preventDefault();close()};
  el('refCancel').onclick=close;
  const draw=()=>view(canvas,source,m,el('paper'));
  function update(msg=''){
   const locked=!!m?.locked;
   el('refControls').hidden=!m;el('refEmpty').hidden=!!source;
   el('refEmpty').style.visibility=m&&!source?'hidden':'visible';
   el('chooseRef').textContent=m?'画像を差し替え':'画像を選ぶ';
   el('chooseRef').disabled=locked||loading;
   el('refDelete').disabled=!m||locked||loading;
   el('refApply').disabled=loading||(!m&&!w.reference);
   el('refLock').disabled=el('refShow').disabled=loading;
   el('refLock').textContent=locked?'ロック解除':'ロックする';
   el('refShow').textContent=m?.visible?'非表示にする':'表示する';
   el('refShow').setAttribute('aria-pressed',String(!!m?.visible));
   el('refLock').setAttribute('aria-pressed',String(locked));
   el('refLock').classList.toggle('on',locked);
   el('refScale').disabled=el('refOpacity').disabled=el('refCenter').disabled=locked||loading;
   canvas.style.cursor=locked||!m?.visible?'default':'move';
   if(m){
    el('refScale').value=m.scale;el('scaleOut').value=m.scale+'%';
    el('refOpacity').value=m.opacity;el('opacityOut').value=m.opacity+'%'
   }
   el('refMsg').textContent=msg||(loading?'読み込み中…':!m?'写真・ファイルから選択（12 MiB以内）':!m.visible?'下絵を隠しています。':locked?'下絵を固定しました。':'絵をドラッグして移動できます。');
   draw()
  }
  el('chooseRef').onclick=()=>file.click();
  file.onchange=async()=>{
   const f=file.files[0];file.value='';
   if(!f||loading||m?.locked)return;
   loading=true;update();let error='';
   try{
    const data=await decode(f);
    if(!editor.isConnected)return;
    const next={width:data.width,height:data.height,x:0,y:0,scale:100,opacity:45,visible:true,locked:false};
    source=sourceOf(data,next);m=next;raw=data;
   }catch(e){error=e.message}
   finally{loading=false;if(editor.isConnected)update(error)}
  };
  el('refDelete').onclick=()=>{
   if(!m?.locked&&confirm('下絵だけを削除しますか？「適用して描く」で確定します。')){
    m=null;raw=null;source=null;update('適用すると下絵が削除されます。')
   }
  };
  el('refLock').onclick=()=>{m.locked=!m.locked;update()};
  el('refShow').onclick=()=>{m.visible=!m.visible;update()};
  el('refOpacity').oninput=e=>{m.opacity=+e.target.value;update()};
  const clamp=()=>{
   const max=Math.max(m.width,m.height);
   for(const [axis,side] of [['x',m.width],['y',m.height]]){
    const b=.46+side*m.scale/200/max;m[axis]=Math.min(b,Math.max(-b,m[axis]))
   }
  };
  el('refScale').oninput=e=>{m.scale=+e.target.value;clamp();update()};
  el('refCenter').onclick=()=>{m.x=m.y=0;m.scale=100;update()};
  canvas.onpointerdown=e=>{
   if(!m?.visible||m.locked||loading||drag||e.button!==0)return;
   canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY}
  };
  canvas.onpointermove=e=>{
   if(drag?.id!==e.pointerId||!m?.visible||m.locked||loading)return;
   const side=canvas.getBoundingClientRect().width;
   m.x+=(e.clientX-drag.x)/side;m.y+=(e.clientY-drag.y)/side;
   drag.x=e.clientX;drag.y=e.clientY;clamp();draw()
  };
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null};
  el('refApply').onclick=()=>{
   if(loading)return;
   close();
   if(raw===undefined&&JSON.stringify(m)===JSON.stringify(w.reference??null))return;
   if(raw!==undefined)pending.set(w.id,raw);
   w.reference=m;if(m)w.referenceUsed=true;
   current=source;paintWork(w);apply()
  };
  update()
 }
 return {validMeta,save,forget,restore,edit,clear}
})();
