import * as THREE from 'three'
import {loadModel} from './model-cache'
import {Reflector} from 'three/examples/jsm/objects/Reflector.js'
import {createTools,Spray,type Tool,type ToolName} from './tools'

// Free models under CC BY 4.0: the author must be credited where they are shown.
// paint: materials that become the colour-changing body paint.
// hide: meshes or materials carrying a maker's logo, badge or number plate.
// front: +1 or -1, the direction along z that the car's nose points after loading.
// cut: boxes [minX,minY,minZ,maxX,maxY,maxZ] in the file's own coordinates for
// emblems that are part of a larger mesh; their triangles are removed.
type Box6=readonly [number,number,number,number,number,number]
export const carModels:readonly {id:CarModelId,name:string,paint:RegExp,hide:RegExp,front:number,cut?:readonly Box6[],cutOnly?:RegExp,credit:string,source:string}[]=[
 {id:'porsche-911-gt3',name:'Sports car',paint:/Paint_Material$/,hide:/Badge|ManufacturerPlate/,front:1,
  credit:'"2022 Porsche 911 GT3 (992)" by Ddiaz Design',source:'https://sketchfab.com/3d-models/2022-porsche-911-gt3-992-ba01afbaf32846e598db315be3507db3'},
 {id:'toyota-supra',name:'Sports coupe',paint:/^carpaint$/,hide:/carplate|blackplate/,front:1,
  cut:[[-.07,.54,2.19,.07,.62,2.28],[-.08,.24,-2.06,.08,.36,-1.96],[-.07,.77,-1.97,.07,.87,-1.94],[-.12,.66,-1.99,.12,.725,-1.955],[-.41,.49,-1.97,-.33,.54,-1.94]],
  credit:'"Toyota Supra" by Jiaxing (saitoyang)',source:'https://sketchfab.com/3d-models/toyota-supra-b7616ec43ecf4ffd8ed810d94f15eea6'},
 {id:'honda-civic',name:'Sedan',paint:/^Carpaint_/,hide:/^(logo|backlogo|Text|licence)/,front:1,
  credit:'"Honda Civic 2022" by Ricy',source:'https://sketchfab.com/3d-models/honda-civic-2022-free-download-d5ca29a5d2f341b691118ffb5560b19b'},
 // CC BY-NC-SA 4.0: non-commercial terms; the site owner chose to use it.
 {id:'ford-mustang-gt500',name:'Muscle coupe',paint:/Paint_Material1$/,hide:/Badge|ManufacturerP/,front:1,
  // The grille cobra sits inside a larger mesh; cut it there only, not the grille behind.
  cut:[[-.0005,.0054,.0225,.0005,.0067,.0229]],cutOnly:/Coloured_Geo/,
  credit:'"2020 Ford Mustang Shelby GT500" by Ddiaz Design',source:'https://sketchfab.com/3d-models/2020-ford-mustang-shelby-gt500-5e864cfc33294b34b7a43c96646bc9f4'},
 // CC BY-NC-SA 4.0: non-commercial terms; the site owner supplied it for use.
 {id:'lexus-lx700h',name:'SUV',paint:/Car_?Paint1$/,hide:/Logo|chepai|logo_logo|WK_056/,front:1,
  credit:'"2025 Lexus LX700h" by Ddiaz Design',source:'https://sketchfab.com/3d-models/2025-lexus-lx700h-1dd2df7c68e74ca3a3ea83fb6c4bd1a2'},
 {id:'chevrolet-silverado',name:'Pickup',paint:/^B4W_carpaint$/,hide:/chevlogo|logo4x|logobump|plates|badges|trunklogo|Door_Trunk_(aluminiumshiny|chrome|RST)/,front:1,
  cut:[[-.019,.094,.285,.019,.114,.298]],
  credit:'"2020 Chevrolet Silverado 1500 RST" by Ddiaz Design',source:'https://sketchfab.com/3d-models/2020-chevrolet-silverado-1500-rst-6a0be94fec824513bffe48df57d0b17a'},
]
export type CarModel=typeof carModels[number]
export type CarModelId='porsche-911-gt3'|'toyota-supra'|'honda-civic'|'chevrolet-silverado'|'ford-mustang-gt500'|'lexus-lx700h'

export const finishes={Gloss:{roughness:.32,clearcoatRoughness:.02},Satin:{roughness:.55,clearcoatRoughness:.32}}
export type Finish=keyof typeof finishes

// Where the camera sits and how far the turntable has turned. inside moves the
// camera into the cabin: positions are in the car's own space, mix blends
// from the orbit view (0) to the cabin view (1).
// orbit is the camera's angle round the car (0 straight at the nose side,
// default .9); carX and carZ move the whole car across the floor.
export type Pose={turn:number,distance:number,height:number,offset:number,
 orbit?:number,carX?:number,carY?:number,carZ?:number,lookY?:number,
 // pitch: nose down is positive; roll: lean to the car's right is positive.
 pitch?:number,roll?:number,
 inside?:{from:[number,number,number],to:[number,number,number],mix:number}}

// Everything the shaders can show, all off by default. Pieces counters run
// from 0 to their count: 2.4 means pieces 0 and 1 are done and piece 2 is 40%
// of the way. work is the same for jobs done with a tool in place (coating,
// polishing): inside the active panel, a circle of radius reveal around the
// tool is done.
export type Look={
 film:number,filmColor:string,filmOpacity:number,wrap:string|null,
 work:number,workMode:'none'|'coat'|'polish',reveal:number,
 swirl:number,dirt:number,foam:number,rinse:number,rain:number,
 glass:number,glassTint:number,glassColor:string,glassSheen:number,
 dust:number,dustDone:number,
}
export const plainLook:Look={film:-1,filmColor:'#9cc8ff',filmOpacity:.26,wrap:null,work:-1,workMode:'none',reveal:0,
 swirl:0,dirt:0,foam:0,rinse:-1,rain:0,glass:-1,glassTint:0,glassColor:'#0b0f14',glassSheen:0,dust:0,dustDone:-1}

// Surface paths the tools follow, named after the side that faces the camera.
export type PathName='front'|'right'|'rear'|'left'|'roof'|'windshield'|'glassRight'|'rearGlass'|'glassLeft'|'seats'|'dash'
export type Sample={position:THREE.Vector3,normal:THREE.Vector3,tangent:THREE.Vector3}

// Soft radial shadow under the car, drawn once instead of a shadow map.
export function contactShadow(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=256
 const g=canvas.getContext('2d')!
 const gradient=g.createRadialGradient(128,128,8,128,128,128)
 gradient.addColorStop(0,'rgba(0,0,0,.85)')
 gradient.addColorStop(.55,'rgba(0,0,0,.45)')
 gradient.addColorStop(1,'rgba(0,0,0,0)')
 g.fillStyle=gradient
 g.fillRect(0,0,256,256)
 return new THREE.CanvasTexture(canvas)
}

// A photo studio built in code: a dark room with large softboxes. Car paint
// shows these as long, clean reflections, which reads as a real studio shot.
export function studioEnvironment(){
 const room=new THREE.Scene()
 room.add(new THREE.Mesh(new THREE.SphereGeometry(30,32,16),
  new THREE.MeshBasicMaterial({color:'#07090c',side:THREE.BackSide})))
 const softbox=(width:number,height:number,intensity:number,position:[number,number,number],tint='#ffffff')=>{
  const panel=new THREE.Mesh(new THREE.PlaneGeometry(width,height),
   new THREE.MeshBasicMaterial({color:new THREE.Color(tint).multiplyScalar(intensity),side:THREE.DoubleSide}))
  panel.position.set(...position)
  panel.lookAt(0,0,0)
  room.add(panel)
 }
 softbox(14,4,11,[0,12,0])               // overhead key, the long roof reflection
 softbox(3,9,6,[-12,4,3])                // left strip
 softbox(3,9,6,[12,4,-3])                // right strip
 softbox(16,2.2,5,[0,3,-13])             // rear rim light
 softbox(10,1.4,3,[0,1.2,13],'#cfe0ff')  // low front fill, slightly cool
 softbox(40,40,.35,[0,-6,0])             // faint floor bounce
 return room
}

export function dispose(object:THREE.Object3D,keep:THREE.Material[]=[]){
 object.traverse(child=>{
  const mesh=child as THREE.Mesh
  if(!mesh.isMesh&&!(child as THREE.Points).isPoints)return
  mesh.geometry.dispose()
  const materials=Array.isArray(mesh.material)?mesh.material:[mesh.material]
  for(const material of materials){
   if(keep.includes(material))continue
   // Textures of cached models are shared with other copies; they stay.
   for(const value of Object.values(material))if(value instanceof THREE.Texture&&!value.userData.shared)value.dispose()
   material.dispose()
  }
 })
}

// Shared GLSL. Points are measured in the turntable's space, where the car is
// 4.5 units long on z, centred on x=0, standing on y=0, nose toward z*uFront.
//
// Body pieces follow the turntable: the nose faces the camera first, then the
// right side, the tail, the left side, and the roof when the nose comes round
// again. Glass pieces: windshield, right windows, rear window, left windows.
const SHARED=`uniform float uFilm,uFront,uGlass,uWork,uReveal;
uniform vec3 uTool;
float piece(vec3 p){
 float f=uFront*p.z/2.25;                // 1 at the nose, -1 at the tail
 if(p.y>.98&&f<.42&&f>-.62)return 4.;    // roof
 if(f>.42)return 0.;                     // bonnet and front bumper
 if(f<=-.62)return 2.;                   // tail: rear bumper and boot or engine lid
 return p.x*uFront<0.?1.:3.;             // right side, then left side
}
float glassPiece(vec3 p){
 // Glass below the waist line (lamp covers, markers) is never filmed.
 if(p.y<.78)return 9.;
 float f=uFront*p.z/2.25;
 if(f>.12)return 0.;
 if(f<-.25&&abs(p.x)<.55)return 2.;
 return p.x*uFront<0.?1.:3.;
}
float progressOf(float counter,float index){return counter<-.5?1.:clamp(counter-index,0.,1.);}
vec3 directionOf(float i,vec3 p){
 if(i<.5)return normalize(vec3(0.,.6,uFront));
 if(i<1.5)return normalize(vec3(-uFront,.3,0.));
 if(i<2.5)return normalize(vec3(0.,.4,-uFront));
 if(i<3.5)return normalize(vec3(uFront,.3,0.));
 return vec3(0.,1.,0.);
}
// 1 where the tool job is done: earlier panels, and a circle round the tool
// in the panel being worked on.
float workDone(vec3 p){
 if(uWork<-.5)return 1.;
 float i=piece(p),current=floor(uWork);
 if(uWork>=4.999||i<current)return 1.;
 if(i>current)return 0.;
 return 1.-smoothstep(uReveal-.1,uReveal,distance(p,uTool));
}
float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){
 vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
`

// The paint's own effects, added to the physical material's fragment shader.
const PAINT=`uniform float uStripeOn,uWrapOn,uSwirl,uDirt,uFoam,uRinse,uRain,uCoat,uPolish;
uniform vec3 uStripe,uWrap;
varying vec3 vCarPos,vCarNormal;
// Coordinates across the surface, picked by which way it faces.
vec2 surfaceUv(vec3 p,vec3 n){
 vec3 a=abs(n);
 return a.y>.6?p.xz:a.x>a.z?p.zy:p.xy;
}
// Swirl marks: fine circular scratches round random centres, as left by a
// dirty wash mitt or a poor machine polish.
float swirls(vec2 uv){
 float lines=0.;
 vec2 cell=floor(uv*3.);
 for(int dx=-1;dx<=1;dx++)for(int dy=-1;dy<=1;dy++){
  vec2 c=cell+vec2(dx,dy);
  float h=hash(vec3(c,7.));
  vec2 centre=(c+vec2(hash(vec3(c,1.)),hash(vec3(c,2.))))/3.;
  float d=length(uv-centre);
  float ring=abs(fract(d*55.+h*9.)-.5);
  float arc=step(.55,fract(atan(uv.y-centre.y,uv.x-centre.x)*.8+h*6.));
  lines+=(1.-smoothstep(.0,.08,ring))*arc*(1.-smoothstep(.12,.4,d))*step(.35,h);
 }
 return min(lines,1.);
}
// Water beads: round drops on a jittered grid, with a bright highlight on
// top and a darker rim, as on a freshly coated car.
float beads(vec2 uv,out float highlight){
 vec2 g=uv*16.,cell=floor(g),f=fract(g)-.5;
 float h=hash(vec3(cell,3.));
 vec2 o=(vec2(hash(vec3(cell,4.)),hash(vec3(cell,5.)))-.5)*.5;
 float r=mix(.12,.3,h)*step(.25,h);
 float d=length(f-o);
 highlight=(1.-smoothstep(.0,r*.45,length(f-o-vec2(-.05,.08))))*step(d,r);
 return 1.-smoothstep(r*.8,r,d);
}
`

export type CarStage=ReturnType<typeof createCarStage>

// A car on a studio turntable. The caller sets the pose, the look and the
// tools, then asks for a render; the stage only re-renders on its own when
// its size changes.
// lite: phones and small screens. No shadow map and a lower pixel ratio.
// effects: the optional shader effects this stage needs. Each one left out is
// not compiled, which keeps the first frame quick.
export type Effect='swirl'|'rain'|'dirt'|'dust'|'glass'
// floor: false leaves out the turntable disc, for a car on the page's own floor.
// ramp: a road with a ramp at the far end, for the hero's drift.
export function createCarStage(mount:HTMLElement,{mirror:useMirror=true,lite=false,floor=true,ramp=false,effects=[] as Effect[],onStatus=(_:string)=>{},onReady=()=>{}}={}){
 const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'})
 renderer.setPixelRatio(Math.min(devicePixelRatio,lite?1.25:2))
 // Neutral keeps paint colours true; ACES shifts dark paints and whites.
 renderer.toneMapping=THREE.NeutralToneMapping
 renderer.toneMappingExposure=1.2
 renderer.shadowMap.enabled=!lite
 renderer.shadowMap.type=THREE.PCFSoftShadowMap
 renderer.outputColorSpace=THREE.SRGBColorSpace
 // Reading shader logs waits for the GPU to finish compiling; only do it
 // while developing.
 renderer.debug.checkShaderErrors=process.env.NODE_ENV!=='production'
 renderer.domElement.style.cssText='display:block;width:100%;height:100%'
 mount.appendChild(renderer.domElement)
 const contextLost=(event:Event)=>{
  event.preventDefault()
  onStatus('The graphics card ran out of memory.')
 }
 renderer.domElement.addEventListener('webglcontextlost',contextLost)

 const scene=new THREE.Scene()
 const environment=new THREE.PMREMGenerator(renderer)
 const room=studioEnvironment()
 scene.environment=environment.fromScene(room,.02).texture
 dispose(room)
 const camera=new THREE.PerspectiveCamera(30,1,.02,180)
 const target=new THREE.Vector3(0,.55,0)

 // Turntable: a dark disc with a blue rim light, matching the site.
 const turntable=new THREE.Group()
 turntable.rotation.order='YXZ'
 scene.add(turntable)
 const disc=new THREE.Mesh(new THREE.CylinderGeometry(2.75,2.8,.08,96,1,true),
  new THREE.MeshPhysicalMaterial({color:'#0b1220',metalness:.7,roughness:.3,clearcoat:.6}))
 disc.position.y=-.04
 turntable.add(disc)
 // The disc top is a real mirror under a tinted, partly transparent coat, so
 // the car reflects in it like a polished floor. Phones skip the mirror: it
 // renders the whole scene a second time.
 let mirror:Reflector|null=null
 if(useMirror){
  mirror=new Reflector(new THREE.CircleGeometry(2.75,96),{
   textureWidth:1024,textureHeight:1024,color:new THREE.Color('#7d8794'),clipBias:.003
  })
  mirror.rotation.x=-Math.PI/2
  mirror.position.y=-.001
  turntable.add(mirror)
 }
 const coat=new THREE.Mesh(new THREE.CircleGeometry(2.75,96),
  new THREE.MeshPhysicalMaterial({color:'#1c2633',metalness:.2,roughness:.38,transparent:true,opacity:useMirror?.72:.96,clearcoat:1,clearcoatRoughness:.08}))
 coat.rotation.x=-Math.PI/2
 coat.position.y=.001
 turntable.add(coat)

 // One soft key light casts the car's shadow onto the turntable.
 const key=new THREE.DirectionalLight('#ffffff',1.1)
 key.position.set(2.5,9,3)
 key.castShadow=true
 key.shadow.mapSize.set(2048,2048)
 Object.assign(key.shadow.camera,{left:-3.4,right:3.4,top:3.4,bottom:-3.4,near:1,far:20})
 key.shadow.bias=-.0004
 key.shadow.radius=5
 scene.add(key)
 // A warm cabin light, only on while the camera is inside.
 const cabinLight=new THREE.PointLight('#fff3e0',0,3,1.5)
 turntable.add(cabinLight)
 const catcher=new THREE.Mesh(new THREE.CircleGeometry(2.75,96),new THREE.ShadowMaterial({opacity:.55}))
 catcher.rotation.x=-Math.PI/2
 catcher.position.y=.003
 catcher.receiveShadow=true
 turntable.add(catcher)
 const rim=new THREE.Mesh(new THREE.TorusGeometry(2.78,.012,8,160),new THREE.MeshBasicMaterial({color:'#3d8bff'}))
 rim.rotation.x=Math.PI/2
 turntable.add(rim)
 if(!floor){disc.visible=coat.visible=rim.visible=false;catcher.material.opacity=.4}
 const road=ramp?buildRoad():null
 if(road)scene.add(road.group)
 const shadow=new THREE.Mesh(new THREE.PlaneGeometry(5.4,2.8),
  new THREE.MeshBasicMaterial({map:contactShadow(),transparent:true,depthWrite:false}))
 shadow.rotation.x=-Math.PI/2
 shadow.position.y=.004
 turntable.add(shadow)

 const uniforms={
  uCarSpace:{value:new THREE.Matrix4()},
  uCarToWorld:{value:new THREE.Matrix4()},
  uFront:{value:1},
  uStripeOn:{value:0},uStripe:{value:new THREE.Color('#1d5cff')},
  uFilm:{value:-1},uWrapOn:{value:0},uWrap:{value:new THREE.Color('#5a0f1c')},
  uWork:{value:-1},uCoat:{value:0},uPolish:{value:0},uReveal:{value:0},uTool:{value:new THREE.Vector3()},
  uSwirl:{value:0},uDirt:{value:0},uFoam:{value:0},uRinse:{value:-1},uRain:{value:0},
  uGlass:{value:-1},uGlassTint:{value:0},uGlassColor:{value:new THREE.Color('#0b0f14')},uGlassSheen:{value:0},
  uDust:{value:0},uDustDone:{value:-1},
 }
 const carVaryings=(shader:THREE.WebGLProgramParametersWithUniforms)=>{
  shader.vertexShader='uniform mat4 uCarSpace;\nvarying vec3 vCarPos,vCarNormal;\n'+shader.vertexShader.replace('#include <project_vertex>',
   `#include <project_vertex>
   vCarPos=(uCarSpace*modelMatrix*vec4(transformed,1.0)).xyz;
   vCarNormal=normalize((uCarSpace*modelMatrix*vec4(objectNormal,0.0)).xyz);`)
 }

 // Metallic base coat under a hard clear coat, as on real car paint.
 const body=new THREE.MeshPhysicalMaterial({color:'#08090b',metalness:.62,...finishes.Gloss,clearcoat:1,envMapIntensity:1.5})
 Object.assign(body,{defines:{...(effects.includes('swirl')&&{USE_SWIRL:''}),...(effects.includes('rain')&&{USE_RAIN:''}),...(effects.includes('dirt')&&{USE_DIRT:''})}})
 body.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,uniforms)
  carVaryings(shader)
  shader.fragmentShader=SHARED+PAINT+shader.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
   vec3 n=normalize(vCarNormal);
   vec2 suv=surfaceUv(vCarPos,n);
   // Two stripes 22 cm wide with an 8 cm gap down the middle.
   {
    float side=abs(vCarPos.x),edge=max(fwidth(side),.002);
    float band=smoothstep(.04-edge,.04+edge,side)*(1.-smoothstep(.26-edge,.26+edge,side));
    diffuseColor.rgb=mix(diffuseColor.rgb,uStripe,band*uStripeOn);
   }
   // Film: a panel is covered the moment its piece lands.
   float k=progressOf(uFilm,piece(vCarPos));
   float filmCover=uFilm<-.5?1.:smoothstep(.86,.98,k);
   float landing=uFilm<-.5?0.:smoothstep(.8,.92,k)*(1.-smoothstep(.94,1.,k));
   // Vinyl: the wrap colour replaces the paint where its piece has landed.
   diffuseColor.rgb=mix(diffuseColor.rgb,uWrap,filmCover*uWrapOn*step(-.5,uFilm));
   float done=workDone(vCarPos);
   // Detailing: road grime, heavier low down, under a layer of snow foam.
   // The rinse clears both from the roof down.
   float grime=0.,foamed=0.;
   #ifdef USE_DIRT
   float rinsed=uRinse<-.5?0.:step(mix(1.7,-.2,uRinse),vCarPos.y);
   grime=uDirt*(1.-rinsed)*(.45+.55*noise(vCarPos*7.))*(1.-.45*smoothstep(.2,1.2,vCarPos.y));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.36,.29),grime*.7);
   foamed=uFoam*(1.-rinsed)*step(noise(vCarPos*3.)*.7+.15,uFoam*1.1);
   float bubbles=.82+.18*noise(vCarPos*70.);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.96)*bubbles,foamed);
   #endif`)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   // Bare paint before film or coating is slightly hazy; finished paint is glassy.
   float finished=uFilm>-.5?filmCover:uCoat>.5?done:1.;
   roughnessFactor=mix(min(1.,roughnessFactor+.12),roughnessFactor*(uCoat>.5?.2:.35),finished);
   roughnessFactor=mix(roughnessFactor,1.,max(grime*.8,foamed));`)
   .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   // A soft blue flash where a film piece settles.
   totalEmissiveRadiance+=vec3(.25,.55,1.)*landing*.35;
   // Fresh coating flashes with a faint rainbow at the edge of the wipe.
   if(uCoat>.5&&uWork>-.5&&uWork<4.999){
    float edgeBand=1.-smoothstep(.0,.12,abs(distance(vCarPos,uTool)-uReveal+.05));
    totalEmissiveRadiance+=(.5+.5*cos(6.2831*(vCarPos.x*2.+vec3(0.,.33,.67))))*edgeBand*.12*step(piece(vCarPos),floor(uWork)+.5)*step(floor(uWork)-.5,piece(vCarPos));
   }
   // Swirl marks catch the light until the polisher has passed.
   float scratches=0.;
   #ifdef USE_SWIRL
   scratches=uSwirl>0.?swirls(suv)*uSwirl*(1.-(uPolish>.5?done:0.)):0.;
   totalEmissiveRadiance+=vec3(.55,.58,.62)*scratches*.11;
   #endif
   // Water beads on top-facing and side surfaces.
   #ifdef USE_RAIN
   float shine=0.;
   float bead=uRain>0.?beads(suv,shine)*uRain*step(-.2,n.y):0.;
   diffuseColor.rgb*=1.-bead*.35;
   totalEmissiveRadiance+=vec3(1.)*shine*uRain*.9;
   #endif`)
   .replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
   material.clearcoatRoughness=mix(.3,material.clearcoatRoughness,finished);
   material.clearcoatRoughness=min(1.,material.clearcoatRoughness+scratches*.5);
   material.clearcoat*=1.-max(foamed,grime*.6);`)
 }

 // Film pieces: a copy of each painted (or glass) part. A panel's copy starts
 // away from the car, flies in and settles on its panel, then fades as the
 // surface under it takes on the film. Each copy is made of whole triangles
 // that carry their centre, so a triangle never stretches across panels.
 function filmMaterial(kind:'body'|'glass'){
  const material=new THREE.MeshPhysicalMaterial({color:'#9cc8ff',metalness:0,roughness:.04,clearcoat:1,
   transparent:true,opacity:.26,depthWrite:false,side:THREE.DoubleSide,envMapIntensity:1.6})
  const glass=kind==='glass',counter=glass?'uGlass':'uFilm'
  // Both kinds share this function's source, which three.js uses to reuse
  // compiled programs; a key per kind keeps their shaders apart.
  material.customProgramCacheKey=()=>'film-'+kind
  material.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,uniforms)
   shader.vertexShader=SHARED+`uniform mat4 uCarSpace,uCarToWorld;\nattribute vec3 aCenter;\n${glass?'attribute float aPiece;\n':''}varying float vPiece;\n`+shader.vertexShader.replace('#include <project_vertex>',`
    vec4 carPoint=uCarSpace*modelMatrix*vec4(transformed,1.0);
    vec3 carCenter=(uCarSpace*modelMatrix*vec4(aCenter,1.0)).xyz;
    // Glass pieces know their window (worked out once, at load).
    float index=${glass?'aPiece':'piece(carCenter)'};
    float k=progressOf(${counter},index);
    vPiece=${counter}<-.5?0.:k;
    // Ease out: fast from far away, slowing as it meets the panel.
    float away=1.-clamp(k/.86,0.,1.);
    carPoint.xyz+=directionOf(index,carCenter)*away*away*${kind==='body'?'1.9':'1.1'};
    vec4 mvPosition=viewMatrix*uCarToWorld*carPoint;
    gl_Position=projectionMatrix*mvPosition;`)
   shader.fragmentShader=(glass?'uniform float uGlassTint,uGlassSheen;\nuniform vec3 uGlassColor;\n':'')+'varying float vPiece;\n'+shader.fragmentShader
    .replace('#include <color_fragment>',glass?`#include <color_fragment>
    // Hidden before its turn and visible in flight. Once it has settled on
    // its window it stays there as the tint, cut to that window's shape.
    float show=smoothstep(.0,.12,vPiece);
    if(show<.01)discard;
    float settled=smoothstep(.86,.98,vPiece);
    diffuseColor.rgb=mix(diffuseColor.rgb,uGlassColor,settled);
    diffuseColor.a=mix(diffuseColor.a*show,uGlassTint*.9,settled);`:`#include <color_fragment>
    // Hidden before its turn, visible in flight, gone once it has settled.
    float show=smoothstep(.0,.12,vPiece)*(1.-smoothstep(.9,1.,vPiece));
    if(show<.01)discard;
    diffuseColor.a*=show;`)
    .replace('#include <emissivemap_fragment>',glass?`#include <emissivemap_fragment>
    totalEmissiveRadiance+=diffuseColor.rgb*.18*(1.-settled)+vec3(.45,.35,1.)*uGlassSheen*settled*.25;`:`#include <emissivemap_fragment>
    totalEmissiveRadiance+=diffuseColor.rgb*.18;`)
  }
  return material
 }
 const bodyFilm=filmMaterial('body'),glassFilm=filmMaterial('glass')

 // Cabin parts gather dust until the detailer has cleaned them: the seats
 // first, then the dashboard.
 function cabinShader(material:THREE.MeshStandardMaterial){
  material.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,uniforms)
   carVaryings(shader)
   shader.fragmentShader=SHARED+'uniform float uDust,uDustDone;\nvarying vec3 vCarPos,vCarNormal;\n'+shader.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
    float dusty=0.;
    if(uDust>0.){
     float f=uFront*vCarPos.z/2.25;
     float cabin=step(abs(vCarPos.x),.78)*step(.28,vCarPos.y)*step(vCarPos.y,1.2)*step(abs(f),.62);
     float region=f>.16?1.:0.;
     float clean=uDustDone<-.5?0.:region<floor(uDustDone)?1.:region>floor(uDustDone)?0.:1.-smoothstep(uReveal-.08,uReveal,distance(vCarPos,uTool));
     if(uDustDone>=1.999)clean=1.;
     dusty=uDust*cabin*(1.-clean)*(.5+.5*noise(vCarPos*22.));
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.5,.43),dusty*.75);
    }`)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=mix(roughnessFactor,1.,dusty);`)
  }
 }

 // Downloaded models use the heaviest material type for every part, with
 // glass transmission and specular layers. Dozens of those shaders can exhaust
 // the GPU, so every part but the paint becomes a standard material with the
 // same maps and colours, plus the glass tint or cabin dust effect.
 function lighten(source:THREE.Material,glass:boolean){
  const old=source as THREE.MeshPhysicalMaterial
  if(!(old as THREE.MeshStandardMaterial).isMeshStandardMaterial)return source
  const lite=new THREE.MeshStandardMaterial({
   name:old.name,color:old.color,map:old.map,normalMap:old.normalMap,normalScale:old.normalScale,
   roughness:glass?.05:old.roughness,roughnessMap:old.roughnessMap,metalness:old.metalness,metalnessMap:old.metalnessMap,
   aoMap:old.aoMap,emissive:old.emissive,emissiveMap:old.emissiveMap,emissiveIntensity:old.emissiveIntensity,
   alphaMap:old.alphaMap,alphaTest:old.alphaTest,side:old.side,
   transparent:glass||old.transparent,opacity:glass?Math.min(old.opacity,.38):old.opacity,
   depthWrite:glass?false:old.depthWrite,envMapIntensity:glass?1.6:1,
  })
  if(!glass&&effects.includes('dust'))cabinShader(lite)
  old.dispose()
  return lite
 }
 const isGlass=(material:THREE.MeshPhysicalMaterial,name:string)=>
  !/light|lamp|red|orange|mirror/i.test(name)&&((material.transmission??0)>0||/glass|window|glas/i.test(name))

 // Tools and sprays live on the turntable, in the car's own space.
 const tools=createTools()
 for(const tool of Object.values(tools))turntable.add(tool.group)
 const sprays={
  mist:new Spray(220,'#dcefff',.025,.7),
  foam:new Spray(520,'#ffffff',.07,.9),
  water:new Spray(420,'#bfe3ff',.03,.75),
  rain:new Spray(360,'#cfe8ff',.035,.8),
  heat:new Spray(80,'#ffb066',.03,.35),
  uv:new Spray(260,'#a98bff',.03,.85),
  smoke:new Spray(220,'#d9e0ea',.55,.2),
 }
 for(const spray of Object.values(sprays))turntable.add(spray.points)

 let disposed=false,compiled=false,car:THREE.Object3D|null=null,request=0
 // A shader compile in progress. three.js polls its programs until they are
 // ready, so nothing may be disposed until it has finished.
 let compiling:Promise<void>|null=null
 let pose:Pose={turn:-.7,distance:9.2,height:1.25,offset:0}
 let width=0,height=0
 // After loading: the car's size and its parts by kind, for tool paths.
 const size=new THREE.Vector3(4.5,1.3,1.9)
 let paintMeshes:THREE.Mesh[]=[],glassMeshes:THREE.Mesh[]=[],cabinMeshes:THREE.Mesh[]=[]
 const paths=new Map<PathName,Sample[]>()

 function load(model:CarModel){
  const ticket=++request
  onStatus('Loading the 3D model…')
  loadModel(model.id).then(next=>{
   if(disposed||ticket!==request){dispose(next);return}
   let normalMap:THREE.Texture|null=null
   const lite=new Map<THREE.Material,THREE.Material>()
   const paint:THREE.Mesh[]=[],glass:THREE.Mesh[]=[],cabin:THREE.Mesh[]=[]
   next.updateMatrixWorld(true)
   next.traverse(object=>{
    const part=object as THREE.Mesh
    if(part.isMesh&&model.cut&&!model.paint.test((part.material as THREE.Material).name)&&(!model.cutOnly||model.cutOnly.test(part.name)))cutBoxes(part,model.cut)
   })
   next.traverse(object=>{
    const mesh=object as THREE.Mesh
    // Skip the film copies this loop adds as it goes.
    if(!mesh.isMesh||mesh.name==='film-piece')return
    const material=mesh.material as THREE.MeshPhysicalMaterial
    if(model.hide.test(mesh.name)||model.hide.test(object.parent?.name||'')||model.hide.test(material.name)){mesh.visible=false;return}
    let film:THREE.Material|null=null
    if(model.paint.test(material.name)){
     // Keep the model's own normal map so panel detail stays.
     normalMap??=material.normalMap
     mesh.material=body
     paint.push(mesh);film=bodyFilm
    }else{
     const glassy=isGlass(material,material.name+' '+mesh.name)
     const swap=lite.get(material)??lighten(material,glassy)
     lite.set(material,swap)
     mesh.material=swap
     if(glassy)glass.push(mesh);else cabin.push(mesh)
    }
    if(film){
     const copy=new THREE.Mesh(pieceGeometry(mesh.geometry),film)
     copy.name='film-piece'
     copy.renderOrder=2
     copy.frustumCulled=false
     mesh.add(copy)
    }
    mesh.castShadow=true
   })
   // Every model arrives at its own scale and facing. Turn it so its length
   // runs along z, scale it to one car length and stand it on the disc.
   const wrapper=new THREE.Group()
   wrapper.add(next)
   let box=new THREE.Box3().setFromObject(next)
   let extent=box.getSize(new THREE.Vector3())
   if(extent.x>extent.z)next.rotation.y=Math.PI/2
   next.updateMatrixWorld(true)
   box=new THREE.Box3().setFromObject(next)
   extent=box.getSize(new THREE.Vector3())
   next.scale.multiplyScalar(4.5/Math.max(extent.x,extent.z))
   next.updateMatrixWorld(true)
   box=new THREE.Box3().setFromObject(next)
   const center=box.getCenter(new THREE.Vector3())
   next.position.x-=center.x;next.position.z-=center.z;next.position.y-=box.min.y
   box.getSize(size)
   next.updateMatrixWorld(true)
   if(effects.includes('glass'))fitWindowFilm(glass,size,model.front,glassFilm)
   if(car){
    const old=car,drop=()=>dispose(old,[body,bodyFilm,glassFilm])
    turntable.remove(old)
    if(compiling)compiling.then(drop);else drop()
   }
   body.normalMap=normalMap
   body.needsUpdate=true
   uniforms.uFront.value=model.front
   car=wrapper
   turntable.add(car)
   paintMeshes=paint;glassMeshes=glass;cabinMeshes=cabin
   paths.clear()
   // Compile the shaders off the main thread where the browser can, so the
   // page keeps scrolling while the car gets ready.
   // Tools and sprays are hidden until a scene uses them; show them while
   // compiling so their shaders are ready too. Nothing renders meanwhile:
   // a render would finish the compile on the main thread.
   compiled=false
   const extras=[...Object.values(tools).map(tool=>tool.group),...Object.values(sprays).map(spray=>spray.points)]
   extras.forEach(object=>object.visible=true)
   const ready=()=>{
    extras.forEach(object=>object.visible=false)
    if(disposed||ticket!==request)return
    compiled=true
    onStatus('');render();onReady()
   }
   // On wide screens the mirror draws the scene again into its own texture
   // with other shader variants; compile those too, or the first frames
   // stall the page while they link.
   const jobs=[renderer.compileAsync(scene,camera)]
   if(mirror){
    const was=renderer.getRenderTarget()
    renderer.setRenderTarget(mirror.getRenderTarget())
    mirror.visible=false
    jobs.push(renderer.compileAsync(scene,camera))
    mirror.visible=true
    renderer.setRenderTarget(was)
   }
   const job:Promise<void>=Promise.all(jobs).then(ready,ready).then(()=>{if(compiling===job)compiling=null})
   compiling=job
  },()=>{if(ticket===request)onStatus('The 3D model could not be loaded.')})
 }

 // Tool paths: rays cast at the car from outside (or, in the cabin, from
 // above the seats), in rows that zig-zag across the panel like a real
 // installer's strokes. Found once per path and kept.
 const raycaster=new THREE.Raycaster()
 function surfacePath(name:PathName):Sample[]{
  const cached=paths.get(name)
  if(cached)return cached
  const F=uniforms.uFront.value,W=size.x/2,H=size.y
  const rays:[THREE.Vector3,THREE.Vector3][]=[]
  const count=36
  for(let i=0;i<count;i++){
   const s=i/(count-1)
   const rows=name==='windshield'||name==='rearGlass'||name==='seats'||name==='dash'||name==='roof'||name==='rear'||name==='right'||name==='left'?2:3
   const row=Math.min(rows-1,Math.floor(s*rows)),l0=s*rows-row,l=row%2?1-l0:l0
   const down=new THREE.Vector3(0,-1,0)
   const side=(sign:number,y:number,z:number):[THREE.Vector3,THREE.Vector3]=>[new THREE.Vector3(sign*3,y,z),new THREE.Vector3(-sign,0,0)]
   switch(name){
    case 'front':rays.push([new THREE.Vector3((-.55+1.1*l)*W,H+2,F*(1.75-row*.24)),down]);break
    case 'roof':rays.push([new THREE.Vector3((row?.2:-.2)*W,H+2,F*(.25-1.05*l)),down]);break
    case 'right':rays.push(side(-F,H*(.54-row*.16),F*(1.3-2.6*l)));break
    case 'left':rays.push(side(F,H*(.54-row*.16),F*(1.3-2.6*l)));break
    case 'rear':rays.push([new THREE.Vector3((-.6+1.2*l)*W,H*(.62-row*.17),-F*4),new THREE.Vector3(0,0,F)]);break
    case 'windshield':rays.push([new THREE.Vector3((-.5+1*l)*W*.8,H+2,F*(.6-row*.14)),down]);break
    case 'rearGlass':rays.push([new THREE.Vector3((-.5+1*l)*W*.8,H+2,-F*(.78+row*.14)),down]);break
    case 'glassRight':rays.push(side(-F,H*.8-row*.07,F*(.35-.95*l)));break
    case 'glassLeft':rays.push(side(F,H*.8-row*.07,F*(.35-.95*l)));break
    case 'seats':rays.push([new THREE.Vector3((-.5+1*l)*W*.7,H*.8,-F*(.2+row*.25)),down]);break
    case 'dash':rays.push([new THREE.Vector3((-.55+1.1*l)*W*.8,H*.75,-F*.2),new THREE.Vector3(0,-.3,F).normalize()]);break
   }
  }
  const targets=name.startsWith('glass')||name==='windshield'||name==='rearGlass'?glassMeshes:name==='seats'||name==='dash'?cabinMeshes:paintMeshes
  // Cast in the car's own space: turn the turntable back to zero meanwhile.
  const turn=turntable.rotation.y
  turntable.rotation.y=0;turntable.updateMatrixWorld(true)
  const samples:Sample[]=[]
  for(const [origin,direction] of rays){
   raycaster.set(origin,direction)
   const hit=raycaster.intersectObjects(targets,false).find(h=>(h.object as THREE.Mesh).visible)
   if(!hit||!hit.face){if(samples.length)samples.push({...samples[samples.length-1]});continue}
   const normal=hit.face.normal.clone().transformDirection(hit.object.matrixWorld)
   if(normal.dot(direction)>0)normal.negate()
   samples.push({position:hit.point.clone(),normal,tangent:new THREE.Vector3()})
  }
  turntable.rotation.y=turn;turntable.updateMatrixWorld(true)
  for(let i=0;i<samples.length;i++){
   const a=samples[Math.max(0,i-1)].position,b=samples[Math.min(samples.length-1,i+1)].position
   samples[i].tangent.subVectors(b,a)
   if(samples[i].tangent.lengthSq()<1e-6)samples[i].tangent.set(0,0,1)
   samples[i].tangent.normalize()
  }
  if(!samples.length)samples.push({position:new THREE.Vector3(0,H,0),normal:new THREE.Vector3(0,1,0),tangent:new THREE.Vector3(0,0,1)})
  paths.set(name,samples)
  return samples
 }
 function sample(name:PathName,t:number):Sample{
  const samples=surfacePath(name)
  const x=Math.min(1,Math.max(0,t))*(samples.length-1),i=Math.floor(x),f=x-i
  const a=samples[i],b=samples[Math.min(samples.length-1,i+1)]
  return {position:a.position.clone().lerp(b.position,f),normal:a.normal.clone().lerp(b.normal,f).normalize(),tangent:a.tangent.clone().lerp(b.tangent,f).normalize()}
 }

 // Places a tool on a path. lift raises it off the surface (as it comes and
 // goes); spin turns a polisher pad.
 const basis=new THREE.Matrix4(),side=new THREE.Vector3(),forward=new THREE.Vector3()
 function placeTool(name:ToolName,path:PathName,t:number,{visible=true,lift=0,spin=0,scale=1}={}){
  const tool:Tool=tools[name]
  if(!visible){tool.group.visible=false;return}
  const s=sample(path,t)
  side.crossVectors(s.normal,s.tangent).normalize()
  forward.crossVectors(side,s.normal).normalize()
  basis.makeBasis(side,s.normal,forward)
  tool.group.quaternion.setFromRotationMatrix(basis)
  tool.group.position.copy(s.position).addScaledVector(s.normal,.004+lift)
  if(tool.spin)tool.spin.rotation.y=spin
  tool.group.scale.setScalar(scale)
  tool.group.visible=true
  uniforms.uTool.value.copy(s.position)
  return {sample:s,nozzle:tool.nozzle?tool.nozzle.clone().applyQuaternion(tool.group.quaternion).add(tool.group.position):s.position}
 }
 function hideTools(){for(const tool of Object.values(tools))tool.group.visible=false;for(const spray of Object.values(sprays))spray.hide()}

 function setLook(look:Partial<Look>){
  const l={...plainLook,...look}
  uniforms.uFilm.value=l.film
  bodyFilm.color.set(l.filmColor);bodyFilm.opacity=l.filmOpacity
  glassFilm.color.set(l.filmColor);glassFilm.opacity=l.filmOpacity
  uniforms.uWrapOn.value=l.wrap?1:0
  if(l.wrap)uniforms.uWrap.value.set(l.wrap)
  uniforms.uWork.value=l.work
  uniforms.uCoat.value=l.workMode==='coat'?1:0
  uniforms.uPolish.value=l.workMode==='polish'?1:0
  uniforms.uReveal.value=l.reveal
  uniforms.uSwirl.value=l.swirl;uniforms.uDirt.value=l.dirt;uniforms.uFoam.value=l.foam
  uniforms.uRinse.value=l.rinse;uniforms.uRain.value=l.rain
  uniforms.uGlass.value=l.glass;uniforms.uGlassTint.value=l.glassTint
  uniforms.uGlassColor.value.set(l.glassColor);uniforms.uGlassSheen.value=l.glassSheen
  uniforms.uDust.value=l.dust;uniforms.uDustDone.value=l.dustDone
 }

 function resize(){
  width=mount.clientWidth;height=mount.clientHeight
  if(!width||!height)return
  renderer.setSize(width,height,false)
  camera.aspect=width/height
  render()
 }
 const orbit=new THREE.Vector3(),look=new THREE.Vector3(),inPos=new THREE.Vector3(),inLook=new THREE.Vector3()
 function render(){
  if(disposed||!width||!compiled)return
  turntable.rotation.y=pose.turn
  turntable.position.set(pose.carX??0,pose.carY??0,pose.carZ??0)
  turntable.rotation.x=-(pose.pitch??0)
  turntable.rotation.z=pose.roll??0
  turntable.updateMatrixWorld()
  uniforms.uCarToWorld.value.copy(turntable.matrixWorld)
  uniforms.uCarSpace.value.copy(turntable.matrixWorld).invert()
  const inside=pose.inside?.mix??0
  // offset moves the car sideways on screen, as a share of the width.
  if(pose.offset&&inside<.01)camera.setViewOffset(width,height,-width*pose.offset*(1-inside),0,width,height)
  else camera.clearViewOffset()
  const angle=pose.orbit??.9
  orbit.set(Math.sin(angle)*pose.distance,pose.height,Math.cos(angle)*pose.distance)
  look.copy(target)
  if(pose.lookY!==undefined)look.y=pose.lookY
  if(pose.inside&&inside>0){
   inPos.set(...pose.inside.from).applyMatrix4(turntable.matrixWorld)
   inLook.set(...pose.inside.to).applyMatrix4(turntable.matrixWorld)
   // Swing in along a curve: the camera drops toward the door line first.
   const e=inside*inside*(3-2*inside)
   orbit.lerp(inPos,e);look.lerp(inLook,e)
   camera.fov=30+28*e
   cabinLight.position.set(0,size.y*.85,0)
   cabinLight.intensity=e*1.6
  }else{camera.fov=30;cabinLight.intensity=0}
  camera.updateProjectionMatrix()
  camera.position.copy(orbit)
  camera.lookAt(look)
  renderer.render(scene,camera)
 }
 const sizer=new ResizeObserver(resize)
 sizer.observe(mount)

 return {
  load,render,setLook,placeTool,hideTools,sprays,sample,
  get aspect(){return camera.aspect},
  get size(){return size},
  get front(){return uniforms.uFront.value},
  setPose(next:Partial<Pose>){pose={...pose,...next}},
  setPaint(color:string){
   body.color.set(color)
   // Light paints have little metal flake; at full metalness white reads as chrome.
   const {l}=body.color.getHSL({h:0,s:0,l:0})
   body.metalness=l>.45?.12:.62
  },
  setFinish(finish:Finish){Object.assign(body,finishes[finish]);body.needsUpdate=true},
  setStripes(on:boolean){uniforms.uStripeOn.value=on?1:0},
  setFilm(value:number){uniforms.uFilm.value=value},
  // How dark the tyre marks from the drift are, 0 to 1.
  setSkid(value:number){if(road)road.skid.opacity=value*.85},
  dispose(){
   disposed=true
   sizer.disconnect()
   renderer.domElement.remove()
   if(compiling)compiling.then(teardown);else teardown()
  },
 }
 function teardown(){
   environment.dispose();mirror?.dispose();scene.environment?.dispose()
   scene.traverse(object=>{
    const mesh=object as THREE.Mesh
    mesh.geometry?.dispose()
    const materials=Array.isArray(mesh.material)?mesh.material:mesh.material?[mesh.material]:[]
    materials.forEach(material=>material.dispose())
   })
   renderer.dispose()
   // Give the GPU context back now; phones run out if they wait for the
   // garbage collector. Our own listener must not report this as a failure.
   renderer.domElement.removeEventListener('webglcontextlost',contextLost)
   renderer.forceContextLoss()
 }
}

// The hero's set: a dark road from the viewer into the tunnel, a ramp up to
// a raised deck, blue light strips along the edges and tyre marks where the
// car drifts. RAMP_START to RAMP_END rise by RAMP_HEIGHT along -z.
export const RAMP={start:-14,end:-20,height:1}
export function buildRoad(){
 const group=new THREE.Group()
 const canvas=document.createElement('canvas')
 canvas.width=256;canvas.height=512
 const g=canvas.getContext('2d')!
 g.fillStyle='#0b0f16';g.fillRect(0,0,256,512)
 // Fine grain so the surface catches light like sealed concrete.
 for(let i=0;i<5000;i++){const v=12+Math.random()*16;g.fillStyle=`rgb(${v},${v+3},${v+9})`;g.fillRect(Math.random()*256,Math.random()*512,1.5,1.5)}
 // Dashed centre line.
 g.fillStyle='#2b4a77';for(let y=0;y<512;y+=128)g.fillRect(124,y,8,64)
 const texture=new THREE.CanvasTexture(canvas)
 texture.colorSpace=THREE.SRGBColorSpace
 texture.wrapS=texture.wrapT=THREE.RepeatWrapping
 const width=6.4
 const surface=(length:number)=>{
  const t=texture.clone();t.needsUpdate=true;t.repeat.set(1,length/8)
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,length),new THREE.MeshStandardMaterial({map:t,roughness:.32,metalness:.55,envMapIntensity:.8}))
  mesh.receiveShadow=true
  return mesh
 }
 const strip=new THREE.MeshBasicMaterial({color:'#3d8bff'})
 const edges=(mesh:THREE.Object3D,length:number)=>{
  for(const side of [-1,1]){const light=new THREE.Mesh(new THREE.BoxGeometry(.05,.03,length),strip);light.position.set(side*width/2,0,0);mesh.add(light)}
 }
 // Flat road: from behind the viewer to the foot of the ramp.
 const near=12,flatLength=near-RAMP.start
 const flat=surface(flatLength);flat.rotation.x=-Math.PI/2;flat.position.set(0,-.002,near-flatLength/2)
 const flatEdges=new THREE.Group();flatEdges.position.set(0,.015,near-flatLength/2);edges(flatEdges,flatLength);group.add(flat,flatEdges)
 // The ramp itself, a sloped deck on two dark side walls.
 const run=RAMP.start-RAMP.end,slope=Math.atan2(RAMP.height,run),rampLength=Math.hypot(run,RAMP.height)
 const deck=surface(rampLength)
 deck.rotation.x=-Math.PI/2+slope
 deck.position.set(0,RAMP.height/2,(RAMP.start+RAMP.end)/2)
 const deckEdges=new THREE.Group();deckEdges.rotation.x=slope;deckEdges.position.set(0,RAMP.height/2+.015,(RAMP.start+RAMP.end)/2);edges(deckEdges,rampLength)
 const wall=new THREE.MeshStandardMaterial({color:'#121a26',roughness:.5,metalness:.6})
 for(const side of [-1,1]){
  const shape=new THREE.Shape();shape.moveTo(0,0);shape.lineTo(run,0);shape.lineTo(run,RAMP.height);shape.closePath()
  const side3=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:.12,bevelEnabled:false}),wall)
  side3.rotation.y=Math.PI/2;side3.position.set(side*width/2-(side>0?0:.12),0,RAMP.start)
  group.add(side3)
 }
 group.add(deck,deckEdges)
 // Raised deck on into the tunnel.
 const deckLength=90+RAMP.end,deckZ=RAMP.end-deckLength/2
 const top=surface(deckLength);top.rotation.x=-Math.PI/2;top.position.set(0,RAMP.height,deckZ)
 const topEdges=new THREE.Group();topEdges.position.set(0,RAMP.height+.015,deckZ);edges(topEdges,deckLength)
 group.add(top,topEdges)
 // Tyre marks: two arcs where the car spins round.
 const marks=document.createElement('canvas')
 marks.width=marks.height=512
 const m=marks.getContext('2d')!
 m.strokeStyle='rgba(0,0,0,.9)';m.lineCap='round'
 for(const [r,w] of [[150,26],[205,26]] as const){m.lineWidth=w;m.beginPath();m.arc(256,300,r,Math.PI*1.05,Math.PI*1.95);m.stroke()}
 const skid=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(marks),transparent:true,opacity:0,depthWrite:false})
 const skidMesh=new THREE.Mesh(new THREE.PlaneGeometry(6,6),skid)
 skidMesh.rotation.x=-Math.PI/2;skidMesh.position.set(.6,.004,.2)
 group.add(skidMesh)
 return {group,skid,skidMesh}
}

// Removes the triangles whose centre falls in one of the boxes.
export function cutBoxes(mesh:THREE.Mesh,boxes:readonly Box6[]){
 const geometry=mesh.geometry,position=geometry.getAttribute('position')
 const index=geometry.index?Array.from(geometry.index.array):Array.from({length:position.count},(_,i)=>i)
 const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3()
 const kept:number[]=[]
 for(let i=0;i+2<index.length;i+=3){
  a.fromBufferAttribute(position,index[i]);b.fromBufferAttribute(position,index[i+1]);c.fromBufferAttribute(position,index[i+2])
  a.add(b).add(c).divideScalar(3).applyMatrix4(mesh.matrixWorld)
  if(boxes.some(q=>a.x>q[0]&&a.y>q[1]&&a.z>q[2]&&a.x<q[3]&&a.y<q[4]&&a.z<q[5]))continue
  kept.push(index[i],index[i+1],index[i+2])
 }
 if(kept.length<index.length)geometry.setIndex(kept)
}

// Window film: a copy of each window, cut to that window's own shape.
// Glass meshes often hold more than windows (lamp covers, mirror glass, an
// inner layer), so the glass is split into its separate islands and only
// the islands that are windows get film. Each island goes to one piece:
// 0 windshield, 1 right windows, 2 rear window, 3 left windows; a glass
// house modelled as one island is split by which way each triangle faces.
function fitWindowFilm(glass:THREE.Mesh[],size:THREE.Vector3,front:number,material:THREE.Material){
 const H=size.y,W=size.x/2,L=size.z/2
 const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),n=new THREE.Vector3(),m=new THREE.Vector3()
 for(const mesh of glass){
  if(/inside|interior|inner/i.test(mesh.name+' '+(mesh.material as THREE.Material).name))continue
  const geometry=pieceGeometry(mesh.geometry)
  const position=geometry.getAttribute('position'),count=position.count/3
  // Triangles in car space: centre, face normal.
  const centers:THREE.Vector3[]=[],normals:THREE.Vector3[]=[]
  for(let t=0;t<count;t++){
   a.fromBufferAttribute(position,t*3).applyMatrix4(mesh.matrixWorld)
   b.fromBufferAttribute(position,t*3+1).applyMatrix4(mesh.matrixWorld)
   c.fromBufferAttribute(position,t*3+2).applyMatrix4(mesh.matrixWorld)
   centers.push(m.copy(a).add(b).add(c).divideScalar(3).clone())
   normals.push(n.subVectors(c,b).cross(m.subVectors(a,b)).normalize().clone())
  }
  // Islands: triangles that share a corner (positions rounded to 0.1 mm).
  const parent=new Int32Array(count).map((_,i)=>i)
  const find=(i:number):number=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i}
  const corners=new Map<string,number>()
  for(let v=0;v<position.count;v++){
   const key=`${Math.round(position.getX(v)*1e4)},${Math.round(position.getY(v)*1e4)},${Math.round(position.getZ(v)*1e4)}`
   const t=Math.floor(v/3),seen=corners.get(key)
   if(seen===undefined)corners.set(key,t);else parent[find(t)]=find(seen)
  }
  const islands=new Map<number,number[]>()
  for(let t=0;t<count;t++){const r=find(t);let list=islands.get(r);if(!list)islands.set(r,list=[]);list.push(t)}
  const pieces=new Float32Array(position.count).fill(-1)
  for(const list of islands.values()){
   const box=new THREE.Box3()
   for(const t of list)box.expandByPoint(centers[t])
   const mid=box.getCenter(new THREE.Vector3()),span=box.getSize(new THREE.Vector3())
   // Not a window: below the waist (lamps), past the body's side (mirror
   // glass), at the very nose or tail (lamp covers), or a tiny chip.
   if(mid.y<H*.6||Math.abs(mid.x)>W*.86||Math.abs(mid.z)>L*.9||Math.max(span.x,span.y,span.z)<.12)continue
   const pieceOf=(t:number)=>{
    const p=centers[t],q=normals[t]
    if(p.y<H*.56)return -1
    if(Math.abs(q.x)>Math.abs(q.z)*1.15&&Math.abs(p.x)>W*.25)return p.x*front<0?1:3
    return p.z*front>mid.z*front?0:2
   }
   // A small island is one window: it all goes to its most common piece.
   const votes=[0,0,0,0]
   for(const t of list){const k=pieceOf(t);if(k>=0)votes[k]++}
   const best=votes.indexOf(Math.max(...votes)),whole=votes[best]>list.length*.75
   for(const t of list){const k=whole?best:pieceOf(t);pieces[t*3]=pieces[t*3+1]=pieces[t*3+2]=k}
  }
  // Keep only window triangles.
  const keep:number[]=[]
  for(let t=0;t<count;t++)if(pieces[t*3]>=0)keep.push(t)
  if(!keep.length){geometry.dispose();continue}
  const pick=(attribute:THREE.BufferAttribute|THREE.InterleavedBufferAttribute)=>{
   const size=attribute.itemSize,out=new Float32Array(keep.length*3*size)
   keep.forEach((t,i)=>{for(let v=0;v<3;v++)for(let k=0;k<size;k++)out[(i*3+v)*size+k]=attribute.getComponent(t*3+v,k)})
   return new THREE.BufferAttribute(out,size)
  }
  const film=new THREE.BufferGeometry()
  for(const name of ['position','normal','uv','aCenter'])if(geometry.getAttribute(name))film.setAttribute(name,pick(geometry.getAttribute(name)))
  film.setAttribute('aPiece',pick(new THREE.BufferAttribute(pieces,1)))
  geometry.dispose()
  const copy=new THREE.Mesh(film,material)
  copy.name='film-piece'
  copy.renderOrder=2
  copy.frustumCulled=false
  mesh.add(copy)
 }
}

// A film piece is built from whole triangles. Each corner carries its
// triangle's centre, so all three corners pick the same panel and move
// together instead of stretching across a panel boundary.
function pieceGeometry(source:THREE.BufferGeometry){
 const geometry=source.index?source.toNonIndexed():source.clone()
 const position=geometry.getAttribute('position')
 const centers=new Float32Array(position.count*3)
 for(let i=0;i+2<position.count;i+=3){
  for(let axis=0;axis<3;axis++){
   const mean=(position.getComponent(i,axis)+position.getComponent(i+1,axis)+position.getComponent(i+2,axis))/3
   centers[i*3+axis]=centers[(i+1)*3+axis]=centers[(i+2)*3+axis]=mean
  }
 }
 geometry.setAttribute('aCenter',new THREE.BufferAttribute(centers,3))
 return geometry
}
