/* The distant ridge is sampled in azimuth. Nearby housing, roof structures and
   trees are fixed to the world, so they shift against it as the camera moves. */
(()=>{
  "use strict";
  const T=THREE,{seeded,surface,gradient}=DepotArt;
  const landscape={
    art:null,
    hasCampus(id){return id>=8&&id<=12&&!!globalThis.EchoVista?.ready},
    get ready(){return (this.art?.naturalWidth??this.art?.width??0)>0},
    paint,surround
  };
  if(typeof Image!=="undefined"){
    landscape.art=new Image();
    landscape.art.src="assets/ridges.webp";
  }
  // Colour grading is done once per backdrop. Keep the clouds' local contrast
  // while matching their highlights to the directional light of the scene.
  function paint(c,w,h,id,lighting){
    if(lighting||!landscape.ready)return false;
    const time=lighting?.time??(id===1?12:id===2?18:21);
    const dx=(id*419)%Math.round(w/2);
    c.save();c.beginPath();c.rect(0,0,w,h);c.clip();
    // Overlap the east and west edges on the cylinder, including the wrap at 360°.
    const span=w/2,fade=164,tile=surface(span+fade,h);
    tile.drawImage(landscape.art,0,0,span+fade,h);
    const edge=tile.createLinearGradient(0,0,fade,0);
    edge.addColorStop(0,"#0000");edge.addColorStop(1,"#000");
    tile.globalCompositeOperation="destination-in";
    tile.fillStyle=edge;tile.fillRect(0,0,span+fade,h);
    for(let x=-dx-span;x<w;x+=span)c.drawImage(tile.canvas,x,0);
    c.globalCompositeOperation="multiply";
    const tint={
      6:["#8d99dc","#ffd5af","#ffd3ad","#927e9a"],
      12:["#9ad3ff","#b5efff","#d0faff","#b3dedf"],
      18:["#6f609d","#ff9376","#ffad79","#6e5393"],
      21:["#0a1641","#293473","#4059a2","#293578"]
    }[time];
    gradient(c,0,h,[[0,tint[0]],[.48,tint[1]],[.655,tint[2]],[1,tint[3]]]);
    c.globalCompositeOperation="screen";
    const mist={6:"#fd946275",12:"#98f4ff33",18:"#ff563555",21:"#002a6c44"}[time];
    gradient(c,0,h,[[0,"#00000000"],[.63,mist],[.93,"#16234a12"],[1,"#10193322"]]);
    c.restore();
    return true;
  }

  // Narrow projecting window bays, recessed laundry balconies and window A/C
  // boxes are baked into three reusable elevations instead of thousands of quads.
  function facade(kit,style,rand){
    const c=surface(192,512),night=kit.lighting.time===21,lamps=kit.lighting.lamps;
    const warm=kit.lighting.time===18;
    const concrete=night?["#334963","#455773","#555873"]:
      warm?["#c9a7a1","#c8b7b4","#ac8a91"]:["#becacc","#dedad2","#b8b1aa"];
    const wall=concrete[style],shadow=night?"#1f2949":"#526377";
    c.fillStyle=wall;c.fillRect(0,0,192,512);
    for(let i=0;i<6;i++){
      const x=i*32,balcony=style===1?i%3===1:i===2||i===3;
      c.fillStyle=balcony?shadow:"#18274336";c.fillRect(x,0,balcony?32:5,512);
      c.fillStyle="#f0fff133";c.fillRect(x+5,0,3,512);
      for(let j=0;j<16;j++){
        const y=j*32;
        c.fillStyle=shadow;c.fillRect(x+6,y+4,23,19);
        const lit=rand()<lamps*.40;
        c.fillStyle=lit?(rand()<.66?"#ffe1a5":"#b6eeff"):night?"#172847":rand()<.43?"#55718c":"#385977";
        c.fillRect(x+7,y+6,21,15);
        c.fillStyle=lit?"#32486085":wall;c.fillRect(x+16,y+6,2,15);
        c.fillStyle="#0719314a";c.fillRect(x,y,32,4);c.fillRect(x+6,y+21,24,3);
        if(balcony){
          c.fillStyle=wall;c.fillRect(x,y+22,32,9);
          c.fillStyle="#edfbff99";c.fillRect(x,y+19,32,1.5);
          for(let v=2;v<32;v+=6)c.fillRect(x+v,y+20,1,3);
        }else if(rand()<.52){
          c.fillStyle=shadow;c.fillRect(x+19,y+23,10,7);
          c.fillStyle=night?"#63738b":"#edf5ed";c.fillRect(x+17,y+22,10,6);
          c.fillStyle=shadow;c.fillRect(x+20,y+24,5,3);
        }
      }
    }
    const map=new T.CanvasTexture(c.canvas);map.colorSpace=T.SRGBColorSpace;
    map.userData.prefilter=true;map.anisotropy=4;
    return new T.MeshBasicMaterial({map});
  }
  function texture(c){
    const map=new T.CanvasTexture(c.canvas);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;map.userData.prefilter=true;
    return map;
  }
  function sheet(kit,parent,material,cols,rows,at){
    const vertices=[],uv=[],index=[];
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      vertices.push(...at(i/cols,j/rows));uv.push(i/cols,j/rows);
      const a=j*(cols+1)+i;
      if(i&&j)index.push(a-1,a-cols-2,a,a-cols-2,a-cols-1,a);
    }
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
    g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();
    return kit.obj(g,material,0,0,0,parent);
  }

  // Clear Water Bay. Continuous granite skirts give way to scrub and treetops.
  // Each strip has its own ridge, gullies, tidal edge and waterline.
  function bay(kit,root,rand){
    const {group,mat,box,beam,detail,obj}=kit,water=-3.35;
    const coast=group(0,water,0,root);coast.name="clear-water-headlands";
    const rock=surface(768,320);
    gradient(rock,0,320,[[0,"#587e48"],[.26,"#294c43"],[.52,"#759044"],[.8,"#425d32"],[1,"#47697a"]]);
    for(let i=0;i<16000;i++){
      const x=rand()*768,y=rand()*320,r=rand()*5+1;
      if(y>281+14*Math.sin(x*.023)+12*Math.sin(x*.069)+rand()*8){
        rock.fillStyle=rand()<.37?"#53515d":"#b39e87";
        rock.fillRect(x,y,r,1+r*2);
        rock.fillStyle="#f4f1d598";rock.fillRect(x,y,r*.6,r*.75);
      }else{
        rock.fillStyle=rand()<.5?"#203f3366":"#acbb595f";
        rock.fillRect(x,y,r,r*.79);
      }
    }
    const canopy=new T.MeshStandardMaterial({map:texture(rock),side:T.DoubleSide,roughness:.94}),mist=mat(0xb2d9cf);
    const shallows=surface(256,96);
    gradient(shallows,0,96,[[0,"#16354000"],[.45,"#11374a50"],[.95,"#083d57ad"],[1,"#38726580"]]);
    for(let j=0;j<650;j++){
      shallows.fillStyle=j%3?"#24505a33":"#b1eccb49";
      shallows.fillRect(256*rand(),87-rand()**3*78,1+rand()*6,.7);
    }
    const reflection=new T.MeshBasicMaterial({map:texture(shallows),side:T.DoubleSide,transparent:true,depthWrite:false});
    for(const [x,z,w,d,h,phase,angle] of [
      [-39,-45,26,9,10.3,2,-.29],[41,-54,25,10,9.2,6,.37],
      [-13.3,-67,9.4,4,3.61,4,.2],[-39,-24,13.4,7.5,5.8,9,-.48]
    ]){
      const g=group(x,0,z,coast);g.rotation.y=angle;
      function at(u,v){
        const t=2*u-1,arc=Math.sqrt(Math.max(0,1-t*t));
        const ridge=.7+.17*Math.sin(7*t+phase)+.094*Math.cos(15*t-phase)+.049*Math.sin(31*t+phase);
        const shore=.88+.146*Math.cos(15*t+phase)+.07*Math.cos(36*t);
        const y=arc*h*Math.pow(Math.max(0,Math.sin(Math.PI*v)),.71)*
          (ridge+.057*Math.sin(19*t+v*6)+.046*Math.sin(t*67+phase+v*19));
        return [w*t+.81*arc*Math.sin(v*7+t*11),y,d*(arc*shore*(1-2*v)+.25*Math.sin(t*4+phase))];
      }
      sheet(kit,g,canopy,56,10,at);
      sheet(kit,g,reflection,56,1,(u,v)=>{
        const [px,,pz]=at(u,0);
        return [px,0,pz+v*h*.67*Math.sin(Math.PI*u)];
      });
      for(let j=0;j<62;j++){
        const u=.047+rand()*.906,v=.09+rand()*.47,[px,py,pz]=at(u,v);
        const s=(.42+rand()*.65)*h*.134;
        detail.frond(g,j%3===0?0:1,px,py+s*.18,pz,s*1.5,s,rand()-.5);
        if(j%3!==0)continue;
        const [a,,b]=at(u,0);
        box(a,.036,b+.12,.35+rand()*.95,.033,.11,mist,g).rotation.y=rand()*.5-.25;
      }
    }
    // Broken rock revetment below the promenade, lower faces at the tide line.
    const stone=[0x526974,0x6c7372,0x8d8578,0x485968].map(n=>mat(n));
    const boulder=new T.DodecahedronGeometry(1);
    for(let j=0;j<94;j++){
      const x=-26+.62*j,z=-11.6-Math.min(6.28,Math.max(0,x-8.75)*1.5)-rand();
      const b=obj(boulder,stone[j%4],x,.1,z,coast);
      b.scale.set(.64+rand(),.22+.59*rand(),.5+rand()*.69);b.rotation.set(rand()*.3,j*.94,.24*rand());
      if(j%4===0)detail.frond(coast,1,x,.63,z+.63,1.7,.95,j*.4);
    }
    const hull=mat(0x1b4154),porcelain=mat(0xf4efe0),teal=mat(0x2b777b),ochre=mat(0xdc6a36);
    const canvas=new T.MeshStandardMaterial({color:0xfff6dc,roughness:.8,side:T.DoubleSide});
    function boat(x,z,size,heading,ferry=false){
      const g=group(x,.012,z,coast);g.rotation.y=heading;g.scale.setScalar(size);
      g.name=ferry?"harbour-launch":"dinghy";
      sheet(kit,g,reflection,8,1,(u,v)=>[(u-.5)*2.21,.001,.211+v*Math.sin(u*Math.PI)*1.17]);
      const base=ferry?teal:hull;
      box(0,.119,0,1.65,.218,.51,base,g);
      for(const side of [-1,1]){
        const b=box(.995,.158,side*.131,.53,.207,.038,base,g);
        b.rotation.y=.54*side;
        box(-.025,.213,side*.257,1.65,.036,.038,porcelain,g);
        for(let i=0;i<3;i++){
          box(-1.04-i*.51,.012,side*(.31+.109*i),.39,.022,.053,mist,g).rotation.y=side*.2;
        }
      }
      box(.02,.282,0,1.74,.088,.53,porcelain,g);
      if(ferry){
        box(0,.47,0,1.44,.29,.424,hull,g);
        for(let n=-3;n<=3;n++)box(n*.208,.47,0,.025,.297,.45,porcelain,g);
        box(.01,.658,0,1.59,.093,.533,porcelain,g);
        box(.334,.779,0,.43,.185,.37,hull,g);
        box(-.225,.758,0,.17,.21,.24,ochre,g);
        beam(.24,.84,0,.24,1.13,0,.028,porcelain,g);
      }else{
        beam(.09,.28,0,.09,2.73,0,.03,hull,g);
        box(-.27,.446,0,.9,.18,.333,teal,g);
        for(const sign of [-1,1]){
          const at=(u,v)=>[.09+sign*(.065+u*(1-v)*.91),.57+v*(sign===1?1.67:2.09),.27*(1-v)*Math.sin(Math.PI*u)];
          sheet(kit,g,canvas,5,2,at);
          const color=sign===1?ochre:teal;color.side=T.DoubleSide;
          sheet(kit,g,color,5,1,(u,v)=>{
            const [x,y,z]=at(u,.27+.052*v);return [x,y,z+.012];
          });
        }
      }
    }
    boat(-6.3,-31,1.05,-.41);boat(12,-39,1.46,.51);boat(1,-46,1.92,.16,true);
    boat(22,-33,.69,-.71);boat(-22,-24,.61,-.22);
  }

  // The mullions, interior blinds and reflected buildings are baked once per
  // window type. Parapets, brise-soleils, stairs and galleries have real depth.
  function gallery(kit,rand,variant){
    const c=surface(576,96),{time,lamps}=kit.lighting;
    const [sky,ground]={
      6:["#c5b6ab","#294657"],12:["#87b7cf","#284258"],
      18:["#cb8b7a","#2c304c"],21:["#33497b","#0d1934"]
    }[time];
    gradient(c,0,96,[[0,sky],[.89,ground],[1,"#161e30"]]);
    for(let j=0;j<20;j++){
      c.fillStyle=j%3?"#0d192942":"#3b4d6265";
      c.fillRect(rand()*576,28+rand()*30,12+rand()*45,71);
    }
    for(let j=0;j<18;j++){
      const x=32*j,on=rand()<lamps*(variant?.64:.38);
      if(on){
        c.fillStyle=rand()<.28?"#98d5edc4":"#ffce8cd6";c.fillRect(x,4,32,80);
        c.fillStyle="#fff0bd";c.fillRect(x+3,14,26,3);
        c.fillStyle="#59434971";c.fillRect(x+12,61,20,22);
      }
      if(rand()>.5){
        const n=2+rand()*6;c.fillStyle="#e8dfca67";
        for(let k=0;k<n;k++)c.fillRect(x,7+6*k,32,4);
      }
      c.fillStyle="#152333";c.fillRect(x,0,3,96);
      c.fillStyle="#d9e4e880";c.fillRect(x+3,0,1,96);
    }
    for(const y of [0,variant?63:28,83]){
      c.fillStyle="#121e30";c.fillRect(0,y,576,y?4:9);
      c.fillStyle="#d9e6ef65";c.fillRect(0,y+4,576,1);
    }
    c.fillStyle="#0b122672";c.fillRect(0,0,576,19);
    return new T.MeshBasicMaterial({map:texture(c)});
  }

  function district(kit,root,rand){
    const {level:{id},detail,box,mat,group,beam,lighting}=kit;
    const slot=id-8,brick=id===8||id===11,green=id===9,coastal=id===10,modern=id===12;
    const dark=mat(0x283746),stone=mat(0xdacdb7),ice=mat(0xe1e6df),steel=mat(0x536271);
    const edge=mat([0x7e4430,0x396455,0xe5eef1,0x983e2f,0x8d9baa][slot]);
    const frame=modern||coastal?ice:stone;
    const glow=lighting.lamps?mat(modern?0x85d8ff:0xffd090,true):steel;
    const wall=detail.stone(brick?"brick":coastal||modern?"porcelain":"sandstone")||frame;
    const glazing=Array.from({length:5},(_,j)=>gallery(kit,rand,j%2));

    // Positions are in world space. Keep an open sightline through the pavilion
    // and preserve the north shore and the negative space around each landmark.
    const wings={
      8:[[-26,-13,1.14,12,4,1],[-27,5,1.66,17,3,0],[-12,22,2.8,16,5,2],
         [8,23,3.32,15,3,0],[31,10,-1.27,14,5,1],[27,-16,-.86,13,4,0],[-11,-24,.29,14,5,1]],
      9:[[-27,-9,1.17,15,3,1],[-29,11,1.87,13,4,3],[-8,24,3.34,16,3,1],
         [17,28,3.71,18,4,3],[29,-17,-1.13,11,3,2],[-6,-27,.15,14,3,2]],
      10:[[-26,-4,1.64,10,3,0],[-24,12,2.16,15,5,1],[-5,23,3.02,18,5,2],
          [14,22,3.39,14,4,1],[32,12,-1.38,12,6,1],[34,-9,-1.91,12,3,0]],
      11:[[-25,-9,1.57,12,5,0],[-26,9,1.57,16,4,1],[0,25,3.14,20,5,1],
          [26,13,-1.35,14,5,1],[27,-13,-1.78,13,4,1],[3,-23,0,18,4,0]],
      12:[[-27,-11,1.03,13,4,0],[-24,6,1.71,14,4,1],[-7,22,3.23,17,4,0],
          [12,23,3.63,13,5,1],[32,9,-1.34,12,4,1],[32,-14,-.93,13,5,1],[4,-21,.13,17,3,0]]
    }[id];
    for(const [n,[x,z,yaw,w,count,rise]] of wings.entries()){
      const g=group(x,-.65,z,root);g.rotation.y=yaw;
      g.name=["pok-fu-lam-college","sha-tin-hill-college","bay-terrace","hung-hom-academic-wing","kowloon-tong-labs"][slot];
      const bay=2.03,lo=1.52+rise,roof=lo+count*bay;
      // Deep plinth, shadow undercroft, facing piers, and a planted sill.
      box(0,rise*.5-1.24,0,w+2,rise+2.5,8,wall,g);
      box(0,lo*.5,-.29,w-.53,lo,4.52,dark,g);
      box(0,lo*.55,2,w-.62,lo*.73,.14,glazing[1],g);
      box(0,lo-.26,2.45,w+.1,.07,.069,glow,g);
      for(let j=0;j<=5;j++)box((j/5-.5)*(w-.3),lo*.5,2.43,.29,lo,.62,frame,g);
      box(0,rise+.23,3.36,w+.3,.49,.91,frame,g);
      for(let j=0;j<8;j++){
        const u=(j/7-.5)*(w-1);
        detail.frond(g,j%4===0?2:1,u,rise+.69,3.47,w*.18,.87+rand()*.45,.33*rand());
      }
      for(let j=0;j<count;j++){
        const y=lo+bay*j,back=coastal?-j*.48:modern&&j%2?-.33:0;
        box(0,y+bay*.5,back-.24,w,bay,4.81,wall,g);
        box(0,y+1.07,back+2.19,w-.36,1.38,.12,glazing[(j+n)%glazing.length],g);
        box(0,y+.083,back+.15,w+.42,.18,5.71,frame,g);
        box(0,y+1.87,back+2.48,w+.13,.146,.74,edge,g);
        if(brick||green)box(0,y+.34,back+2.77,w+.15,.41,.156,wall,g);
        if(green||coastal){
          box(0,y+.81,back+2.85,w+.14,.064,.085,steel,g);
          box(0,y+.53,back+2.85,w+.14,.044,.055,steel,g);
        }
      }
      const top=coastal?-.48*(count-1):0;
      box(0,roof+.092,top,w+.86,.24,6.51,frame,g);
      box(0,roof+.27,top+3.23,w+.88,.156,.12,edge,g);
      // End stair, elevator overrun, roof louvres and sun-facing fins.
      const side=n%2?1:-1;
      box(side*(w*.5-.63),roof*.5+.41,top*.5+1.92,1.51,roof+.82,2.78,wall,g);
      box(side*(w*.5-.63),roof+.9,top*.5+1.92,1.73,.18,3.07,frame,g);
      for(let j=0;j<count;j++){
        box(side*(w*.5-.63),lo+.6+j*bay,top*.5+3.35,1.06,.5,.09,glazing[0],g);
      }
      const fins=modern?12:green?5:7;
      for(let j=0;j<=fins;j++){
        const u=(j/fins-.5)*(w-1.9)-side*.48;
        const blade=box(u,lo+bay*count*.5,2.54+top*.5,modern?.12:.18,bay*count,.74,modern?ice:frame,g);
        if(modern)blade.rotation.y=-.64;
        if(coastal)blade.rotation.x=-Math.atan(.48/bay);
      }
      if(id===8||green){
        // Overhanging copper or tile roof, two pitched faces and a ridged cap.
        for(const sign of [-1,1]){
          const slope=box(0,roof+.83,1.63*sign,w+.72,.16,3.51,green?edge:mat(0x455d5b),g);
          slope.rotation.x=sign*.34;
        }
        box(0,roof+1.45,0,w+.93,.154,.31,dark,g);
      }else{
        box(.57,roof+.59,top-.64,w*.47,1,2.31,steel,g);
        for(let j=0;j<4;j++){
          box(.57,roof+.35+j*.22,top+.55,w*.48,.092,.18,frame,g);
        }
        for(const s of [-1,1]){
          box(s*w*.31,roof+.62,top,.066,1.18,.066,steel,g);
          box(s*w*.31,roof+1.29,top,.12,.12,.12,glow,g);
        }
      }
    }
    // Walkway over the stepped arrival garden, between the two west wings.
    const pass=group(green?-23.5:-21,green?2.1:3.55,0,root);
    pass.rotation.y=Math.PI/2;pass.name="west-gallery";
    for(const h of [0,1.87])box(0,h,0,12.4,.19,2.7,h?edge:frame,pass);
    box(0,1,-.87,12.35,1.77,.12,glazing[1],pass);
    for(let j=-3;j<=3;j++){
      box(j*2,.91,1.07,.126,1.9,.19,steel,pass);
      if((modern||id===11)&&j<3)beam(j*2,.1,1.11,j*2+2,1.8,1.11,.117,frame,pass);
    }
    for(const y of [.5,.88,1.77])box(0,y,1.09,12.26,.061,.084,y>1?glow:steel,pass);
    for(const s of [-1,1])box(s*4.69,-2,0,.46,4,1.43,wall,pass);
    for(let n=0;n<3;n++){
      const row=group(-15.25-1.78*n,.11+n*.36,0,root);
      row.rotation.y=Math.PI/2;
      for(const d of [-1,1]){
        box(d*4.76,.23,0,5.76,.54,.92,wall,row);
        box(d*4.76,.51,0,5.87,.088,1.02,frame,row);
        for(let j=0;j<6;j++)detail.frond(row,(j+n)%3===1?2:1,d*(2.32+j*.96),.81,0,1.56,.82+rand()*.49,.12*j);
      }
      for(let j=0;j<3;j++)box(0,.115*j,.52-.53*j,3.41,.145,.544,frame,row);
    }
    // Low retaining walls and a second line of trees soften exposed ground,
    // with a continuous rear path framed by the CUHK pavilion.
    const borders=[[0,18.44,Math.PI,40],[-23.68,0,Math.PI/2,25],[green?29:32,0,-Math.PI/2,30]];
    if(!coastal)borders.push([0,-18.56,0,41]);
    for(const [x,z,yaw,length] of borders){
      const row=group(x,-1.1,z,root);row.rotation.y=yaw;
      box(0,-.93,0,length,2.89,6,wall,row);
      box(0,.59,0,length,.16,6.1,frame,row);
      box(0,.91,2.63,length,.7,.65,wall,row);
      box(0,1.29,2.63,length,.09,.82,frame,row);
      for(let j=0;j<length/1.81;j++){
        const u=-length*.5+1.81*j;
        detail.frond(row,j%3?1:2,u,1.54+rand()*.45,2.59,3.02,1.56,rand()*.5);
        const h=2.49+rand()*3.21;
        if(j%2===0)detail.frond(row,j%8===0&&id===11?3:0,u,.33+h*.5,1.21,h*1.24,h,rand()-.5);
      }
    }
    if(green){
      const path=group(24.88,-.24,-1.7,root);path.rotation.y=-Math.PI/2;
      box(0,-.15,0,8.5,.23,4.05,detail.stone("campus-paving")||stone,path);
      for(const s of [-1,1]){
        box(s*3.81,.17,0,.66,.42,4.02,wall,path);
        for(let j=-2;j<=2;j++)detail.frond(path,2,s*3.81,.58,j*.86,1.63,1.02,.84*j);
      }
      for(const d of [-1,1]){
        box(d*2.98,.633,-.92,.28,1.46,.28,dark,path);
        box(d*2.98,1.57,-.92,.351,.42,.351,glow,path);
        box(d*2.98,1.82,-.92,.51,.09,.51,dark,path);
      }
      for(let j=-5;j<=5;j++){
        box(j*.82,.426,-1.1,.11,.98,.118,frame,path);
      }
      for(const y of [.35,.911])box(0,y,-1.1,8.41,.136,.18,frame,path);
    }
  }

  function surround(kit){
    const {level,group,box,mat}=kit,id=level.id;
    const rand=seeded(2018+id),root=group();root.name="campus-surroundings";
    // Leave the CUHK pavilion and the northern side of the HKUST bay open.
    const towers={
      8:[[24,-26,16],[29,-20,13],[39,-26,21],[41,-18,16],[23,25,13],[33,31,19],
         [7,34,16],[-9,-35,13],[-16,-32,16],[-28,18,14]],
      9:[[-27,29,9],[-24,35,12],[-16,35,11]],
      10:[[-21,27,12],[-13,29,14],[12,32,10],[19,34,12]],
      11:[[28,-25,17],[35,-17,16],[41,-12,14],[42,13,16],[38,17,21],[34,26,18],
          [21,25,15],[8,-27,13],[-5,-32,17],[-15,-28,20],[-29,18,17]],
      12:[[24,-27,12],[31,-26,15],[46,-23,17],[47,16,16],[40,23,19],
          [7,31,12],[-13,-27,19],[-22,27,15]]
    }[id];
    const walls=[0,1,2].map(i=>facade(kit,i,rand));
    const coping=mat(kit.lighting.time===21?0x445878:0xc3c5c4);
    for(const [n,[x,z,height]] of towers.entries()){
      const frame=group(x*1.17,-2,z*1.17,root),w=3.5+rand()*2.3,d=3.65+rand()*1.45;
      frame.rotation.y=(n%4)*.18-.25;
      box(0,height*.5,0,w,height,d,walls[n%3],frame);
      box(0,1.69,0,w+2.6,3.77,d+1.9,walls[(n+1)%3],frame);
      box(0,3.65,0,w+2.78,.17,d+2.02,coping,frame);
      box(-w*.49,height*.54,d*.21,w*.22,height*.91,d*.45,coping,frame);
      if(n%3!==0){
        const wingH=height*(n%2?.91:.78);
        box(.48*w,.5*wingH,.14*d,.62*w,wingH,d*.88,walls[(n+1)%3],frame);
        box(.48*w,wingH,.14*d,.62*w+.14,.21,d*.88+.14,coping,frame);
      }
      box(0,height+.11,0,w+.16,.21,d+.16,coping,frame);
      box(-w*.085,height+.48,0,w*.59,.84,d*.72,coping,frame);
      box(w*.12,height+1.07,-d*.17,w*.22,.46,d*.17,coping,frame);
      if(n%2===0)box(-w*.16,height+1.49,.23,.044,1.48,.044,coping,frame);
    }
    district(kit,root,rand);
    if(id===10)bay(kit,root,seeded(45132));
    root.traverse(o=>{o.castShadow=o.receiveShadow=false;});
  }
  globalThis.EchoHills=landscape;
})();
