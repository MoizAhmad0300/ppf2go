import * as THREE from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

// Installer's tools built from simple shapes, scaled up so they read at a
// distance. Each tool's working point sits at the origin: the surface
// normal is +Y and the direction of travel is +Z. Tools that work from a
// distance (sprays, heat gun) stand off along +Y and aim back at the origin.
export type ToolName='squeegee'|'applicator'|'microfiber'|'mitt'|'polisher'|'sprayBottle'|
 'foamCannon'|'washer'|'heatGun'|'brush'|'vacuum'
export type Tool={name:ToolName,group:THREE.Group,spin?:THREE.Object3D,nozzle?:THREE.Vector3}

const plastic=(color:string,roughness=.45,extra:THREE.MeshStandardMaterialParameters={})=>
 new THREE.MeshStandardMaterial({color,roughness,metalness:.05,...extra})
const metal=(color:string)=>new THREE.MeshStandardMaterial({color,roughness:.3,metalness:.9})

function box(w:number,h:number,d:number,material:THREE.Material,radius=0){
 return new THREE.Mesh(radius?new RoundedBoxGeometry(w,h,d,3,radius):new THREE.BoxGeometry(w,h,d),material)
}
function cylinder(r:number,h:number,material:THREE.Material,top=r,segments=28){
 return new THREE.Mesh(new THREE.CylinderGeometry(top,r,h,segments),material)
}
function at<T extends THREE.Object3D>(object:T,x:number,y:number,z:number,rx=0,ry=0,rz=0){
 object.position.set(x,y,z);object.rotation.set(rx,ry,rz);return object
}
// Points a tool's local -Y (its nose) from p toward the origin.
function aimAtOrigin(object:THREE.Object3D,from:THREE.Vector3){
 object.position.copy(from)
 object.quaternion.setFromUnitVectors(new THREE.Vector3(0,-1,0),from.clone().negate().normalize())
}

function build(name:ToolName):Tool{
 const group=new THREE.Group()
 const tool:Tool={name,group}
 switch(name){
  case 'squeegee':{
   // PPF hard card with a felt edge, leaning back against the stroke.
   const card=new THREE.Group()
   card.add(at(box(.17,.11,.014,plastic('#1d5cff',.35),.004),0,.062,0))
   card.add(at(box(.172,.014,.02,plastic('#2b2f36',.95)),0,.007,0))
   card.rotation.x=-.55
   group.add(card);break
  }
  case 'applicator':{
   // Ceramic applicator: foam block with a suede pad.
   group.add(at(box(.12,.055,.08,plastic('#5aa7ff',.8),.012),0,.042,0))
   group.add(at(box(.12,.014,.08,plastic('#d9dde3',.95),.004),0,.008,0))
   break
  }
  case 'microfiber':{
   // A folded towel: two soft layers, the top one slightly offset.
   const cloth=plastic('#f2b62f',.95)
   group.add(at(box(.18,.022,.15,cloth,.01),0,.011,0))
   group.add(at(box(.17,.02,.14,plastic('#e3a21f',.95),.01),.01,.032,-.008,0,.08,0))
   break
  }
  case 'mitt':{
   // Chenille wash mitt with a grey cuff.
   group.add(at(box(.15,.08,.21,plastic('#3b7dd8',1),.035),0,.045,.02))
   group.add(at(box(.16,.085,.06,plastic('#9aa3ad',.9),.02),0,.05,-.11))
   break
  }
  case 'polisher':{
   // Dual-action polisher: orange foam pad and backing plate (these spin),
   // gear head, motor body and the front handle.
   const spin=new THREE.Group()
   spin.add(at(cylinder(.09,.032,plastic('#ff7a1a',.85)),0,.016,0))
   spin.add(at(cylinder(.078,.012,plastic('#1b1d21',.6)),0,.038,0))
   spin.add(at(box(.02,.006,.07,plastic('#ffffff',.6)),0,.034,.05))
   group.add(spin);tool.spin=spin
   group.add(at(cylinder(.05,.07,metal('#7d848d')),0,.08,0))
   const bodyMaterial=plastic('#25282e',.5)
   group.add(at(cylinder(.05,.26,bodyMaterial,.044),0,.13,-.1,Math.PI/2,0,0))
   group.add(at(cylinder(.051,.03,plastic('#1d5cff',.4)),0,.13,-.06,Math.PI/2,0,0))
   group.add(at(new THREE.Mesh(new THREE.TorusGeometry(.045,.012,10,24,Math.PI),bodyMaterial),0,.16,-.24,0,Math.PI/2,0))
   group.add(at(cylinder(.014,.18,bodyMaterial),0,.13,.02,0,0,Math.PI/2))
   break
  }
  case 'sprayBottle':{
   // Trigger spray bottle standing off the surface, nozzle aimed at it.
   const bottle=new THREE.Group()
   bottle.add(at(cylinder(.045,.19,plastic('#8fc4ff',.15,{transparent:true,opacity:.75})),0,.2,0))
   bottle.add(at(cylinder(.02,.04,plastic('#ffffff',.5)),0,.08,0))
   bottle.add(at(box(.05,.06,.1,plastic('#ffffff',.45),.01),0,.04,.02))
   bottle.add(at(box(.016,.05,.02,plastic('#1d5cff',.4)),0,.02,.06,.4,0,0))
   aimAtOrigin(bottle,new THREE.Vector3(0,.34,-.18))
   group.add(bottle)
   tool.nozzle=new THREE.Vector3(0,.3,-.16)
   break
  }
  case 'foamCannon':{
   // Foam cannon on a pressure gun, held well back from the car.
   const gun=new THREE.Group()
   gun.add(at(cylinder(.065,.17,plastic('#e9eef5',.2,{transparent:true,opacity:.6})),0,.34,0))
   gun.add(at(cylinder(.03,.12,plastic('#1d5cff',.4)),0,.2,0))
   gun.add(at(cylinder(.016,.42,metal('#c7ccd3')),0,-.08,0))
   gun.add(at(box(.05,.14,.06,plastic('#1b1d21',.5),.01),0,.52,-.04,.3,0,0))
   aimAtOrigin(gun,new THREE.Vector3(.12,.62,-.34))
   group.add(gun)
   tool.nozzle=new THREE.Vector3(.12,.62,-.34).multiplyScalar(.6)
   break
  }
  case 'washer':{
   // Pressure washer lance and gun.
   const lance=new THREE.Group()
   lance.add(at(cylinder(.012,.7,metal('#c7ccd3')),0,.35,0))
   lance.add(at(cylinder(.018,.05,plastic('#ffd23f',.4)),0,.02,0))
   lance.add(at(box(.06,.18,.08,plastic('#1b1d21',.5),.012),0,.74,-.03,.25,0,0))
   lance.add(at(box(.03,.08,.05,plastic('#1d5cff',.4)),0,.66,.04))
   aimAtOrigin(lance,new THREE.Vector3(.1,.62,-.28))
   group.add(lance)
   tool.nozzle=new THREE.Vector3(.1,.62,-.28).multiplyScalar(.78)
   break
  }
  case 'heatGun':{
   const gun=new THREE.Group()
   gun.add(at(cylinder(.045,.2,plastic('#d6402e',.45)),0,.16,0))
   gun.add(at(cylinder(.03,.06,metal('#8a9099'),.03),0,.03,0))
   gun.add(at(cylinder(.024,.01,plastic('#ff8a2a',.3,{emissive:'#ff5a00',emissiveIntensity:1.4})),0,.001,0))
   gun.add(at(box(.04,.14,.05,plastic('#1b1d21',.5),.01),0,.24,-.07,.8,0,0))
   aimAtOrigin(gun,new THREE.Vector3(0,.2,-.14))
   group.add(gun)
   tool.nozzle=new THREE.Vector3(0,.16,-.11)
   break
  }
  case 'brush':{
   // Soft detailing brush: bristles, chrome ferrule, wooden handle.
   const brush=new THREE.Group()
   brush.add(at(cylinder(.035,.07,plastic('#e8d9b8',1)),0,.035,0))
   brush.add(at(cylinder(.03,.03,metal('#c7ccd3')),0,.085,0))
   brush.add(at(cylinder(.016,.2,plastic('#8a5a33',.6),.012),0,.2,0))
   brush.rotation.x=-.5
   group.add(brush);break
  }
  case 'vacuum':{
   // Crevice nozzle on a short length of hose.
   const nozzle=new THREE.Group()
   nozzle.add(at(box(.05,.16,.025,plastic('#2b2f36',.5),.008),0,.08,0))
   nozzle.add(at(cylinder(.035,.08,plastic('#2b2f36',.5),.025),0,.19,0))
   nozzle.add(at(cylinder(.035,.36,plastic('#7d848d',.7)),0,.4,0))
   nozzle.rotation.x=-.45
   group.add(nozzle);break
  }
 }
 group.traverse(object=>{if((object as THREE.Mesh).isMesh){object.castShadow=true}})
 // Shown larger than life so the tool reads next to a whole car.
 const scale=2.4
 group.children.forEach(child=>{child.scale.multiplyScalar(scale);child.position.multiplyScalar(scale)})
 tool.nozzle?.multiplyScalar(scale)
 group.visible=false
 return tool
}

// A soft round dot, so particles read as drops and puffs rather than squares.
let dot:THREE.Texture|null=null
function softDot(){
 if(dot)return dot
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=64
 const g=canvas.getContext('2d')!
 const gradient=g.createRadialGradient(32,32,0,32,32,32)
 gradient.addColorStop(0,'rgba(255,255,255,1)')
 gradient.addColorStop(.45,'rgba(255,255,255,.75)')
 gradient.addColorStop(1,'rgba(255,255,255,0)')
 g.fillStyle=gradient
 g.fillRect(0,0,64,64)
 dot=new THREE.CanvasTexture(canvas)
 return dot
}

// A stream of particles from a nozzle to a target, driven by a clock value so
// that scrubbing the scroll back and forth replays it exactly.
export class Spray{
 points:THREE.Points
 private seeds:Float32Array
 constructor(count:number,color:string,size:number,opacity=.8){
  const geometry=new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(count*3),3))
  this.seeds=new Float32Array(count*4).map(()=>Math.random())
  this.points=new THREE.Points(geometry,new THREE.PointsMaterial({color,size,map:softDot(),transparent:true,opacity,depthWrite:false,sizeAttenuation:true}))
  this.points.frustumCulled=false
  this.points.visible=false
 }
 // gravity pulls particles down over their flight; spread widens the cone.
 update(from:THREE.Vector3Like,to:THREE.Vector3Like,clock:number,{spread=.25,gravity=0,rate=1}={}){
  const position=this.points.geometry.getAttribute('position') as THREE.BufferAttribute
  const s=this.seeds,p=new THREE.Vector3()
  for(let i=0;i<position.count;i++){
   const life=(s[i*4]+clock*rate)%1
   p.set(from.x+(to.x-from.x)*life,from.y+(to.y-from.y)*life,from.z+(to.z-from.z)*life)
   p.x+=(s[i*4+1]-.5)*spread*life
   p.y+=(s[i*4+2]-.5)*spread*life-gravity*life*life
   p.z+=(s[i*4+3]-.5)*spread*life
   position.setXYZ(i,p.x,p.y,p.z)
  }
  position.needsUpdate=true
  this.points.visible=true
 }
 hide(){this.points.visible=false}
}

export function createTools(){
 const names:ToolName[]=['squeegee','applicator','microfiber','mitt','polisher','sprayBottle','foamCannon','washer','heatGun','brush','vacuum']
 return Object.fromEntries(names.map(name=>[name,build(name)])) as Record<ToolName,Tool>
}
