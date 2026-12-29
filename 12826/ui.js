'use strict'
const $=id=>document.getElementById(id)
const d=JSON.parse($('config').textContent),stage=$('stage'),canvas=$('lamp'),mark=$('labels')
const exhibition=Studio(d,canvas,$('desk'),location.hash==='#software')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const resetState=()=>({orbit:-31,pitch:15,zoom:1,split:0,mode:'normal',focus:null,finish:0,night:false,light:65,before:65,temp:0,option:false,spin:false})
let s=resetState(),dirty=true,start=0,from=0,wanted=0,previous=0,drag=null
const flag=(id,v)=>$(id).setAttribute('aria-pressed',String(!!v))
const set=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value}
const clamp=(val,lo,hi)=>Math.min(hi,Math.max(lo,val))
function update(){
 dirty=true
 const q=Shape.quote(d,s)
 set('sku',q.code+'　/　参考总价');set('amount','¥'+(q.amountCents/100).toFixed(0))
 set('pct',s.light+'%');set('lumens','估算 '+q.estimatedLumens+' lm')
 set('finishName',q.finish);set('displayName',q.finish+'　/　'+q.kelvin+' K');set('lit',s.light?'已开':'已关')
 $('level').value=s.light;$('option').checked=s.option
 stage.classList.toggle('night',s.night);stage.classList.toggle('exp',s.mode==='explode')
 flag('daylight',!s.night);flag('night',s.night);flag('power',s.light);flag('rotate',s.spin)
 for(let k of ['normal','measure','explode'])flag(k,s.mode===k)
 for(let j=0;j<d.finishes.length;j++)flag('f'+j,s.finish===j)
 for(let j=0;j<d.kelvin.length;j++)flag('t'+j,s.temp===j)
 for(let j=0;j<d.parts.length;j++){
   const a=$('part'+j);a.hidden=s.mode!=='explode';flag(a.id,s.focus===j)
 }
 $('guide').hidden=s.mode!=='normal'
 $('focusText').hidden=s.mode!=='explode'
 if(s.mode==='explode')set('focusText',s.focus===null?'选择标记，查看部件':d.parts[s.focus].desc)
 set('status','样品参考价，保存到本机，不产生订单。')
}
function makeButton(root,id,text,fn){
 const b=document.createElement('button');b.id=id;b.innerHTML=text;b.onclick=fn;$(root).append(b);return b
}
d.finishes.forEach((f,j)=>makeButton('options','f'+j,'<i style="--c:'+f.color+'"></i>'+f.name,()=>{s.finish=j;update()}))
d.kelvin.forEach((t,j)=>makeButton('kelvin','t'+j,'<i style="background:'+d.glow[j]+'"></i>'+t+' K',()=>{s.temp=j;update()}))
d.parts.forEach((p,j)=>{
 const b=makeButton('panels','part'+j,'<span>0'+(j+1)+'</span>'+p.name,()=>{s.focus=s.focus===j?null:j;s.spin=false;update()})
 b.className='marker'
})
set('engine',exhibition.renderer+'　/　'+exhibition.triangles.toLocaleString('en-US')+' 个三角面')
function change(k){
  s.mode=k;s.focus=null;from=s.split;wanted=k==='explode'?1:0
  start=performance.now();s.spin=false;s.zoom=1
  if(s.pitch>30||s.pitch<0)s.pitch=15
  update()
}
function home(){s.orbit=-31;s.pitch=15;s.zoom=1;s.spin=false;update()}
function rotate(x,y){s.orbit=(s.orbit+x+540)%360-180;s.pitch=clamp(s.pitch+y,-33,70);s.spin=false;dirty=true;flag('rotate',false)}
function zoom(k){s.zoom=clamp(k*s.zoom,.67,s.mode==='normal'?1.72:1.12);dirty=true}
for(const k of ['normal','measure','explode'])$(k).onclick=()=>change(k)
$('rotate').onclick=()=>{s.spin=!s.spin;update()}
$('reset').onclick=()=>{s=resetState();start=from=wanted=0;update()}
$('night').onclick=()=>{s.night=true;update()};$('daylight').onclick=()=>{s.night=false;update()}
$('home').onclick=home;$('plus').onclick=()=>zoom(1.13);$('minus').onclick=()=>zoom(1/1.13)
$('level').oninput=e=>{s.light=Number(e.target.value);if(s.light)s.before=s.light;update()}
$('power').onclick=()=>{s.light=s.light?0:s.before;update()}
$('option').onchange=e=>{s.option=e.target.checked;update()}
$('save').onclick=()=>{
 const q=Shape.quote(d,s),a=document.createElement('a')
 const url=URL.createObjectURL(new Blob([JSON.stringify(q,null,2)+'\n'],{type:'application/json;charset=utf-8'}))
 a.href=url;a.download=q.code+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2400)
 set('status','已请求保存 '+q.code+'.json，未提交订单。')
}
canvas.onpointerdown=e=>{
 if(drag||e.button!==0)return
 canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY};rotate(0,0)
}
canvas.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId)return
 rotate((drag.x-e.clientX)*.45,(e.clientY-drag.y)*.32);drag.x=e.clientX;drag.y=e.clientY
}
canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>{if(drag&&drag.id===e.pointerId)drag=null}
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-.0014*e.deltaY))},{passive:false})
canvas.onkeydown=e=>{
 const map={ArrowLeft:()=>rotate(-10,0),ArrowRight:()=>rotate(10,0),ArrowUp:()=>rotate(0,6),ArrowDown:()=>rotate(0,-6),Home:home,'+':()=>zoom(1.13),'=':()=>zoom(1.13),'-':()=>zoom(1/1.13)}
 if(map[e.key]){e.preventDefault();map[e.key]()}
}
function overlay(cam,w,h){
 mark.setAttribute('viewBox','0 0 '+w+' '+h)
 let out=''
 const dim=w<480?11:13,ink=s.night?'#ffe5ad':'#2b4236'
 function line(a,b,t=''){
   out+='<path d="M'+a[0]+','+a[1]+'L'+b[0]+','+b[1]+'" fill="none" stroke="'+ink+'" stroke-width="1.1" opacity=".79" '+t+'/>'
 }
 function dot(p){out+='<circle cx="'+p[0]+'" cy="'+p[1]+'" r="3.8" fill="'+ink+'" stroke="#fbdf9e" stroke-width="1.3"/>'}
 function label(x,y,text,angle=0){
   out+='<g transform="translate('+x+','+y+') rotate('+angle+')"><rect x="-34" y="-11" width="68" height="22" rx="4" fill="'+(s.night?'#182421':'#f8f3e7')+'"/><text font-size="'+dim+'" dominant-baseline="middle" text-anchor="middle" fill="'+ink+'">'+text+'</text></g>'
 }
 if(s.mode==='explode'){
   d.parts.forEach((part,i)=>{
    const p=cam.project(part.anchor,i),left=(i===1||i===3),x=left?Math.max(w*.124,47):w-Math.max(w*.131,innerWidth>820?126:48)
    const y=h*[.767,.59,.417,.298,.18][i],el=$('part'+i)
    el.style.left=x+'px';el.style.top=y+'px'
    line(p,[x,y]);dot(p)
   })
 }else if(s.mode==='measure'){
   const top=cam.project([d.axis,d.height,0]),base=cam.project([0,0,0])
   const x=Math.max(20,w*.077)
   line([x,base[1]],[x,top[1]]);line(top,[x-6,top[1]],'stroke-dasharray="3 3"');line(base,[x-6,base[1]],'stroke-dasharray="3 3"')
   for(const y of [top[1],base[1]])line([x-5,y+4],[x+5,y-4])
   label(x,(base[1]+top[1])/2,d.height+' mm',-90)
   const side=cam.basis[0],l=cam.project([d.axis-side[0]*d.shadeRadius,d.shadeLip,-side[2]*d.shadeRadius]),r=cam.project([d.axis+side[0]*d.shadeRadius,d.shadeLip,side[2]*d.shadeRadius])
   const y=Math.min(h*.53,Math.max(l[1],r[1])+Math.min(h*.105,62))
   line(l,[l[0],y+6],'stroke-dasharray="3 3"');line(r,[r[0],y+6],'stroke-dasharray="3 3"')
   line([l[0],y],[r[0],y]);dot(l);dot(r);label((l[0]+r[0])/2,y,'Ø '+d.shadeRadius*2+' mm')
 }
 mark.innerHTML=out
}
function frame(now){
 if(s.spin&&!document.hidden){s.orbit=(s.orbit+Math.min(50,now-previous)*.026+540)%360-180;dirty=true}
 previous=now
 if(s.split!==wanted){
   const f=reduced.matches?1:clamp((now-start)/670,0,1)
   s.split=f===1?wanted:from+(wanted-from)*f*f*(3-2*f);dirty=true
 }
 if(dirty){
  dirty=false
  const w=stage.clientWidth,h=stage.clientHeight,cam=exhibition.draw(s,w,h)
  overlay(cam,w,h);set('view',Math.round(s.orbit)+'°　/　'+Math.round(s.pitch)+'°　·　'+s.zoom.toFixed(2)+'×')
 }
 requestAnimationFrame(frame)
}
update();new ResizeObserver(()=>{dirty=true}).observe(stage);window.addEventListener('resize',()=>dirty=true);requestAnimationFrame(frame)
