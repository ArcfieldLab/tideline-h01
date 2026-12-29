import assert from 'node:assert/strict'
import fs from 'node:fs'
import M from './geometry.js'
const read=name=>JSON.parse(fs.readFileSync(name,'utf8'))
const d=read('studio.json'),page=fs.readFileSync('index.html','utf8')
assert.deepEqual(d,JSON.parse(page.split('id="config">')[1].split('</script>')[0]))
const reports=[]
for(const level of [1,.32]){
 const mesh=M.build(d,level)
 let highest=-Infinity,lowest=Infinity,radius=0,base=0,tri=0
 const limits=d.parts.map(()=>[Infinity,-Infinity])
 for(const b of mesh){
   assert(M.materials.includes(b.mat))
   assert(b.f.every(i=>i>=0&&i<b.v.length/6&&i<65536))
   assert(b.v.every(Number.isFinite))
   assert(b.f.length%3===0)
   tri+=b.f.length/3
   for(let k=0;k<b.v.length;k+=6){
     const [x,y,z,a,q,r]=b.v.slice(k,k+6)
     assert(Math.abs(Math.hypot(a,q,r)-1)<1e-8)
     highest=Math.max(highest,y);lowest=Math.min(lowest,y)
     if(b.part===3)radius=Math.max(radius,Math.hypot(x-d.axis,z))
     if(b.part===0)base=Math.max(base,Math.hypot(x,z))
     const L=limits[b.part],m=y+d.parts[b.part].raise
     L[0]=Math.min(m,L[0]);L[1]=Math.max(m,L[1])
   }
 }
 assert(Math.abs(2*radius-296)<1e-6);assert(Math.abs(2*base-190)<1e-6)
 assert.equal(highest-lowest,388);assert.equal(lowest,0)
 assert.equal(tri,level===1?69456:19228)
 assert.equal(d.stemX+d.bendRadius,d.axis)
 assert(d.arcStart+d.bendRadius+d.stemRadius<288)
 reports.push({level,tri,lowest,highest,shadeRadius:radius,baseRadius:base,explodedY:limits})
}
let projections=0
for(const orbit of [-179,-31,0,47,127])for(const pitch of [-27,0,15,52])for(const split of [0,.5,1]){
 const s={orbit,pitch,split,zoom:1},w=752,h=785
 const cam=M.camera(d,s,w,h),a=orbit*Math.PI/180,b=pitch*Math.PI/180
 for(const [index,part] of d.parts.entries()){
   const [x,y,z]=part.anchor.map((p,j)=>p-cam.center[j]+(j===1?split*part.raise:0))
   // Independent rotation via cylindrical angle, followed by projection.
   const phi=Math.atan2(z,x)+a,rad=Math.hypot(x,z),depth=rad*Math.sin(phi)
   const X=rad*Math.cos(phi),Y=Math.hypot(y,depth)*Math.cos(Math.atan2(depth,y)+b)
   const Z=Math.hypot(y,depth)*Math.sin(Math.atan2(depth,y)+b)
   const [u,v,dep]=cam.project(part.anchor,index)
   const f=cam.units/(1-Z/cam.eye)
   assert(Math.hypot(w/2+f*X-u,h*.505-f*Y-v,Z-dep)<1e-8)
   projections++
 }
}
let configurations=0
for(let i=0;i<3;i++)for(const op of [true,false])for(let temp=0;temp<3;temp++)for(let light=0;light<=100;light++){
 const q=M.quote(d,{finish:i,temp,light,option:op})
 assert.equal(q.amountCents,[68000,72800,76000][i]+(op?4800:0))
 assert.equal(q.estimatedLumens,Math.floor((510*light+50)/100))
 assert.equal(q.kelvin,[2700,3500,5000][temp]);configurations++
}
const expected=M.quote(d,{finish:2,temp:2,light:100,option:true})
assert.deepEqual(read('evidence/H01-S-P.json'),expected)
const layouts=read('evidence/parts.json')
assert(layouts.every(a=>!a.overlap&&a.labels.length===5&&a.labels.every(x=>x[3])))
// Validate the saved browser observations separately from the live geometry and quote calculations.
const expectedWidths=[320,360,375,390,399,400,414,600,768,820,821,834,913,1024,1200,1440]
assert.deepEqual(layouts.map(r=>r.width),expectedWidths)
assert.deepEqual(read('evidence/viewports.json').map(([width,,,overflow])=>[width,overflow]),expectedWidths.map(w=>[w,0]))
let hits=0
for(const layout of layouts){
 const boxes=[...layout.labels,...layout.buttons]
 assert.deepEqual(boxes.map(x=>x[0]),['part0','part1','part2','part3','part4','rotate','plus','minus','home'])
 for(const [i,[id,x,y,ok,w,h]]of boxes.entries()){
  assert.ok(ok&&w>0&&h>0&&x>=0&&x+w<=layout.width+1&&y>=0,'button hit '+id)
  for(const [,X,Y,,W,H]of boxes.slice(0,i))
   assert(Math.min(x+w,X+W)-Math.max(x,X)<=1||Math.min(y+h,Y+H)-Math.max(y,Y)<=1,'overlapping controls')
  hits++
 }
}
assert.doesNotMatch(page,/\.stage\.exp\s+\.step\s*\{[^}]*display\s*:\s*none/,'hidden controls')
const sessions=read('evidence/interactions.json')
assert.deepEqual(sessions.map(r=>[r.w,r.sw]),[[375,false],[375,true],[1280,false],[1280,true]])
let downloads=0
for (const r of sessions) {
 const ceramic={code:'H01-T-P',finish:'陶土',kelvin:3500,brightness:65,wattsAtFull:8,estimatedLumens:332,accessory:'软木桌垫',currency:'CNY',amountCents:77600,dimensionsMm:{diameter:296,height:388,baseDiameter:190}}
 for (const [observation,file,answer] of [[r.off,r.savedOff,{...ceramic,brightness:0,estimatedLumens:0}],[r.turned,r.savedOn,ceramic],[r.full,r.savedFull,expected]]){
  assert.ok(observation.offline&&!observation.calls&&!observation.overflow&&observation.width===r.w)
  assert.ok(observation.engine.includes(r.sw?'Canvas 2D':'WebGL 2'))
  assert.equal(file.nm,answer.code+'.json')
  assert.deepEqual(file.values,answer,'download mismatch')
  assert.equal(observation.price,'¥'+answer.amountCents/100)
  assert.equal(observation.level,answer.brightness+'%')
  assert.equal(observation.lumens,'估算 '+answer.estimatedLumens+' lm')
  downloads++
 }
 assert.deepEqual(r.dims.dims,['388 mm','Ø 296 mm'])
 assert.deepEqual(r.turned.dims,[])
 assert.ok(r.turned.desc.includes('黄铜')&&r.turned.imgs.length===5)
 assert.equal(r.reset.price,'¥680')
 for(const k of ['price','level','variant']) assert.equal(r.reset[k],r.start[k])
 assert.equal(r.before.level,'65%')
 assert.ok(r.turned.imgs.every((q,i)=>Math.abs(q[0]-r.before.imgs[i][0])>1e-4),'frozen labels')
}
console.log(JSON.stringify({reports,projections,configurations,labelWidths:layouts.map(a=>a.width),hits,downloads,exported:expected.code},null,2))
