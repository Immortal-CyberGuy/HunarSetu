import {
  BufferGeometry, CatmullRomCurve3, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute,
  Group, Mesh, Shape, Path, TubeGeometry, Vector3,
} from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {studioMaterials} from './weaving-materials.js';

const vec=p=>new Vector3(...p);
const up=new Vector3(0,1,0);

function mesh(parent,geometry,material,position=[0,0,0]){
  const object=new Mesh(geometry,material);
  object.position.set(...position);parent.add(object);return object;
}

function block(parent,mat,position,size,radius=.035){
  return mesh(parent,new RoundedBoxGeometry(...size,1,Math.min(radius,Math.min(...size)*.45)),mat,position);
}

function rod(parent,mat,start,end,radius,facets=12,top=radius){
  const a=vec(start),delta=vec(end).sub(a);
  const result=mesh(parent,new CylinderGeometry(top,radius,delta.length(),facets,1),mat);
  result.position.copy(a).addScaledVector(delta,.5);
  result.quaternion.setFromUnitVectors(up,delta.normalize());return result;
}

function curve(points){return new CatmullRomCurve3(points.map(vec),false,'centripetal');}
function cord(parent,mat,points,radius,segments=24,sides=8){
  return mesh(parent,new TubeGeometry(curve(points),segments,radius,sides,false),mat);
}

function sheet(parent,mat,across,along,sample){
  const positions=[],uv=[],triangles=[];
  for(let j=0;j<=along;j++)for(let i=0;i<=across;i++){
    const a=i/across,b=j/along;
    positions.push(...sample(a,b));uv.push(a,1-b);
    if(i<across&&j<along){
      const id=j*(across+1)+i,below=id+across+1;
      triangles.push(id,below,id+1,id+1,below,below+1);
    }
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));g.setIndex(triangles);g.computeVertexNormals();
  return mesh(parent,g,mat);
}

function tubeCoil(parent,mat,x,z,radius,bottom,height,turns,thickness){
  const points=[];
  for(let i=0;i<=turns*12;i++){
    const f=i/(turns*12),angle=f*turns*Math.PI*2;
    points.push([x+radius*Math.sin(angle),bottom+f*height,z+radius*Math.cos(angle)]);
  }
  cord(parent,mat,points,thickness,turns*16,5);
}

function spool(parent,m,x,z,r,h,thread,glint){
  rod(parent,m.oak,[x,.04,z],[x,h+.09,z],r*.53,22);
  rod(parent,m.walnut,[x,.04,z],[x,.13,z],r*1.15,32);
  rod(parent,m.oak,[x,h+.02,z],[x,h+.13,z],r*1.12,32,r);
  rod(parent,m.edge,[x,h+.13,z],[x,h+.135,z],r*.27,20);
  rod(parent,thread,[x,.14,z],[x,h+.015,z],r*.9,28);
  tubeCoil(parent,glint,x,z,r*.90,.15,h-.15,19,.011);
}

function shuttle(parent,m,x,y,z,length=1.9){
  const group=new Group();parent.add(group);group.position.set(x,y,z);group.rotation.y=-.35;
  const l=length*.5,w=length*.12;
  const outer=new Shape();
  outer.moveTo(-l,0);outer.bezierCurveTo(-l*.65,-w*1.3,l*.58,-w*1.32,l,0);
  outer.bezierCurveTo(l*.64,w*1.25,-l*.55,w*1.26,-l,0);
  const eye=new Path();
  eye.moveTo(-l*.52,0);eye.bezierCurveTo(-l*.52,w*.77,l*.52,w*.77,l*.52,0);
  eye.bezierCurveTo(l*.52,-w*.77,-l*.52,-w*.77,-l*.52,0);outer.holes.push(eye);
  const shell=mesh(group,new ExtrudeGeometry(outer,{depth:.12,steps:1,curveSegments:12,bevelEnabled:true,bevelThickness:.021,bevelSize:.023,bevelSegments:2}),m.oak);
  shell.rotation.x=-Math.PI/2;
  rod(group,m.brass,[-l*.67,.065,0],[l*.67,.065,0],.024,10);
  rod(group,m.teal,[-l*.38,.07,0],[l*.38,.07,0],w*.5,20);
  for(let i=-6;i<=6;i++){
    const t=l*.054*i;
    rod(group,m.tealLight,[t,.07,0],[t+.012,.07,0],w*.51,14);
  }
}

function tabletop(m){
  const root=new Group(),frame=new Group();
  root.add(frame);frame.position.y=.17;frame.rotation.x=-.22;
  for(const side of [-1,1]){
    const x=side*1.72;
    block(root,m.walnut,[x,.11,-.21],[.38,.21,1.35],.06);
    rod(root,m.edge,[x,.19,-.81],[x,1.77,-.45],.09,12);
    block(frame,m.walnut,[x,1.63,0],[.23,3.28,.25],.045);
    block(frame,m.oak,[x,3.16,.015],[.26,.18,.29],.027);
    for(const h of [.45,2.88]){
      rod(frame,m.brass,[x,h,.11],[x,h,.154],.07,14,.062);
      const head=block(frame,m.iron,[x,h,.158],[.071,.011,.006],.002);head.rotation.z=.62;
    }
  }
  block(frame,m.oak,[0,2.98,0],[3.59,.20,.24]);
  block(frame,m.edge,[0,.36,0],[3.53,.21,.22]);
  for(const h of [.57,2.97]){
    rod(frame,m.oak,[-1.82,h,.13],[1.82,h,.13],.096,22);
    for(const side of [-1,1]){
      const x=side*1.79;
      rod(frame,m.brass,[x-.04,h,.13],[x+.04,h,.13],.112,20);
    }
  }

  // Parallel warp ends are bare above the woven area and tucked around the top beam.
  for(let i=0;i<92;i++){
    const x=-1.49+i*2.98/91;
    cord(frame,i%5?m.ivory:m.cream,[[x,.55,.18],[x,1.93,.20],[x,2.95,.228],[x,3.06,.14],[x,2.97,.037]],.0105,12,5);
  }
  // Finished fabric wraps the lower beam, with a loose, slightly rippled edge below it.
  sheet(frame,m.cloth,56,48,(a,b)=>{
    const x=(a-.5)*2.98;
    const y=2.18-b*2.13;
    const fold=Math.max(0,(.62-y)/.59);
    return [x+.018*Math.sin(a*7+b*3)*fold,y+.019*Math.sin(a*10)*fold,
      .25+.012*Math.sin(a*34+b*.9)+fold*.40+.06*Math.sin(a*13+b*3)*fold];
  });
  for(let i=0;i<57;i++){
    const x=(i/56-.5)*2.95,phase=i*.74;
    const y=.07+Math.sin(i/56*10)*.02,z=.64+.06*Math.sin(i/56*13+3);
    cord(frame,m.cream,[[x,y,z],[x+.012*Math.sin(phase),-.004,z+.008],[x+.020*Math.sin(phase),-.046-(i%4)*.01,z+.017]],.011,6,5);
  }
  // A removable shed stick across the open warp.
  const stick=rod(frame,m.oak,[-1.57,2.51,.255],[1.54,2.54,.26],.049,16);
  stick.name='Shed stick';
  for(const x of [-1.3,1.3])
    cord(frame,m.ivory,[[x-.08,2.49,.27],[x,2.59,.31],[x+.08,2.50,.27]],.014,10,6);
  spool(root,m,1.99,.57,.29,.80,m.red,m.redLight);
  spool(root,m,2.34,.12,.22,.52,m.cream,m.ivory);
  shuttle(root,m,.42,.055,1.22,1.82);
  cord(root,m.red,[[1.98,.26,.82],[1.93,.06,1.0],[1.63,.04,1.19],[1.73,.035,1.49],[1.39,.034,1.60],[.98,.036,1.48]],.019,35,6);
  return root;
}

function twisted(parent,mats,points,radius,turns){
  const center=curve(points),segments=Math.max(55,Math.ceil(turns*14));
  const frames=center.computeFrenetFrames(segments,false);
  for(let strand=0;strand<3;strand++){
    const controls=[];
    for(let i=0;i<=segments;i++){
      const t=i/segments,angle=t*turns*2*Math.PI+strand*2*Math.PI/3;
      const p=center.getPointAt(t);
      p.addScaledVector(frames.normals[i],Math.cos(angle)*radius*.42);
      p.addScaledVector(frames.binormals[i],Math.sin(angle)*radius*.42);
      controls.push(p.toArray());
    }
    cord(parent,mats[strand%2],controls,radius*.60,segments,7);
  }
}

function knots(m,step){
  const root=new Group();
  const count=[2,3,2,3,4,2][step-1]||2;
  const yarnColor=['red','cream','blue','red','blue','cream'][step-1]||'red';
  const width=count*.76+.42;
  for(const z of [-1.17,1.17]){
    block(root,m.walnut,[0,.20,z],[width+.48,.28,.32],.07);
    block(root,m.oak,[0,.34,z],[width+.50,.07,.35],.033);
    for(const side of [-1,1])rod(root,m.brass,[side*(width/2+.09),.37,z],[side*(width/2+.09),.39,z],.042,14);
  }
  for(let i=0;i<count;i++){
    const x=(i-(count-1)/2)*.76;
    for(const offset of [-.172,.172]){
      const xx=x+offset;
      twisted(root,[m.ivory,m.creamLight],[[xx,.39,-1.31],[xx,.43,0],[xx,.39,1.32]],.065,11);
    }
    // The two pile ends come up between the pair of foundation yarns after wrapping them.
    const z=(i%2)*.055;
    const points=[
      [x-.065,.78,z+.60],[x-.07,.52,z+.36],[x-.085,.33,z+.18],
      [x-.21,.30,z+.04],[x-.297,.43,z-.07],[x-.245,.55,z-.16],
      [x,.56,z-.20],[x+.245,.55,z-.16],[x+.297,.43,z-.07],
      [x+.21,.30,z+.04],[x+.085,.33,z+.18],[x+.074,.53,z+.36],[x+.093,.77,z+.56]
    ];
    twisted(root,[m[yarnColor],m[yarnColor+'Light']],points,.112,12);
  }
  return root;
}

function plainWeave(m,step){
  const root=new Group();
  // The study is made from four flat paper strips, as in the actual Hindi lesson.
  block(root,m.oak,[0,.10,0],[3.48,.20,3.18],.085);
  block(root,m.paper,[0,.211,0],[3.37,.03,3.07],.014);
  const centers=[-.99,-.33,.33,.99];
  const rowOne=step===4?-.16:-.45;
  const rowTwo=step===4?.18:.55;
  for(let k=0;k<4;k++){
    const x=centers[k];
    const paperY=z=>{
      let value=.3;
      if(step>=2)value+=(k%2===0?0:.12)*Math.exp(-((z-rowOne)**2)/.053);
      if(step>=3)value+=(k%2===0?.12:0)*Math.exp(-((z-rowTwo)**2)/.053);
      return value;
    };
    sheet(root,k%2?m.ochre:m.jade,3,56,(a,b)=>{
      const z=-1.31+b*2.57;return [x+(a-.5)*.43,paperY(z)+.018*b*b,z];
    });
  }
  block(root,m.tape,[0,.329,-1.15],[2.75,.027,.20],.009);
  for(const [index,z] of [rowOne,rowTwo].entries()){
    if(step<index+2)continue;
    sheet(root,index?m.bluePaper:m.coral,3,80,(a,b)=>{
      const x=-1.52+3.04*b,over=(index===0?1:-1)*Math.cos(Math.PI*(x+.99)/.66);
      return [x,.354+.061*over+(1-Math.abs(x)/1.55)*.003,z+(a-.5)*.26];
    });
  }
  return root;
}

// Static pieces with the same surface share one draw call, including all warp ends and fringe.
export function createExhibit(kind,step) {
  const materials=studioMaterials(kind);
  const source=kind==='plain-weave'?plainWeave(materials,step):kind==='knots'?knots(materials,step):tabletop(materials);
  source.updateMatrixWorld(true);
  const batches=new Map(),result=new Group();
  source.traverse(object=>{
    if(!object.isMesh)return;
    const original=object.geometry, geometry=original.index?original.toNonIndexed():original;
    geometry.applyMatrix4(object.matrixWorld);
    if(!batches.has(object.material))batches.set(object.material,[]);
    batches.get(object.material).push(geometry);
    if(original!==geometry)original.dispose();
  });
  for(const [mat,pieces] of batches){
    const geometry=mergeGeometries(pieces);
    const piece=new Mesh(geometry,mat);piece.castShadow=true;piece.receiveShadow=true;result.add(piece);
    for(const original of pieces)original.dispose();
  }
  return {object:result,materials:Object.values(materials)};
}
