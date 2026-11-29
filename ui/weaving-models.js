import {
  BufferGeometry, CatmullRomCurve3, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute,
  Group, Mesh, Shape, Path, TorusGeometry, TubeGeometry, Vector3,
} from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createStudioInstrument} from './studio-instrument.js';
import {createPaperDart} from './paper-dart.js';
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
  const line=curve(points);
  line.arcLengthDivisions=Math.max(24,segments);
  return mesh(parent,new TubeGeometry(line,segments,radius,sides,false),mat);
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

function beamWheel(frame, m) {
  const x = 1.96, y = 2.97, z = .13, radius = .26;
  rod(frame, m.brass, [1.75,y,z], [x+.08,y,z], .069, 16);
  const rim = mesh(frame, new TorusGeometry(radius,.045,8,36), m.walnut, [x,y,z]);
  rim.rotation.y = Math.PI/2;
  for (let i = 0; i < 4; i++) {
    const angle = i * Math.PI/2 + .30;
    rod(frame, m.brass, [x,y,z], [x,y+radius*Math.sin(angle),z+radius*Math.cos(angle)], .026);
  }
  const crankY = y+radius*Math.sin(.30), crankZ = z+radius*Math.cos(.30);
  rod(frame, m.brass, [x,crankY,crankZ], [x+.17,crankY,crankZ], .025);
  rod(frame, m.oak, [x+.075,crankY,crankZ], [x+.23,crankY,crankZ], .045, 14);
}

function beatingComb(parent, m) {
  const comb = new Group();
  parent.add(comb);
  comb.position.set(-.96,.035,1.14);
  comb.rotation.y = -.48;
  block(comb,m.walnut,[0,.09,0],[.91,.13,.22],.055);
  block(comb,m.oak,[0,.085,-.29],[.21,.12,.53],.075);
  rod(comb,m.brass,[0,.14,-.45],[0,.16,-.45],.044,14);
  for (let i = 0; i < 10; i++) {
    const x = (i-4.5)*.082;
    rod(comb,m.oak,[x,.089,.08],[x,.064,.49],.032,8,.014);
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
  beamWheel(frame,m);
  beatingComb(root,m);
  spool(root,m,1.99,.57,.29,.80,m.red,m.redLight);
  spool(root,m,2.34,.12,.22,.52,m.cream,m.ivory);
  shuttle(root,m,.42,.055,1.22,1.82);
  cord(root,m.red,[[1.98,.26,.82],[1.93,.06,1.0],[1.63,.04,1.19],[1.73,.035,1.49],[1.39,.034,1.60],[.98,.036,1.48]],.019,35,6);
  return root;
}

function twisted(parent,mats,points,radius,turns){
  // All three plies follow one sampled centreline. Build their tube rings directly
  // so a step change does not resample four separate splines for every length of yarn.
  const center=curve(points), segments=Math.max(44,turns*10), sides=7;
  center.arcLengthDivisions=Math.max(100,segments*2);
  const frames=center.computeFrenetFrames(segments,false);
  const axis=Array.from({length:segments+1},(_,i)=>center.getPointAt(i/segments));
  const offsets=Array.from({length:sides+1},(_,i)=>[Math.cos(i*2*Math.PI/sides),Math.sin(i*2*Math.PI/sides)]);
  const tangent=new Vector3(),side=new Vector3(),normal=new Vector3();
  for(let ply=0;ply<3;ply++){
    const centers=[],outward=[];
    for(let i=0;i<=segments;i++){
      const angle=2*Math.PI*(turns*i/segments+ply/3);
      const radial=frames.normals[i].clone().multiplyScalar(Math.cos(angle)).addScaledVector(frames.binormals[i],Math.sin(angle));
      outward.push(radial);
      centers.push(axis[i].clone().addScaledVector(radial,radius*.42));
    }
    const vertices=(segments+1)*(sides+1);
    const positions=new Float32Array(vertices*3),normals=new Float32Array(vertices*3),uv=new Float32Array(vertices*2),indices=[];
    for(let i=0;i<=segments;i++){
      tangent.subVectors(centers[Math.min(segments,i+1)],centers[Math.max(0,i-1)]).normalize();
      const radial=outward[i];
      radial.addScaledVector(tangent,-radial.dot(tangent)).normalize();
      side.crossVectors(tangent,radial);
      for(let k=0;k<=sides;k++){
        const index=i*(sides+1)+k, [cos,sin]=offsets[k];
        normal.copy(radial).multiplyScalar(cos).addScaledVector(side,sin);
        normal.toArray(normals,index*3);
        normal.multiplyScalar(radius*.60).add(centers[i]).toArray(positions,index*3);
        uv[index*2]=i/segments;uv[index*2+1]=k/sides;
        if(i<segments&&k<sides){
          const next=index+sides+1;
          indices.push(index,index+1,next,index+1,next+1,next);
        }
      }
    }
    const geometry=new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
    geometry.setAttribute('normal',new Float32BufferAttribute(normals,3));
    geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));
    geometry.setIndex(indices);
    mesh(parent,geometry,mats[ply%2]);
  }
}

// A notched yarn card keeps a sample of the working colour beside the knot pairs.
function windingCard(parent, m, colour, x) {
  const card = new Group();
  parent.add(card);
  card.position.set(x,.046,.12);
  card.rotation.y = -.24;
  const outline = new Shape();
  outline.moveTo(-.35,-.54); outline.lineTo(.35,-.54);
  outline.quadraticCurveTo(.40,-.52,.37,-.43);
  outline.lineTo(.255,-.32); outline.lineTo(.255,.32); outline.lineTo(.37,.43);
  outline.quadraticCurveTo(.40,.53,.32,.54); outline.lineTo(-.32,.54);
  outline.quadraticCurveTo(-.40,.53,-.37,.43);
  outline.lineTo(-.255,.32); outline.lineTo(-.255,-.32); outline.lineTo(-.37,-.43);
  outline.quadraticCurveTo(-.40,-.52,-.35,-.54);
  const hole = new Path();
  hole.absarc(0,.455,.046,0,2*Math.PI,true);
  outline.holes.push(hole);
  const blank = mesh(card,new ExtrudeGeometry(outline,{depth:.047,steps:1,curveSegments:8,bevelEnabled:true,bevelSegments:1,bevelSize:.012,bevelThickness:.008}),m.oak);
  blank.rotation.x = -Math.PI/2;

  // Contiguous windings show the same yarn on both faces when the model is rotated.
  const turns = 9, step = .057, wrap = [];
  for (let i = 0; i < turns; i++) {
    const z = -.27+i*step;
    wrap.push([-.263,.063,z],[-.22,.084,z],[.22,.084,z+.008],[.268,.036,z+.013],
      [.236,-.025,z+.02],[-.23,-.025,z+.043],[-.269,.018,z+.048]);
  }
  wrap.push([-.263,.063,.23],[-.16,.085,.26],[.19,.082,.31],[.35,.023,.38],[.48,-.014,.35]);
  cord(card,m[colour],wrap,.025,turns*19,7);
}

function knots(m,step){
  const root=new Group();
  const count=[2,3,2,3,4,2][step-1]||2;
  const yarnColor=['red','cream','blue','red','blue','cream'][step-1]||'red';
  const width=count*.76+.42;
  windingCard(root,m,yarnColor,-(width/2+.79));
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

function alignmentSquare(parent, m, rowOne, rowTwo, step) {
  const y = .258, z = 1.46, x = -1.62;
  block(parent,m.brass,[0,y,z],[3.33,.037,.13],.014);
  block(parent,m.brass,[x,y,-.06],[.092,.037,2.96],.012);
  for (let i = 0; i <= 24; i++) {
    const length = i%4 === 0 ? .075 : .040;
    block(parent,m.edge,[-1.53+i*.1275,y+.020,z-.061+length/2],[.012,.004,length],.001);
  }
  // Each weft has a matching mark on the left edge where its strip enters.
  if (step >= 2) block(parent,m.coral,[x,y+.023,rowOne],[.10,.012,.069],.005);
  if (step >= 3) block(parent,m.bluePaper,[x,y+.023,rowTwo],[.10,.012,.069],.005);
}

function plainWeave(m,step){
  const root=new Group();
  // The study is made from four flat paper strips, as in the actual Hindi lesson.
  block(root,m.oak,[0,.10,0],[3.48,.20,3.18],.085);
  block(root,m.paper,[0,.211,0],[3.37,.03,3.07],.014);
  const centers=[-.99,-.33,.33,.99];
  const rowOne=step===4?-.16:-.45;
  const rowTwo=step===4?.18:.55;
  alignmentSquare(root,m,rowOne,rowTwo,step);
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
  if(kind==='instrument')return createStudioInstrument();
  if(kind==='paper-dart')return createPaperDart(step);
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
