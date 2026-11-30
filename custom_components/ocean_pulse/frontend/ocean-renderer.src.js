import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

export class OceanRenderer {
  constructor(host, url, failure, ready = () => {}) {
    this.host=host;this.failure=failure;this.dead=false;this.values={};this.current={};this.nodes=new Map();this.materials=new Map();this.rest=new Map();
    this.renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));
    this.renderer.toneMapping=THREE.ACESFilmicToneMapping;
    this.scene=new THREE.Scene();this.camera=new THREE.PerspectiveCamera(36,1,.1,100);
    this.camera.position.set(6,5,8);
    this.controls=new OrbitControls(this.camera,this.renderer.domElement);this.controls.target.set(0,.7,0);this.controls.enableDamping=true;this.controls.enablePan=false;this.controls.minDistance=4;this.controls.maxDistance=15;this.controls.update();
    this.scene.add(new THREE.HemisphereLight(0xffffff,0x657080,2.2));
    const key=new THREE.DirectionalLight(0xffffff,2.5);key.position.set(5,8,-4);this.scene.add(key);
    const fill=new THREE.DirectionalLight(0xb9d6ff,1.5);fill.position.set(-5,4,5);this.scene.add(fill);
    host.append(this.renderer.domElement);this.renderer.domElement.style.cssText='width:100%;height:100%;display:block;touch-action:pan-y';
    this.resize=new ResizeObserver(()=>{const w=host.clientWidth,h=host.clientHeight;if(w&&h){this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setSize(w,h,false);}});this.resize.observe(host);
    this.visibility=new IntersectionObserver(entries=>{this.visible=entries[0].isIntersecting;});this.visibility.observe(host);
    this.renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();this.dispose();failure('3D context lost');});
    new GLTFLoader().load(url,g=>{if(this.dead){this.release(g.scene);return;}try{this.bind(g);ready();}catch(e){this.dispose();failure('Model binding failed');}},undefined,()=>{if(this.dead)return;this.dispose();failure('Model could not load');});
    this.last=performance.now();this.renderer.setAnimationLoop(t=>this.frame(t));
  }
  bind(g){
    this.asset=g.scene;this.scene.add(this.asset);
    this.asset.traverse(o=>{if(o.name){this.nodes.set(o.name,o);this.rest.set(o.name,{p:o.position.clone(),q:o.quaternion.clone()});}if(o.isMesh)for(const m of [].concat(o.material)){if(!this.materials.has(m.name))this.materials.set(m.name,new Set());this.materials.get(m.name).add(m);}});
    this.contract=g.parser.json.asset.extras?.digitalTwin;
    if(!this.contract?.openings||!this.contract?.handles||!this.contract?.wheelOptions?.length)throw Error('Missing model contract');
    for(const x of [...Object.values(this.contract.openings.doors),this.contract.openings.tailgate,...Object.values(this.contract.handles.nodes)])if(!this.nodes.has(x.node))throw Error('Missing pivot');
    for(const side of ['L','R'])for(const mode of ['Dipped','High']){const n=this.nodes.get('Spot_'+mode+'_'+side);if(n)n.intensity=0;}
    this.applyAppearance();
  }
  update(values){const changed=values.colour!==this.values.colour||values.wheel!==this.values.wheel;this.values=values;if(changed&&this.asset)this.applyAppearance();}
  applyAppearance(){
    const hex=/^#[0-9a-f]{6}$/i.test(this.values.colour)?this.values.colour:'#46515c';
    for(const m of this.materials.get('Paint_Body')||[]){m.color.set(hex);for(const c of ['r','g','b'])m.color[c]=.022+.978*m.color[c];m.roughness=.76;m.metalness=.12;if('clearcoat'in m)m.clearcoat=0;}
    const w=this.contract.wheelOptions.find(x=>x.id===this.values.wheel)||this.contract.wheelOptions[0];
    for(const k of ['FL','FR','RL','RR'])for(const f of ['F3','F5','F6','F7']){const n=this.nodes.get('WheelStyle_'+f+'_'+k);if(n){n.scale.setScalar(1);n.visible=f===w.family;}}
    for(const m of this.materials.get(w.accent_material)||[]){m.color.set(w.accent_hex);m.roughness=w.accent_roughness;}
    const yaw=this.nodes.get('VehicleYaw'),rest=this.rest.get('VehicleYaw');if(yaw&&rest)yaw.position.y=rest.p.y+w.radius_m-.39415;
  }
  frame(t){
    const dt=Math.min(.05,Math.max(0,(t-this.last)/1000));this.last=t;if(this.dead||this.visible===false||document.hidden)return;
    if(this.asset){
      const smooth=(key,target)=>{if(target===null||target===undefined)return this.current[key]??0;if(this.current[key]===undefined)this.current[key]=target;return this.current[key]+=(target-this.current[key])*(1-Math.exp(-dt/.18));};
      const rotate=(key,c)=>{const n=this.nodes.get(c.node),r=this.rest.get(c.node);const v=smooth(key,this.values[key]);n.quaternion.copy(r.q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...c.axis),c.open_degrees*Math.PI/180*v));};
      for(const [k,c] of Object.entries(this.contract.openings.doors))rotate(k,c);
      rotate('hatch',this.contract.openings.tailgate);
      const v=smooth('handles',this.values.handles);
      for(const c of Object.values(this.contract.handles.nodes)){const n=this.nodes.get(c.node);n.position.copy(this.rest.get(c.node).p).addScaledVector(new THREE.Vector3(...c.translation_extended),v);}
    }
    this.controls.update();this.renderer.render(this.scene,this.camera);
  }
  release(root){const gs=new Set(),ms=new Set(),ts=new Set();root.traverse(o=>{if(o.isMesh){gs.add(o.geometry);for(const m of [].concat(o.material)){ms.add(m);for(const v of Object.values(m))if(v?.isTexture)ts.add(v);}}});for(const g of gs)g.dispose();for(const m of ms)m.dispose();for(const t of ts)t.dispose();}
  dispose(){if(this.dead)return;this.dead=true;this.renderer.setAnimationLoop(null);this.resize.disconnect();this.visibility.disconnect();this.controls.dispose();if(this.asset)this.release(this.asset);this.renderer.dispose();this.renderer.domElement.remove();}
}
