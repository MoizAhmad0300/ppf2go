import * as THREE from 'three'
import {GLTFLoader,type GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {DRACOLoader} from 'three/examples/jsm/loaders/DRACOLoader.js'

// Car models, downloaded and decoded once per page visit and shared by the
// hero showroom and every service chapter. Scrolling back to a car then skips
// the download and the Draco decode; each user gets its own copy of the
// meshes, because stages cut, merge and re-material them.

let loader:GLTFLoader|null=null
const decoded=new Map<string,Promise<GLTF>>()

function source(id:string){
 if(!loader){
  // One decoder for the whole page; its workers stay ready between chapters.
  const draco=new DRACOLoader().setDecoderPath('/draco/')
  loader=new GLTFLoader().setDRACOLoader(draco)
 }
 let entry=decoded.get(id)
 if(!entry){
  entry=loader.loadAsync(`/models/${id}.glb`)
  entry.catch(()=>decoded.delete(id))
 }else decoded.delete(id)
 // Most recently used last. Phones keep two decoded models; a dropped one
 // comes back from the browser's file cache and is decoded again.
 decoded.set(id,entry)
 if(innerWidth<=760)for(const old of [...decoded.keys()].slice(0,-2))decoded.delete(old)
 return entry
}

// Starts a download without waiting for it.
export function prefetchModel(id:string){source(id).catch(()=>{})}

// A fresh copy of the model: its own meshes, geometry and materials. Textures
// are shared and marked so a stage that disposes its car leaves them alone.
export async function loadModel(id:string){
 const gltf=await source(id)
 const copy=gltf.scene.clone(true)
 copy.traverse(object=>{
  const mesh=object as THREE.Mesh
  if(!mesh.isMesh)return
  mesh.geometry=mesh.geometry.clone()
  const clone=(material:THREE.Material)=>{
   const next=material.clone()
   for(const value of Object.values(next))if(value instanceof THREE.Texture)value.userData.shared=true
   return next
  }
  mesh.material=Array.isArray(mesh.material)?mesh.material.map(clone):clone(mesh.material)
 })
 return copy
}
