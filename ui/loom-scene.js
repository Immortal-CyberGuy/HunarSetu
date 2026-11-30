import {
  ACESFilmicToneMapping, Box3, CanvasTexture, DirectionalLight, HemisphereLight, Mesh,
  MeshBasicMaterial, OrthographicCamera, PCFShadowMap, PlaneGeometry, Scene, ShadowMaterial,
  Vector3, WebGLRenderer, PMREMGenerator,
} from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {createExhibit} from './weaving-models.js';

const views={
  instrument:{yaw:.36,elevation:.84,min:.18,max:1.44},
  loom:{yaw:.54,elevation:.33,min:.10,max:1.10},
  knots:{yaw:.40,elevation:.78,min:.24,max:1.34},
  'paper-dart':{yaw:.38,elevation:1.00,min:.16,max:1.54},
  'plain-weave':{yaw:.37,elevation:.88,min:.30,max:1.44},
};
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));

function lighting(scene,renderer){
  scene.add(new HemisphereLight(0xfff3dc,0xb6ab9e,1.82));
  const key=new DirectionalLight(0xffeed4,2.7);
  key.position.set(-3.2,7,4.3);
  key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-4.2,right:4.2,top:4.2,bottom:-4.2,near:.2,far:18});
  const size=renderer.domElement.width<520?512:1024;
  key.shadow.mapSize.set(size,size);
  key.shadow.normalBias=.018;key.shadow.bias=-.0003;scene.add(key);
  const rim=new DirectionalLight(0xe1f2ef,1.0);rim.position.set(4.2,3,-2.1);scene.add(rim);
  const floor=new Mesh(new PlaneGeometry(24,24),new ShadowMaterial({opacity:.25,depthWrite:false}));
  floor.rotation.x=-Math.PI/2;floor.position.y=-.006;floor.receiveShadow=true;scene.add(floor);
  const paper=document.createElement('canvas');paper.width=paper.height=96;
  const ctx=paper.getContext('2d'),fade=ctx.createRadialGradient(48,48,0,48,48,47);
  fade.addColorStop(0,'rgba(26,21,19,.28)');fade.addColorStop(.57,'rgba(26,21,19,.12)');fade.addColorStop(1,'rgba(26,21,19,0)');
  ctx.fillStyle=fade;ctx.fillRect(0,0,96,96);
  const contactMap=new CanvasTexture(paper);
  const contact=new Mesh(new PlaneGeometry(1,1),new MeshBasicMaterial({map:contactMap,transparent:true,depthWrite:false}));
  contact.rotation.x=-Math.PI/2;contact.position.y=-.002;scene.add(contact);
  return {contact,dispose(){
    for(const item of [floor,contact]){item.geometry.dispose();item.material.dispose();}
    contactMap.dispose();key.shadow.dispose();
  }};
}

function release(model){
  if(!model)return;
  const textures=new Set();
  for(const mat of model.materials){
    if(mat.map)textures.add(mat.map);
    if(mat.bumpMap)textures.add(mat.bumpMap);
    mat.dispose();
  }
  for(const texture of textures)texture.dispose();
  model.object.traverse(mesh=>mesh.geometry?.dispose());
  model.object.removeFromParent();
}

// Frame the silhouette, so the close-ups and the complete loom both fit a narrow viewport.
function bounds(model,view){
  const right=new Vector3(Math.cos(view.yaw),0,-Math.sin(view.yaw));
  const up=new Vector3(-Math.sin(view.yaw)*Math.sin(view.elevation),Math.cos(view.elevation),-Math.cos(view.yaw)*Math.sin(view.elevation));
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
  const point=new Vector3();
  for(const mesh of model.object.children){
    const positions=mesh.geometry.getAttribute('position');
    for(let i=0;i<positions.count;i+=positions.count>400?6:1){
      point.fromBufferAttribute(positions,i);
      const x=point.dot(right),y=point.dot(up);
      minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
    }
  }
  const box=new Box3().setFromObject(model.object);
  const center=box.getCenter(new Vector3());
  center.addScaledVector(right,(maxX+minX)/2-center.dot(right));
  center.addScaledVector(up,(maxY+minY)/2-center.dot(up));
  return {center,width:maxX-minX,height:maxY-minY,size:box.getSize(new Vector3())};
}

export function mountLoom(container,{poster=false}={}){
  if(!container.isConnected)throw Error('The exhibit stage has closed.');
  const kind=Object.hasOwn(views,container.dataset.scene)?container.dataset.scene:'loom';
  const view=views[kind];
  const renderer=new WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power',preserveDrawingBuffer:poster});
  const canvas=renderer.domElement,scene=new Scene();
  const camera=new OrthographicCamera(-3,3,2,-2,.1,35);
  renderer.setPixelRatio(poster?1:Math.min(devicePixelRatio||1,1.6));
  renderer.setSize(Math.max(1,container.clientWidth),Math.max(1,container.clientHeight),false);
  renderer.setClearColor(0,0);renderer.toneMapping=ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  let reflection;
  if(kind==='instrument'){
    const room=new RoomEnvironment(), generator=new PMREMGenerator(renderer);
    try { reflection=generator.fromScene(room,.035); scene.environment=reflection.texture; }
    finally { generator.dispose();room.dispose(); }
  }
  const lights=lighting(scene,renderer);
  let yaw=view.yaw,elevation=view.elevation,model,framing,step;
  let frame=0,pointer=null,disposed=false;
  canvas.className='loom-renderer';canvas.setAttribute('aria-hidden','true');
  Object.assign(canvas.style,{position:'absolute',inset:'0',width:'100%',height:'100%',display:'block',touchAction:'pan-y pinch-zoom',cursor:'grab'});
  const previousTab=container.getAttribute('tabindex');
  const events=new AbortController(),options={signal:events.signal};
  const observer=new ResizeObserver(requestDraw);
  function setPosterVisible(visible){
    for(const img of container.querySelectorAll('img')) {
      if(visible)img.style.removeProperty('visibility');
      else img.style.visibility='hidden';
    }
  }
  function draw(){
    frame=0;
    if(disposed||!container.isConnected||!framing)return;
    const w=container.clientWidth,h=container.clientHeight;
    if(!w||!h||renderer.getContext().isContextLost())return;
    const aspect=w/h;
    const half=Math.max(framing.height,framing.width/aspect)*.55;
    camera.top=half;camera.bottom=-half;camera.right=half*aspect;camera.left=-camera.right;
    camera.position.set(10*Math.sin(yaw)*Math.cos(elevation),10*Math.sin(elevation),10*Math.cos(yaw)*Math.cos(elevation)).add(framing.center);
    camera.lookAt(framing.center);camera.updateProjectionMatrix();
    renderer.setSize(w,h,false);renderer.render(scene,camera);
    canvas.style.removeProperty('visibility');setPosterVisible(false);
  }
  function requestDraw(){if(!frame&&!disposed)frame=requestAnimationFrame(draw);}
  function updateStep(value){
    const parsed=Number.parseInt(value,10);
    const next=(kind==='loom'||kind==='instrument')?1:clamp(parsed||1,1,kind==='plain-weave'?4:6);
    if(next===step){requestDraw();return;}
    const nextModel=createExhibit(kind,next);
    release(model);model=nextModel;scene.add(model.object);step=next;
    framing=bounds(model,view);
    lights.contact.scale.set(framing.size.x*1.42,framing.size.z*1.38,1);
    lights.contact.position.x=framing.center.x*.5;
    renderer.shadowMap.needsUpdate=true;
    draw();
  }
  function rotate(dx,dy){
    yaw+=dx;elevation=clamp(elevation+dy,view.min,view.max);requestDraw();
  }
  function down(event){
    if(event.button!==0||pointer)return;
    pointer={id:event.pointerId,x:event.clientX,y:event.clientY};canvas.setPointerCapture(event.pointerId);
    canvas.style.cursor='grabbing';container.focus({preventScroll:true});
  }
  function move(event){
    if(pointer?.id!==event.pointerId)return;
    rotate((pointer.x-event.clientX)*.008,(event.clientY-pointer.y)*.006);
    pointer.x=event.clientX;pointer.y=event.clientY;
  }
  function up(event){if(pointer?.id===event.pointerId){pointer=null;canvas.style.cursor='grab';}}
  function keys(event){
    if(event.target!==container||event.altKey||event.ctrlKey||event.metaKey)return;
    const amount=event.shiftKey ? .23 : .1;
    switch(event.key){
      case 'ArrowLeft':rotate(-amount,0);break;
      case 'ArrowRight':rotate(amount,0);break;
      case 'ArrowUp':rotate(0,amount);break;
      case 'ArrowDown':rotate(0,-amount);break;
      case 'Home':yaw=view.yaw;elevation=view.elevation;requestDraw();break;
      default:return;
    }
    event.preventDefault();
  }
  function dispose(){
    if(disposed)return;disposed=true;
    cancelAnimationFrame(frame);observer.disconnect();events.abort();
    canvas.remove();setPosterVisible(true);delete container.dataset.loomActive;
    if(previousTab===null)container.removeAttribute('tabindex');else container.setAttribute('tabindex',previousTab);
    release(model);reflection?.dispose();lights.dispose();renderer.dispose();
    if(!renderer.getContext().isContextLost())renderer.forceContextLoss();
  }
  dispose.updateStep=updateStep;
  // Reattaching a canvas can discard its composited frame even when its WebGL context survives.
  dispose.reattach=()=>{
    setPosterVisible(true);canvas.style.visibility='hidden';requestDraw();
  };
  try {
    container.append(canvas);container.dataset.loomActive='true';
    if(!poster) {
      if(previousTab===null)container.tabIndex=0;
      canvas.addEventListener('pointerdown',down,options);canvas.addEventListener('pointermove',move,options);
      for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,up,options);
      container.addEventListener('keydown',keys,options);observer.observe(container);
    }
    canvas.addEventListener('webglcontextlost',event=>{
      event.preventDefault();dispose();container.dispatchEvent(new Event('loomcontextlost',{bubbles:true}));
    },options);
    updateStep(container.dataset.step);
  } catch(error){dispose();throw error;}
  return dispose;
}
