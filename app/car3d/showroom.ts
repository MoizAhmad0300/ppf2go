import * as THREE from 'three'
import {loadModel} from './model-cache'
import {Reflector} from 'three/examples/jsm/objects/Reflector.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {carModels,type CarModelId,type CarModel,studioEnvironment,contactShadow,dispose,buildRoad,cutBoxes,RAMP} from './car-stage'

// The hero's studio: the brand name across the back of a dark showroom with a
// mirror floor, a row of cars in front of it and a road with a ramp into the
// tunnel. As the reader scrolls (progress 0 to 1 through #home) the centre car
// drifts round, the name opens like a pair of doors and the cars drive up the
// ramp one after another into the tunnel.

type Slot={id:CarModelId,color:string,x:number,z:number,yaw:number,lane:number,length:number}
// Lengths in metres, so a pickup stands longer than a coupe. Cars on the left
// angle their noses toward the centre (positive yaw), cars on the right the
// other way. The Mustang leads; the order of the list is the order they leave.
const desktopRow:Slot[]=[
 {id:'ford-mustang-gt500',color:'#08090b',x:0,z:1.4,yaw:-.12,lane:0,length:4.8},
 {id:'toyota-supra',color:'#e9ebee',x:-4.9,z:-.4,yaw:.55,lane:-1.2,length:4.4},
 {id:'porsche-911-gt3',color:'#7a1426',x:4.9,z:-.4,yaw:-.55,lane:1.2,length:4.6},
 // The pickup stands alone at the back left and balances the two coupes.
 {id:'chevrolet-silverado',color:'#3a3f47',x:-8.4,z:-2.4,yaw:.6,lane:-1.2,length:5.9},
]
const phoneRow:Slot[]=[
 {id:'ford-mustang-gt500',color:'#08090b',x:0,z:1.4,yaw:-.12,lane:0,length:4.8},
 {id:'toyota-supra',color:'#e9ebee',x:-2.9,z:-1.8,yaw:.5,lane:-1.2,length:4.4},
 {id:'porsche-911-gt3',color:'#7a1426',x:2.9,z:-1.8,yaw:-.5,lane:1.2,length:4.6},
]

const smooth=(x:number)=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t)}
const clamp=(x:number)=>Math.min(1,Math.max(0,x))
const BRAND_Z=-12

// Height and nose-up angle of the road at z (the ramp rises along -z).
function roadAt(z:number){
 if(z>RAMP.start)return {y:0,slope:0}
 if(z>RAMP.end)return {y:(RAMP.start-z)/(RAMP.start-RAMP.end)*RAMP.height,slope:Math.atan2(RAMP.height,RAMP.start-RAMP.end)}
 return {y:RAMP.height,slope:0}
}

// Where each car is at progress p. The Mustang drives out of the row,
// spins round under the handbrake and leads; the rest follow, each turning
// from its parking angle into a lane and accelerating hard up the ramp.
export function lineupMotion(p:number,slot:Slot,index:number){
 const start=.58+.035*index
 const g=clamp((p-start)/.24)
 let x=slot.x,z=slot.z,yaw=slot.yaw,pitch=0,roll=0,slip=0,spin=0
 if(index===0){
  const come=smooth((p-.36)/.08)
  const d=clamp((p-.44)/.14)
  z+=2.2*come
  const turn=d<1?1-Math.pow(1-d,2.4):1
  yaw=slot.yaw*(1-come)+Math.PI*turn+.12*Math.sin(Math.PI*d)*d
  z+=.9*Math.sin(Math.PI*d/2)
  x+=1.8*Math.sin(Math.PI*d)*(1-.5*d)
  slip=Math.sin(Math.PI*d)
  pitch=.035*Math.sin(Math.PI*clamp(d*2))
  roll=-.075*slip
  spin=d
  // Launch straight down the centre.
  const settle=smooth(g/.3)
  x=x*(1-settle)
  z-=95*Math.pow(g,2.1)
 }else{
  // Turn toward the tunnel along an arc into the lane, then go.
  const target=slot.yaw>0?Math.PI:-Math.PI
  const t=smooth(g/.42)
  yaw=slot.yaw+(target-slot.yaw)*t
  x=slot.x+(slot.lane-slot.x)*smooth(g/.5)
  z=slot.z+1.2*Math.sin(Math.PI*Math.min(1,g/.42))-95*Math.pow(clamp((g-.12)/.88),2.1)
 }
 // Squat as it launches, then follow the ramp.
 pitch+=-.05*Math.sin(Math.PI*clamp(g*5))
 const road=roadAt(z)
 pitch-=road.slope
 const spinUp=g>0&&g<.22?1-g/.22:0
 return {x,y:road.y,z,yaw,pitch,roll,slip:Math.max(slip,spinUp*.7),launch:g,spin,
  rpm:Math.min(1,.18+.25*smooth((p-.36)/.08)+.35*slip+.65*g),smoke:(slip>.15&&spin<1)||spinUp>.1,smokeAmount:Math.max(slip,spinUp)}
}

// A soft white MeshStandardMaterial copy of a downloaded material: the
// physical extras (transmission, sheen, specular layers) are heavy on phones.
function toStandard(source:THREE.Material){
 const old=source as THREE.MeshPhysicalMaterial
 if(!old.isMeshStandardMaterial)return source
 const name=old.name.toLowerCase()
 const glass=!/light|lamp|red|orange|mirror/.test(name)&&((old.transmission??0)>0||/glass|window|glas/.test(name))
 const lite=new THREE.MeshStandardMaterial({
  name:old.name,color:old.color,map:old.map,normalMap:old.normalMap,normalScale:old.normalScale,
  roughness:glass?.05:old.roughness,roughnessMap:old.roughnessMap,metalness:old.metalness,metalnessMap:old.metalnessMap,
  aoMap:old.aoMap,emissive:old.emissive,emissiveMap:old.emissiveMap,emissiveIntensity:old.emissiveIntensity,
  alphaMap:old.alphaMap,alphaTest:old.alphaTest,side:old.side,
  transparent:glass||old.transparent,opacity:glass?Math.min(old.opacity,.38):old.opacity,
  depthWrite:glass?false:old.depthWrite,envMapIntensity:glass?1.6:1,
 })
 old.dispose()
 return lite
}

// The brand name drawn in the site's display face, chrome with a blue "2".
function drawBrand(canvas:HTMLCanvasElement,light:boolean){
 const g=canvas.getContext('2d')!
 const {width,height}=canvas
 g.clearRect(0,0,width,height)
 g.font=`400 ${height*.86}px Anton, Impact, sans-serif`
 g.textBaseline='alphabetic'
 const letters='PPF2GO'.split('')
 const gap=height*.02
 const widths=letters.map(letter=>g.measureText(letter).width)
 const total=widths.reduce((a,b)=>a+b,0)+gap*(letters.length-1)
 let x=(width-total)/2
 const base=height*.93
 const chrome=g.createLinearGradient(0,height*.08,0,base)
 if(light){chrome.addColorStop(0,'#5f7390');chrome.addColorStop(.5,'#22324a');chrome.addColorStop(1,'#0d1625')}
 else{chrome.addColorStop(0,'#ffffff');chrome.addColorStop(.42,'#b9c8dc');chrome.addColorStop(.55,'#6d819c');chrome.addColorStop(1,'#dfe8f5')}
 const blue=g.createLinearGradient(0,height*.08,0,base)
 blue.addColorStop(0,'#7fb0ff');blue.addColorStop(.5,'#1d5cff');blue.addColorStop(1,'#0a3cc0')
 letters.forEach((letter,i)=>{
  g.fillStyle=letter==='2'?blue:chrome
  g.fillText(letter,x,base)
  x+=widths[i]+gap
 })
}

// A soft, uneven puff for the tyre smoke.
function puffTexture(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=128
 const g=canvas.getContext('2d')!
 for(let i=0;i<7;i++){
  const x=64+Math.cos(i*2.4)*18*(i%3?1:.4),y=64+Math.sin(i*2.4)*16*(i%2?1:.5),r=34+(i*13)%18
  const gradient=g.createRadialGradient(x,y,0,x,y,r)
  gradient.addColorStop(0,'rgba(255,255,255,.5)');gradient.addColorStop(.55,'rgba(255,255,255,.2)');gradient.addColorStop(1,'rgba(255,255,255,0)')
  g.fillStyle=gradient;g.fillRect(0,0,128,128)
 }
 const texture=new THREE.CanvasTexture(canvas)
 texture.colorSpace=THREE.SRGBColorSpace
 return texture
}

// Tyre smoke that billows: each puff is born at a point of the scroll, at
// the rear tyre where the car was then, and grows, rises and thins with age.
// It depends only on the scroll position, so scrolling back rewinds it.
const PUFFS=150,PUFF_FROM=.43,PUFF_TO=.63,PUFF_LIFE=.075
const hash=(n:number)=>{const x=Math.sin(n*127.1)*43758.5453;return x-Math.floor(x)}
function wheelAt(m:{x:number,z:number,y:number,yaw:number},side:number,along:number,out:THREE.Vector3){
 const c=Math.cos(m.yaw),s=Math.sin(m.yaw)
 return out.set(m.x+side*c+along*s,m.y,m.z-side*s+along*c)
}

export type Showroom=ReturnType<typeof createShowroom>

// A car model arrives as hundreds of small meshes (the GT3 has 1630), and a
// phone draws each one separately. Joining every mesh that shares a material
// leaves a few dozen draws per car.
function mergeByMaterial(root:THREE.Object3D){
 root.updateMatrixWorld(true)
 const toRoot=root.matrixWorld.clone().invert()
 const byMaterial=new Map<THREE.Material,THREE.Mesh[]>()
 root.traverse(object=>{
  const mesh=object as THREE.Mesh
  if(!mesh.isMesh||!mesh.visible||Array.isArray(mesh.material)||mesh.geometry.morphAttributes.position)return
  const list=byMaterial.get(mesh.material)??[]
  list.push(mesh)
  byMaterial.set(mesh.material,list)
 })
 for(const [material,meshes] of byMaterial){
  if(meshes.length<2)continue
  const parts=meshes.map(mesh=>{
   const geometry=mesh.geometry.clone()
   const matrix=toRoot.clone().multiply(mesh.matrixWorld)
   geometry.applyMatrix4(matrix)
   // A mirrored mesh turns its triangles inside out once baked in.
   if(matrix.determinant()<0){
    if(!geometry.index)geometry.setIndex([...Array(geometry.attributes.position.count).keys()])
    const index=geometry.index!
    for(let i=0;i<index.count;i+=3){const b=index.getX(i+1);index.setX(i+1,index.getX(i+2));index.setX(i+2,b)}
   }
   return geometry
  })
  // Keep only the attributes every part has, and index all or none.
  const names=Object.keys(parts[0].attributes).filter(name=>parts.every(part=>part.attributes[name]&&part.attributes[name].itemSize===parts[0].attributes[name].itemSize))
  if(!names.includes('position'))continue
  const indexed=parts.every(part=>part.index)
  const ready=parts.map(part=>{
   const flat=indexed?part:part.index?part.toNonIndexed():part
   for(const name of Object.keys(flat.attributes))if(!names.includes(name))flat.deleteAttribute(name)
   flat.morphAttributes={}
   return flat
  })
  const merged=mergeGeometries(ready,false)
  ready.forEach(part=>part.dispose());parts.forEach(part=>part.dispose())
  if(!merged)continue
  const joined=new THREE.Mesh(merged,material)
  root.add(joined)
  for(const mesh of meshes){mesh.removeFromParent();mesh.geometry.dispose()}
 }
}

export function createShowroom(mount:HTMLElement,{lite=false,light=false,onStatus=(_:string)=>{},onReady=()=>{}}={}){
 const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'})
 renderer.setPixelRatio(Math.min(devicePixelRatio,lite?1.25:2))
 renderer.toneMapping=THREE.NeutralToneMapping
 renderer.toneMappingExposure=1.15
 renderer.outputColorSpace=THREE.SRGBColorSpace
 // Reading shader logs waits for the GPU to finish compiling; only do it
 // while developing.
 renderer.debug.checkShaderErrors=process.env.NODE_ENV!=='production'
 renderer.domElement.style.cssText='display:block;width:100%;height:100%'
 mount.appendChild(renderer.domElement)
 const contextLost=(event:Event)=>{event.preventDefault();onStatus('The graphics card ran out of memory.')}
 renderer.domElement.addEventListener('webglcontextlost',contextLost)

 const scene=new THREE.Scene()
 const pmrem=new THREE.PMREMGenerator(renderer)
 const room=studioEnvironment()
 scene.environment=pmrem.fromScene(room,.02).texture
 dispose(room)
 scene.add(new THREE.HemisphereLight('#9cc4ff','#05080d',.5))
 const camera=new THREE.PerspectiveCamera(40,1,.1,200)
 const phone=()=>camera.aspect<.9

 // Floor: a real mirror under a tinted coat on wide screens, a glossy dark
 // surface on phones. The coat turns opaque toward its edges so the floor
 // fades into the page instead of ending in a hard line.
 let mirror:Reflector|null=null
 if(!lite){
  mirror=new Reflector(new THREE.PlaneGeometry(80,100),{textureWidth:1024,textureHeight:1024,color:new THREE.Color('#8b96a5'),clipBias:.003})
  mirror.rotation.x=-Math.PI/2
  mirror.position.set(0,-.012,8)
  scene.add(mirror)
 }
 const fade=document.createElement('canvas')
 fade.width=fade.height=256
 {
  const g=fade.getContext('2d')!
  const gradient=g.createRadialGradient(128,150,10,128,128,128)
  gradient.addColorStop(0,'rgb(150,150,150)')
  gradient.addColorStop(.55,'rgb(200,200,200)')
  gradient.addColorStop(1,'rgb(255,255,255)')
  g.fillStyle=gradient;g.fillRect(0,0,256,256)
 }
 // A clearcoat would mirror the studio's softboxes at this low, grazing
 // angle and turn the floor grey; the mirror below gives the reflections.
 const coatMaterial=new THREE.MeshStandardMaterial({color:'#04070c',metalness:0,roughness:.9,transparent:true,envMapIntensity:0,
  opacity:lite?.97:.78,alphaMap:new THREE.CanvasTexture(fade),depthWrite:false})
 const coat=new THREE.Mesh(new THREE.PlaneGeometry(80,100),coatMaterial)
 coat.rotation.x=-Math.PI/2
 coat.position.set(0,-.006,8)
 scene.add(coat)

 const road=buildRoad()
 // The road's own finish reflects the bright studio too strongly here:
 // keep it a dark sealed surface so the cars and the name stand out.
 road.group.traverse(object=>{
  const material=(object as THREE.Mesh).material as THREE.MeshStandardMaterial|undefined
  if(material?.isMeshStandardMaterial&&material.map){material.envMapIntensity=.06;material.metalness=0;material.roughness=.55}
 })
 scene.add(road.group)

 // The brand name in two halves that slide apart like doors.
 const brandCanvas=document.createElement('canvas')
 brandCanvas.width=2048;brandCanvas.height=512
 const brandTexture=new THREE.CanvasTexture(brandCanvas)
 brandTexture.colorSpace=THREE.SRGBColorSpace
 brandTexture.anisotropy=8
 const halves=[0,1].map(side=>{
  const texture=brandTexture.clone()
  texture.repeat.set(.5,1);texture.offset.set(side*.5,0)
  const material=new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,toneMapped:false})
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(8,4),material)
  mesh.renderOrder=1
  scene.add(mesh)
  return {mesh,material,texture}
 })
 let brandWidth=16
 function paintBrand(isLight:boolean){
  drawBrand(brandCanvas,isLight)
  halves.forEach(half=>{half.texture.image=brandCanvas;half.texture.needsUpdate=true})
 }
 paintBrand(light)
 // Anton may still be loading; repaint once it is ready.
 document.fonts?.load('400 200px Anton').then(()=>{paintBrand(isLightTheme);render()}).catch(()=>{})
 let isLightTheme=light
 function setTheme(next:boolean){
  isLightTheme=next
  coatMaterial.color.set(next?'#d9e0e8':'#060a11')
  coatMaterial.opacity=next?.9:lite?.97:.78
  paintBrand(next)
 }
 setTheme(light)

 // Tyre smoke in the room's own space, so it stays where the tyres were.
 const puffMap=puffTexture()
 const puffs=Array.from({length:PUFFS},(_,i)=>{
  const material=new THREE.SpriteMaterial({map:puffMap,color:'#dfe5ee',transparent:true,depthWrite:false,opacity:0,
   rotation:hash(i+3)*Math.PI*2})
  const sprite=new THREE.Sprite(material)
  sprite.visible=false;sprite.renderOrder=3
  scene.add(sprite)
  return {sprite,material,born:PUFF_FROM+(PUFF_TO-PUFF_FROM)*i/PUFFS,side:i%2?1:-1,seed:i}
 })
 const wheel=new THREE.Vector3()
 function updateSmoke(p:number,slot:Slot){
  for(const puff of puffs){
   const age=(p-puff.born)/PUFF_LIFE
   const at=age>0&&age<1?lineupMotion(puff.born,slot,0):null
   // The wheelspin at launch smokes less than the slide, and stays put,
   // so it is kept lighter to avoid one bright clump.
   const strength=at?(at.smoke?at.smokeAmount*(at.launch>0?.4:1):0):0
   if(!at||strength<.12){puff.sprite.visible=false;continue}
   wheelAt(at,puff.side*.8,-slot.length*.3,wheel)
   const a=age,r1=hash(puff.seed),r2=hash(puff.seed+.5)
   // Drifts outward and back from the tyre, rising and spreading.
   // Trails out behind the car the way it was facing, and outward.
   const back=-(1.2+1.6*r2)*a
   puff.sprite.position.set(wheel.x+(r1-.5)*3.2*a+puff.side*.9*a+Math.sin(at.yaw)*back,wheel.y+.3+1.7*a+r2*.5*a,wheel.z+(r2-.5)*2.4*a+Math.cos(at.yaw)*back)
   const size=.9+3.4*a*(.8+.4*r1)
   puff.sprite.scale.set(size,size,1)
   puff.material.opacity=.7*strength*Math.sin(Math.PI*Math.min(1,a*1.6+.08))*(1-a)
   puff.sprite.visible=true
  }
 }

 // Drift marks: the tyre tracks of the Mustang's slide, drawn once onto a
 // texture. Red holds how dark a mark is, green when in the scroll it was
 // laid, so the shader lets the marks appear as the car slides over them.
 const SKID={x0:-6,z0:-3,w:12,d:12,from:.4,to:.64}
 const skidCanvas=document.createElement('canvas')
 skidCanvas.width=skidCanvas.height=lite?512:1024
 const skidTexture=new THREE.CanvasTexture(skidCanvas)
 skidTexture.colorSpace=THREE.NoColorSpace
 const skidMaterial=new THREE.ShaderMaterial({transparent:true,depthWrite:false,
  uniforms:{map:{value:skidTexture},uProgress:{value:0},uOpacity:{value:0}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D map;uniform float uProgress,uOpacity;varying vec2 vUv;
   void main(){vec4 t=texture2D(map,vUv);float shown=smoothstep(t.g-.012,t.g+.002,uProgress);
   gl_FragColor=vec4(vec3(.01,.011,.014),min(1.,t.r*1.6)*shown*uOpacity);}`})
 const skidPlane=new THREE.Mesh(new THREE.PlaneGeometry(SKID.w,SKID.d),skidMaterial)
 skidPlane.rotation.x=-Math.PI/2
 skidPlane.position.set(SKID.x0+SKID.w/2,.006,SKID.z0+SKID.d/2)
 skidPlane.renderOrder=2
 scene.add(skidPlane)
 road.skid.opacity=0;road.skidMesh.visible=false
 function drawSkids(slot:Slot){
  const g=skidCanvas.getContext('2d')!
  const S=skidCanvas.width,px=S/SKID.w
  g.fillStyle='#000';g.fillRect(0,0,S,S)
  g.lineCap='round';g.lineJoin='round'
  const toCanvas=(v:THREE.Vector3)=>[(v.x-SKID.x0)*px,(SKID.z0+SKID.d-v.z)*px] as const
  // Rear tyres mark hardest; the fronts lightly, as they scrub sideways.
  const wheels=[[-.8,-slot.length*.29,1],[.8,-slot.length*.29,1],[-.8,slot.length*.29,.4],[.8,slot.length*.29,.4]]
  const last:(readonly [number,number]|null)[]=wheels.map(()=>null)
  const steps=420
  for(let k=0;k<=steps;k++){
   const bp=SKID.from+(SKID.to-SKID.from)*k/steps
   const m=lineupMotion(bp,slot,0)
   const birth=Math.round((bp-SKID.from)/(SKID.to-SKID.from)*230+12)
   wheels.forEach(([side,along,weight],w)=>{
    const point=toCanvas(wheelAt(m,side,along,wheel))
    const grip=m.slip*weight
    if(grip>.1&&last[w]){
     const rough=.75+.5*hash(k*.37+w)
     g.strokeStyle=`rgb(${Math.min(255,Math.round(255*Math.min(1,grip*1.1)*rough))},${birth},0)`
     g.lineWidth=px*.24*(.8+.4*hash(k*.11+w*7))
     g.beginPath();g.moveTo(last[w]![0],last[w]![1]);g.lineTo(point[0],point[1]);g.stroke()
    }
    last[w]=point
   })
  }
  // Soften the edges a little, like rubber smeared into the asphalt.
  const copy=document.createElement('canvas');copy.width=copy.height=S
  const c=copy.getContext('2d')!;c.filter=`blur(${Math.max(1,S/700)}px)`;c.drawImage(skidCanvas,0,0)
  g.drawImage(copy,0,0)
  skidTexture.needsUpdate=true
 }

 const slots=lite?phoneRow:desktopRow
 type Car={slot:Slot,group:THREE.Group,length:number}
 const cars:(Car|null)[]=slots.map(()=>null)
 let disposed=false
 // Compiles in progress. three.js polls its programs until they are ready,
 // so nothing may be disposed until every one has finished.
 const compiling=new Set<Promise<unknown>>()
 // Compiles what the screen needs and, on wide screens, the versions the
 // mirror needs too: it draws the scene again into its own texture, with
 // different shader variants that would otherwise link while drawing.
 function compileFor(object:THREE.Object3D,target:THREE.Scene){
  const jobs=[renderer.compileAsync(object,camera,target)]
  if(mirror){
   const was=renderer.getRenderTarget()
   renderer.setRenderTarget(mirror.getRenderTarget())
   mirror.visible=false
   jobs.push(renderer.compileAsync(object,camera,target))
   mirror.visible=true
   renderer.setRenderTarget(was)
  }
  return Promise.all(jobs)
 }

 function prepare(root:THREE.Group,model:CarModel,slot:Slot){
  root.updateMatrixWorld(true)
  const paint=new THREE.MeshPhysicalMaterial({color:slot.color,roughness:.3,clearcoat:1,clearcoatRoughness:.03,envMapIntensity:1.5,
   metalness:new THREE.Color(slot.color).getHSL({h:0,s:0,l:0}).l>.45?.12:.6})
  const swaps=new Map<THREE.Material,THREE.Material>()
  root.traverse(object=>{
   const mesh=object as THREE.Mesh
   if(!mesh.isMesh)return
   const material=mesh.material as THREE.MeshStandardMaterial
   if(model.hide.test(mesh.name)||model.hide.test(object.parent?.name||'')||model.hide.test(material.name)){mesh.visible=false;return}
   if(model.paint.test(material.name)){
    paint.normalMap??=material.normalMap
    mesh.material=paint
    return
   }
   if(model.cut&&(!model.cutOnly||model.cutOnly.test(mesh.name)))cutBoxes(mesh,model.cut)
   const swap=swaps.get(material)??toStandard(material)
   swaps.set(material,swap)
   mesh.material=swap
  })
  mergeByMaterial(root)
  // Stand it on the floor, nose toward +z, at its real length.
  let box=new THREE.Box3().setFromObject(root)
  let size=box.getSize(new THREE.Vector3())
  if(size.x>size.z)root.rotation.y=Math.PI/2
  root.updateMatrixWorld(true)
  box=new THREE.Box3().setFromObject(root)
  size=box.getSize(new THREE.Vector3())
  root.scale.multiplyScalar(slot.length/Math.max(size.x,size.z))
  root.updateMatrixWorld(true)
  box=new THREE.Box3().setFromObject(root)
  const center=box.getCenter(new THREE.Vector3())
  root.position.x-=center.x;root.position.z-=center.z;root.position.y-=box.min.y
  if(model.front<0)root.rotation.y+=Math.PI
  const group=new THREE.Group()
  group.rotation.order='YXZ'
  group.add(root)
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(slot.length*1.2,slot.length*.62),
   new THREE.MeshBasicMaterial({map:contactShadow(),transparent:true,depthWrite:false,opacity:.9}))
  shadow.rotation.x=-Math.PI/2;shadow.position.y=.01
  group.add(shadow)
  return group
 }

 // The Mustang first, then the others one at a time, so the page never
 // compiles several cars at once.
 let progress=0
 // Every file starts downloading now; they are prepared and compiled in
 // order, one at a time, as each arrives.
 const downloads=slots.map(slot=>loadModel(slot.id))
 downloads.forEach(download=>download.catch(()=>{}))
 async function loadAll(){
  for(let i=0;i<slots.length&&!disposed;i++){
   const slot=slots[i]
   const model=carModels.find(m=>m.id===slot.id)!
   let gltf:THREE.Group
   try{gltf=await downloads[i]}catch(error){
    console.warn('Showroom: could not load',model.id,error)
    if(i===0)onStatus('The 3D model could not be loaded.')
    continue
   }
   if(disposed){dispose(gltf);downloads.slice(i+1).forEach(d=>d.then(g=>dispose(g),()=>{}));return}
   let group:THREE.Group
   try{group=prepare(gltf,model,slot)}catch(error){console.warn('Showroom: could not prepare',model.id,error);dispose(gltf);continue}
   // Some GPUs never report a background compile as finished; after a few
   // seconds the car goes in anyway and compiles on its first frame.
   const job=compileFor(group,scene).catch(error=>console.warn('Showroom: compile failed',model.id,error))
   compiling.add(job)
   const slow=await Promise.race([job.then(()=>false),new Promise<boolean>(done=>setTimeout(()=>done(true),5000))])
   if(slow)console.warn('Showroom: compile still running after 5s, adding',model.id)
   else compiling.delete(job)
   job.then(()=>compiling.delete(job))
   if(disposed){dispose(group);return}
   scene.add(group)
   cars[i]={slot,group,length:slot.length}
   if(i===0)drawSkids(slot)
   update(progress)
   if(i===0){onStatus('');onReady()}
  }
 }
 // The studio itself (brand, floor, road, mirror) compiles in the background
 // too; drawing it before that would stall the page while its shaders link.
 let studioReady=false
 const studioJob=compileFor(scene,scene).catch(error=>console.warn('Showroom: studio compile failed',error))
 compiling.add(studioJob)
 Promise.race([studioJob,new Promise(done=>setTimeout(done,5000))]).then(()=>{
  studioReady=true
  if(!disposed)update(progress)
 })
 loadAll()
 studioJob.then(()=>compiling.delete(studioJob))

 let width=0,height=0
 function resize(){
  width=mount.clientWidth;height=mount.clientHeight
  if(!width||!height)return
  renderer.setSize(width,height,false)
  camera.aspect=width/height
  camera.updateProjectionMatrix()
  update(progress)
 }
 const sizer=new ResizeObserver(resize)
 sizer.observe(mount)

  let sound={rpm:.12,slip:0}
 function update(p:number){
  progress=p
  if(disposed||!width)return sound
  const narrow=phone()
  // Brand: a long wall of letters behind the cars, smaller on phones.
  brandWidth=narrow?10:18
  const brandHeight=brandWidth/4
  // Opens as the first car reaches it.
  const first=cars[0]?lineupMotion(p,cars[0].slot,0):null
  const open=first?smooth((-first.z-(-BRAND_Z-3))/5):0
  halves.forEach((half,side)=>{
   const dir=side?1:-1
   half.mesh.scale.set(brandWidth/16,brandHeight/4,1)
   half.mesh.position.set(dir*(brandWidth/4+open*brandWidth*.42),brandHeight/2+.05,BRAND_Z)
   half.material.opacity=1-smooth((p-.7)/.12)
  })
  cars.forEach((car,i)=>{
   if(!car)return
   const m=lineupMotion(p,car.slot,i)
   car.group.position.set(m.x,m.y,m.z)
   car.group.rotation.set(m.pitch,m.yaw,m.roll)
   car.group.visible=m.z>-95
   if(i===0){
    sound={rpm:m.rpm,slip:m.slip}
    updateSmoke(p,car.slot)
    // Tyre marks appear under it as it slides, and fade with the scene.
    skidMaterial.uniforms.uProgress.value=(p-SKID.from)/(SKID.to-SKID.from)*230/255+12/255
    skidMaterial.uniforms.uOpacity.value=.88*(1-smooth((p-.78)/.07))
   }
  })
  // Camera: a wide studio shot that eases forward with the convoy.
  const go=smooth((p-.58)/.3)
  // Phones: a wider lens, framed on the three centre cars.
  const fov=narrow?55:40
  if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
  const fitZ=narrow?Math.max(14,5.2/(Math.tan(fov/2*Math.PI/180)*camera.aspect)):16
  camera.position.set(0,narrow?3.2:2.6,fitZ-4*go)
  camera.lookAt(0,narrow?1.2:1.1,-4-6*go)
  render()
  return sound
 }
 function render(){if(!disposed&&width&&studioReady)renderer.render(scene,camera)}

 function teardown(){
  pmrem.dispose();mirror?.dispose();scene.environment?.dispose()
  dispose(scene)
  renderer.dispose()
  // As in car-stage: hand the GPU context back at once.
  renderer.domElement.removeEventListener('webglcontextlost',contextLost)
  renderer.forceContextLoss()
 }
 return {
  update,setTheme,render,
  get aspect(){return camera.aspect},
  dispose(){
   disposed=true
   sizer.disconnect()
   renderer.domElement.remove()
   if(compiling.size)Promise.all(compiling).then(teardown);else teardown()
  },
 }
}
