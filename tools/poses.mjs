globalThis.ProgressEvent??=class extends Event{}
// Sample only bone transforms. No textures or geometry needed on the simulation server.
import fs from 'node:fs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
const poses=[]
for(const name of ['kunjumon','ammini_amma','driver_babu','shibu']){
 const b=fs.readFileSync('public/models/'+name+'.glb')
 const json=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)))
 for(const key of ['textures','images','materials','meshes','skins'])delete json[key]
 for(const node of json.nodes){delete node.mesh;delete node.skin}
 json.buffers[0].uri='data:application/octet-stream;base64,'+b.subarray(28+b.readUInt32LE(12)).toString('base64')
 const {scene,animations}=await new GLTFLoader().parseAsync(JSON.stringify(json),'')
 const table={}
 for(const clip of animations.filter(c=>['Idle','Walk','Run','Strafe_Left','Strafe_Right','Jump','Fall','Jetpack_Fly','Aim'].includes(c.name))){
 const mixer=new T.AnimationMixer(scene)
 mixer.clipAction(clip).play()
 table[clip.name]=Array.from({length:8},(_,i)=>{
 mixer.setTime(i*clip.duration/8)
 return ['Head','Neck','Chest','Spine','Hips',...['L','R'].flatMap(side=>['UpperArm','LowerArm','Hand','UpperLeg','LowerLeg','Foot'].map(k=>k+'_'+side))].map(k=>scene.getObjectByName(k).getWorldPosition(new T.Vector3()).toArray().map(x=>Math.round(x*1000)))
 })
 mixer.stopAllAction()
 }
 poses.push(table)
}
console.log(poses[0].Idle[0],poses[0].Jetpack_Fly[0])
fs.writeFileSync('shared/poses.json',JSON.stringify(poses))
