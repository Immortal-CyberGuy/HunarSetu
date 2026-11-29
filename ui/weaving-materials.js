import {CanvasTexture, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, DoubleSide} from 'three';

// These small, seeded workshop materials are generated only when a model is opened.
function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function surface(width,height,paint,repeat=false) {
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  paint(canvas.getContext('2d'),width,height);
  const texture=new CanvasTexture(canvas);
  texture.colorSpace=SRGBColorSpace;
  if(repeat) {texture.wrapS=texture.wrapT=RepeatWrapping;}
  return texture;
}

function woodGrain(){
  return surface(384,96,(ctx,w,h)=>{
    const random=seeded(19);
    ctx.fillStyle='#dfc59f';
    ctx.fillRect(0,0,w,h);
    for(let i=0;i<230;i++){
      const y=random()*h, amplitude=.3+random()*2, phase=random()*6.28, bend=random()*.5;
      ctx.strokeStyle=random()>.5?'rgba(88,46,19,.21)':'rgba(255,246,212,.25)';
      ctx.lineWidth=random()*.9+.18;ctx.beginPath();
      for(let x=0;x<=w;x+=3) {
        const v=y+amplitude*Math.sin(phase+x*.019)+bend*Math.sin(x*.065+phase*2);
        if(!x)ctx.moveTo(x,v);else ctx.lineTo(x,v);
      }
      ctx.stroke();
    }
  },true);
}

function fibreGrain(){
  return surface(96,96,(ctx,w,h)=>{
    const random=seeded(321);
    const pixels=ctx.createImageData(w,h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const fine=14*Math.cos((y*2+x)*Math.PI/4)+5*Math.sin(x*Math.PI/8);
      const value=Math.round(224+fine+random()*20);
      const i=(y*w+x)*4;pixels.data.set([value,value,value,255],i);
    }
    ctx.putImageData(pixels,0,0);
  },true);
}

function motif(){
  const cols=91, rows=83, scale=7;
  const colors=['#123f47','#17505b','#271f22','#bb562f','#e9b670','#e9dcc1','#743c2f','#417269'];
  function yarn(x,y) {
    const border=Math.min(x,cols-1-x,y,rows-1-y);
    if(border<2)return 2;
    if(border===2 || border===10)return 4;
    if(border===3 || border===9)return 6;
    if(border<9){
      const t=(Math.min(x,cols-1-x)===border?y:x)%9;
      return Math.abs(t-4)+Math.abs(border-6)<3?4:0;
    }
    if(border===11)return 3;
    const dx=Math.abs(x-45),dy=Math.abs(y-41);
    const diamond=dx+dy;
    if(diamond<4)return 4;
    if(diamond<8)return diamond===7?2:3;
    if(diamond<13)return diamond===12?4:1;
    if(diamond<17)return 3;
    if(diamond===17||diamond===18)return 5;
    if(diamond<23)return Math.max(dx,dy)%6<3?6:3;
    if(diamond<25)return 4;
    if(diamond<28 && (dx%6<3||dy%6<3))return 3;
    const sx=Math.abs((x+2)%13-6),sy=Math.abs((y+3)%13-6);
    if(sx+sy<2)return 4;
    if(sx+sy===2)return 7;
    return (x+y)%6===0?1:0;
  }
  return surface(cols*scale,rows*scale,(ctx,w,h)=>{
    const random=seeded(571);
    for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
      ctx.fillStyle=colors[yarn(x,y)];
      ctx.fillRect(x*scale,y*scale,scale,scale);
      ctx.fillStyle='rgba(255,241,203,'+(.045+random()*.12)+')';
      ctx.fillRect(x*scale+1,y*scale+1,scale-1,1);
      ctx.fillStyle='rgba(26,12,10,.18)';ctx.fillRect(x*scale,y*scale+scale-1,scale,1);
      ctx.fillStyle='rgba(255,248,221,.10)';ctx.fillRect(x*scale+2,y*scale+2,1,3);
    }
  });
}

export function studioMaterials(kind){
  const wood=woodGrain(), fibre=fibreGrain();
  const mat=(color,props={})=>new MeshStandardMaterial({color,roughness:.83,...props});
  const yarn=color=>mat(color,{map:fibre,bumpMap:fibre,bumpScale:.012});
  return {
    walnut:mat('#90613f',{map:wood,roughness:.55}), oak:mat('#c59d6e',{map:wood,roughness:.58}),
    edge:mat('#71543d',{map:wood,roughness:.63}), ivory:yarn('#eee0ba'),cream:yarn('#f6e9ca'),
    brass:mat('#b99049',{metalness:.5,roughness:.35}), iron:mat('#443c34',{metalness:.45}),
    red:yarn('#b6452f'),redLight:yarn('#d46b41'),blue:yarn('#245d74'),blueLight:yarn('#397e91'),
    creamLight:yarn('#fff2d4'),teal:yarn('#286665'),tealLight:yarn('#3a8580'),
    bluePaper:mat('#255f74',{side:DoubleSide}),paper:mat('#efdaaa',{side:DoubleSide}),ochre:mat('#d3a350',{side:DoubleSide}),
    coral:mat('#c85636',{side:DoubleSide}),jade:mat('#367976',{side:DoubleSide}),
    tape:mat('#c7aa78',{roughness:.42}),cloth:mat('#ffffff',{map:kind==='loom'?motif():null,bumpMap:fibre,bumpScale:.02,side:DoubleSide})
  };
}
