import {CatmullRomCurve3,CylinderGeometry,Group,Mesh,MeshStandardMaterial,TorusGeometry,TubeGeometry,Vector3} from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// The recorder is a reusable visual for imported lessons whose subject has no bespoke model.
export function createStudioInstrument(){
  const shell=new MeshStandardMaterial({color:0x373930,metalness:.62,roughness:.39});
  const seam=new MeshStandardMaterial({color:0x191b17,metalness:.24,roughness:.56});
  const steel=new MeshStandardMaterial({color:0xcec7b8,metalness:.85,roughness:.28});
  const glass=new MeshStandardMaterial({color:0x202b2a,metalness:.62,roughness:.12});
  const innerGlass=new MeshStandardMaterial({color:0x644931,metalness:.64,roughness:.16});
  const strap=new MeshStandardMaterial({color:0xd7622c,roughness:.82});
  const materials=[shell,seam,steel,glass,innerGlass,strap];
  const parts=new Map(materials.map(material=>[material,[]]));
  function part(geometry,material,x,y,z,rotation){
    const mesh=new Mesh(geometry,material);
    mesh.position.set(x,y,z);
    if(rotation)mesh.rotation.set(...rotation);
    mesh.updateMatrix();
    const shape=geometry.index?geometry.toNonIndexed():geometry;
    shape.applyMatrix4(mesh.matrix);
    parts.get(material).push(shape);
    if(shape!==geometry)geometry.dispose();
  }
  function box(material,x,y,z,w,h,d,r){
    part(new RoundedBoxGeometry(w,h,d,2,r),material,x,y,z);
  }
  function disk(material,x,y,z,r,h){
    part(new CylinderGeometry(r,r,h,40),material,x,y,z);
  }
  box(seam,0,.18,0,3.4,.33,1.92,.13);
  box(steel,0,.337,0,3.35,.10,1.875,.10);
  box(shell,0,.397,0,3.31,.13,1.85,.09);
  for(let row=0;row<13;row++){
    for(let col=0;col<13;col++){
      const x=-1.48+col*.093+(row%2)*.035, z=-.69+row*.112;
      part(new CylinderGeometry(.027,.02,.014,8),seam,x,.461,z);
    }
  }
  for(let i=0;i<6;i++)box(steel,-.09+i*.107,.495,-.008,.043,.075,1.28,.016);
  function ring(material,x,y,z,outer,inner){
    part(new TorusGeometry(outer,inner,7,48),material,x,y,z,[Math.PI/2,0,0]);
  }
  const dialX=1.05,dialZ=.39;
  disk(seam,dialX,.505,dialZ,.342,.104);
  disk(steel,dialX,.58,dialZ,.30,.13);
  ring(steel,dialX,.648,dialZ,.265,.017);
  for(let i=0;i<40;i++){
    const a=i*Math.PI/20;
    box(seam,dialX+Math.cos(a)*.298,.585,dialZ+Math.sin(a)*.298,.012,.082,.012,.004);
  }
  box(strap,dialX,.652,dialZ-.19,.023,.014,.074,.006);
  const lensX=1.05,lensZ=-.43;
  disk(seam,lensX,.50,lensZ,.29,.085);
  ring(steel,lensX,.551,lensZ,.251,.018);
  disk(glass,lensX,.56,lensZ,.215,.022);
  ring(innerGlass,lensX,.572,lensZ,.15,.017);
  disk(glass,lensX,.575,lensZ,.09,.018);
  for(const x of [-1.53,1.53]) for(const z of [-.79,.79]){
    disk(steel,x,.466,z,.034,.011);
    box(seam,x,.473,z,.033,.007,.006,.0015);
  }
  const strapCurve=new CatmullRomCurve3([[1.69,.26,-.38],[1.89,.12,-.36],[2.13,.07,-.01],[2.17,.07,.57],[1.95,.07,.87],[1.79,.15,.64],[1.69,.22,.40]].map(p=>new Vector3(...p)));
  part(new TubeGeometry(strapCurve,40,.045,9,false),strap,0,0,0);
  const object=new Group();
  for(const [material,geometries] of parts){
    const mesh=new Mesh(mergeGeometries(geometries),material);mesh.castShadow=true;mesh.receiveShadow=true;object.add(mesh);
    for(const geometry of geometries)geometry.dispose();
  }
  return {object,materials};
}
