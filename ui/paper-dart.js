import {
  BufferGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group,
  Mesh, MeshStandardMaterial, Vector3,
} from 'three';

// Sheet coordinates are measured from the nose (z=0) toward the tail.
// A is half the sheet width, so the original A-series rectangle is 2 by 2√2.
const length=2*Math.SQRT2;

export function createPaperDart(step){
  const object=new Group();
  const material=color=>new MeshStandardMaterial({color,roughness:.88,side:DoubleSide});
  const stock=material('#f5eddb'), turned=material('#dae5df'), reverse=material('#adc9c5');
  const rim=material('#777b70'), graphite=material('#394940'), accent=material('#ad543a');
  const materials=[stock,turned,reverse,rim,graphite,accent];
  const up=new Vector3(0,1,0);

  function edge(a,b,radius,mat){
    const start=new Vector3(...a),delta=new Vector3(...b).sub(start);
    if(delta.lengthSq()<1e-8)return;
    const mesh=new Mesh(new CylinderGeometry(radius,radius,delta.length(),7),mat);
    mesh.position.copy(start).addScaledVector(delta,.5);
    mesh.quaternion.setFromUnitVectors(up,delta.normalize());
    object.add(mesh);
  }
  function face(points,mat,outline=true){
    const geometry=new BufferGeometry();
    const positions=[];
    for(let n=1;n+1<points.length;n++)positions.push(...points[0],...points[n+1],...points[n]);
    geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
    geometry.computeVertexNormals();
    const mesh=new Mesh(geometry,mat);
    mesh.castShadow=true;mesh.receiveShadow=true;object.add(mesh);
    if(outline)points.forEach((p,i)=>edge(p,points[(i+1)%points.length],.005,rim));
  }
  // A slight tilt across each leaf keeps the thickness and creases visible.
  const flat=(side,x,z,lift=0)=>[side*x,.035+.022*x+lift,z-length/2];
  if(step<=3){
    const shoulder=step===1?0:step===2?1:1+Math.SQRT2;
    for(const side of [-1,1]){
      const point=(x,z,lift=0)=>flat(side,x,z,lift);
      face([point(0,0),point(1,shoulder),point(1,length),point(0,length)],stock);
      if(step>1){
        const tipDepth=step===2?1:Math.SQRT2;
        face([point(0,0,.014),point(1,shoulder,.011),point(0,tipDepth,.024)],side<0?turned:reverse);
      }
    }
    edge(flat(1,0,0,.025),flat(1,0,length,.025),.011,graphite);
  }else{
    // The keel deepens as the two leaves close. Wings pivot along narrow
    // parallel creases in the last two stages, leaving a body to hold.
    const shoulder=1+Math.SQRT2;
    if(step===4){
      for(const side of [-1,1]){
        const body=(x,z)=>[x,.044+x*.12+side*.009,z-length/2+side*.009];
        face([body(0,0),body(1,shoulder),body(1,length),body(0,length)],side<0?stock:turned);
        if(side>0)face([body(0,.025),body(.983,shoulder),body(.012,Math.SQRT2)],reverse);
      }
    }else{
      for(const side of [-1,1]){
        const nose=[0,.22,-length/2];
        const keel=[0,.04,length/2];
        const root=[side*.15,.45,length/2];
        const open=step===6||side<0;
        const wing=(x,z)=>[side*(open?x:.14+x*.12),open?.43+x*.14:.37+x*.68,z-length/2];
        face([nose,keel,root],side<0?reverse:turned);
        face([nose,root,wing(1,length),wing(1,shoulder)],side<0?stock:turned);
        // The second folded layer is visible as a crease along the wing.
        edge(nose,wing(.62,shoulder+.05),.008,rim);
      }
    }
    // A small terracotta mark on the tail makes the body orientation legible.
    if(step>=5)edge([0,.045,length/2],[.052,.175,length/2],.012,accent);
  }
  return {object,materials};
}
