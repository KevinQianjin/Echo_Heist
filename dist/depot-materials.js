/* World-sized painted metal, anti-slip grating and worn dock concrete. */
(() => {
  "use strict";
  const T=THREE;
  const {seeded,surface,line}=DepotArt;
  function canvasMap(canvas,color=false){
    const t=new T.CanvasTexture(canvas);
    if(color)t.colorSpace=T.SRGBColorSpace;
    t.anisotropy=4;
    return t;
  }
  function weathered(c,rand,metalness=.24){
    const {width:w,height:h}=c.canvas,paint=c.getImageData(0,0,w,h),p=paint.data;
    const rough=surface(w,h),map=rough.createImageData(w,h),r=map.data;
    // Interpolate a wetness field separately from fine grit, so only the wet islands shine.
    const size=34,nx=Math.ceil(w/size)+1,ny=Math.ceil(h/size)+1;
    const noise=Float32Array.from({length:nx*ny},rand);
    for(let y=0;y<h;y++){
      const row=Math.floor(y/size)*nx,fy=y/size%1;
      for(let x=0;x<w;x++){
        const k=4*(y*w+x),i=row+Math.floor(x/size),fx=x/size%1;
        const m=(noise[i]*(1-fx)+noise[i+1]*fx)*(1-fy)+(noise[i+nx]*(1-fx)+noise[i+nx+1]*fx)*fy;
        const wet=EchoSim.clamp((m-.49)*5.2,0,1);
        const grit=(rand()-.53)*18;
        const gain=1+(m-.5)*.21-wet*.085;
        p[k]=p[k]*gain+grit;p[k+1]=p[k+1]*gain+grit;p[k+2]=p[k+2]*gain+grit+wet*4;
        r[k]=r[k+1]=r[k+2]=162-wet*112+grit*1.3;r[k+3]=255;
      }
    }
    c.putImageData(paint,0,0);rough.putImageData(map,0,0);
    const wet=canvasMap(rough.canvas);
    return new T.MeshStandardMaterial({color:0xffffff,map:canvasMap(c.canvas,true),
      metalness,roughness:.92,roughnessMap:wet,bumpMap:wet,bumpScale:.013});
  }
  function stenciled(c,text,x,y,size,color="#c6d5cf"){
    c.font="bold "+size+"px Arial, sans-serif";
    c.textAlign="center";c.textBaseline="middle";c.fillStyle=color;
    c.fillText(text,x,y);
  }
  function deckSurface(rect,index,station=null){
    const [x0,x1,z0,z1]=rect,scale=station?Math.min(74,860/(x1-x0)):94,rand=seeded(index+703+(station?.id||0)*29);
    const w=Math.ceil((x1-x0)*scale),h=Math.ceil((z1-z0)*scale);
    const c=surface(w,h),base=station?["","#525e64","#3e6469","#544c60","#4a5960","#45566a","#444664"][station.id]:index===0?"#435564":"#384b55";
    c.fillStyle=base;c.fillRect(0,0,w,h);
    const cols=Math.max(1,Math.round(w/144)),rows=Math.max(1,Math.round(h/145));
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const x=i*w/cols,y=j*h/rows,ww=w/cols,hh=h/rows;
      c.fillStyle=rand()<.4?"#94bacc12":"#09162310";c.fillRect(x,y,ww,hh);
      c.strokeStyle="#1b2e3b";c.lineWidth=2;c.strokeRect(x,y,ww,hh);
      c.strokeStyle="#a0b7b844";c.lineWidth=1;c.strokeRect(x+2,y+2,ww-4,hh-4);
      for(const sx of [x+7,x+ww-7])for(const sy of [y+7,y+hh-7]){
        c.fillStyle="#1a2932";c.fillRect(sx-2,sy-2,5,5);c.fillStyle="#99a3a3";c.fillRect(sx-1,sy-1,3,2);
      }
    }
    c.strokeStyle=station?.accent||"#d9a54b";c.lineWidth=station?3:6;c.strokeRect(15,15,w-30,h-30);
    c.strokeStyle="#c4d3c3";c.lineWidth=1.6;c.strokeRect(24,24,w-48,h-48);
    for(const z of [h/2-87,h/2+87]){
      c.setLineDash([22,16]);line(c,0,z,w,z,3,"#f5dab39c");c.setLineDash([]);
    }
    // Stencils and drains line up with the actual platform exits.
    if(station){
      const size=Math.min(55,h*.12,w*.21);
      stenciled(c,station.serial+" / 0"+station.id,w*.5,h*.142,size*.44,station.accent);
      for(let j=0;j<2;j++)for(let x=36;x<w-31;x+=29)line(c,x,j?h-22:22,x+10,j?h-31:31,3,"#ccdad877");
    }else if(index===0){
      stenciled(c,"07",w*.29,h*.817,109,"#bcc7bc");
      stenciled(c,"TRANSFER",w*.29,h*.900,19);
      for(const z of [h*.073,h*.905]){
        c.fillStyle="#1c2d35";c.fillRect(w*.58,z,w*.32,18);
        for(let x=w*.58;x<w*.90;x+=8)line(c,x,z,x+5,z+18,2.2,"#52636b");
      }
    }else if(index===1){
      stenciled(c,"B",w*.48,h*.718,95,"#deb565");stenciled(c,"LOCK",w*.48,h*.835,18);
    }else if(index===2)stenciled(c,"OUT",w*.47,h*.84,59);
    if(!station)for(let i=0;i<3;i++){
      const x=index===0?w-133+i*32:54+i*32;
      line(c,x,h/2-20,x+14,h/2,6,"#f4c879");
      line(c,x+14,h/2,x,h/2+20,6,"#f4c879");
    }
    for(let i=0;i<w*h/156;i++){
      const x=rand()*w,y=rand()*h;
      line(c,x,y,x+rand()*17,y-rand()*2,rand()*2.2,rand()>.25?"#14222866":"#98b0bd44");
    }
    // Soft pools from the warm work lamps and the cool floodlights on the opposite quay.
    for(const [x,z,color] of [[.72,.02,station?.accent||"#ffa55a"],[.20,.92,"#68bded"]]){
      const xx=w*x,zz=h*z;
      const pool=c.createRadialGradient(xx,zz,2,xx,zz,w*.66);
      pool.addColorStop(0,color+"83");pool.addColorStop(.32,color+"33");pool.addColorStop(1,color+"00");
      c.fillStyle=pool;c.fillRect(0,0,w,h);
      for(let i=0;i<850;i++){
        const d=rand(),offset=(rand()-.5)*(37+d*178);
        c.globalAlpha=(1-d)*rand()*.28;c.fillStyle=color;
        c.fillRect(xx+offset,zz+(z>.5?-1:1)*d*h*.71,rand()*23+1,rand()*2.4);
      }
      c.globalAlpha=1;
    }
    // Shallow deposits follow the seams. Reflected lamp streaks break up on the wet patches.
    if(!station||station.id===5)for(const [dx,dz,r,tint] of [[.23,.64,.16,"#9dcfed"],[.64,.22,.22,"#ffbd73"],[.82,.69,.11,"#75a5c7"]]){
      const cx=w*dx,cy=h*dz,radius=r*w;
      c.save();c.beginPath();
      for(let i=0;i<56;i++){
        const a=i*Math.PI/28,delta=radius*(.84+Math.sin(a*3)*.14+rand()*.24);
        const x=cx+delta*Math.cos(a),y=cy+delta*Math.sin(a)*.52;
        if(!i)c.moveTo(x,y);else c.lineTo(x,y);
      }
      c.closePath();c.clip();
      c.fillStyle="#0a192d64";c.fillRect(cx-radius,cy-radius,2*radius,2*radius);
      const reflection=c.createLinearGradient(cx-radius,cy,cx+radius,cy);
      reflection.addColorStop(0,tint+"00");reflection.addColorStop(.43,tint+"35");
      reflection.addColorStop(.51,tint+"a5");reflection.addColorStop(.57,tint+"40");reflection.addColorStop(1,tint+"00");
      c.fillStyle=reflection;c.fillRect(cx-radius,cy-radius,radius*2,radius*2);
      for(let i=0;i<120;i++){
        const x=cx+(rand()-.5)*radius,y=cy+(rand()-.5)*radius*1.25;
        line(c,x,y,x+rand()*25,y+1,rand()*1.8,tint+"59");
      }
      c.restore();
    }
    if(station)HongKong.paving(c,station.id,index,rand);
    return weathered(c,rand,station?.id===1?.055:index===0?.16:.32);
  }
  function steel(color,seed,grate=false){
    const rand=seeded(seed),c=surface(192,192);
    c.fillStyle=color;c.fillRect(0,0,192,192);
    for(let i=0;i<490;i++){
      const x=rand()*192,y=rand()*192;
      line(c,x,y,x+rand()*2,y+rand()*41,rand()*1.7,rand()<.7?"#0a1a253d":"#c4d5d528");
    }
    if(grate)for(let x=0;x<192;x+=9){
      line(c,x,0,x,192,4,"#0c1b26");
      for(let y=0;y<192;y+=21)line(c,x,y,x+9,y,2,"#819395");
    }
    for(let i=0;i<165;i++){
      const y=rand()*192,x=rand()*(i%2?191:10);
      const rust=rand()>.6;
      c.fillStyle=rust?"#a2553170":"#cdcbad6e";
      c.fillRect(x,y,rand()*5,rand()*2.2);
    }
    return weathered(c,rand,.48);
  }
  globalThis.DepotMaterials={steel,deckSurface};
})();
