/* Cutaway rooftop, dry dock and observatory. The walkable pieces share the collision plan. */
(() => {
  "use strict";
  function buildExpertScene(level,kit){
    const {fixed,live,mat,obj,box,cyl,ball,beam,group,plate,rail,label,band}=kit,T=THREE;
    const dock=level.id===5,sky=level.id===6;
    const ground=sky?EchoCampaign.expertAltitude:()=>0;
    const hull=mat(sky?0x39425b:dock?0x415968:0x46554f),dark=mat(0x2b3946),ink=mat(0x1b2833);
    const deck=mat(sky?0x838592:dock?0x859898:0x83938b),edge=mat(0xafb8b0),silver=mat(0xc7c8b5);
    const trim=mat(sky?0x9c88b1:dock?0xca865c:0xb29c62),copper=mat(0xa87547),brass=mat(0xe8b872);
    const aqua=mat(0x7ff6dc,true),honey=mat(0xffc66a,true),lilac=mat(0xc5b8ff,true),red=mat(0xf58e72,true);
    const accent=sky?lilac:dock?honey:aqua,skyBlue=mat(0x4e7890),seagreen=mat(0x427c75);
    const lamps=[],gates=[],rotors=[];
    let dial,gem,scope;
    const rod=(a,b,r,m,parent=fixed)=>beam(...a,...b,r,m,parent,true);
    function ring(x,y,z,r,t,m,axis="y",parent=fixed){
      const o=obj(new T.TorusGeometry(r,t,6,28),m,x,y,z,parent);
      if(axis==="y")o.rotation.x=Math.PI/2;if(axis==="x")o.rotation.y=Math.PI/2;return o;
    }
    function slab(rect){
      const [x0,x1,z0,z1]=rect,w=x1-x0,d=z1-z0,x=(x0+x1)/2,z=(z0+z1)/2,y=ground(x);
      plate(x,y-.42,z,w,d,.82,.28,hull);plate(x,y-.09,z,w+.05,d+.05,.10,.24,edge);plate(x,y-.025,z,w,d,.08,.20,deck);
      const nx=Math.max(1,Math.round(w/1.75)),nz=Math.max(1,Math.round(d/1.55));
      for(let i=1;i<nx;i++)box(x0+w*i/nx,y+.02,z,.030,.013,d-.28,hull);
      for(let i=1;i<nz;i++)box(x,y+.02,z0+d*i/nz,w-.36,.013,.029,hull);
      for(let i=0;i<nx;i++){
        const px=x0+w*(i+.5)/nx;
        plate(px,y-.42,z1-.032,Math.min(1.07,w/nx-.2),.14,.30,.05,dark);
        box(px,y-.41,z1+.048,.36,.046,.013,accent);
        for(const pz of [z0+.22,z1-.22])cyl(px,y+.036,pz,.052,.052,.018,hull,6);
      }
      for(const px of [x0+.52,x1-.52])for(const pz of [z0+.5,z1-.5]){
        cyl(px,y-.96,pz,.28,.20,.47,dark,8);cyl(px,y-1.20,pz,.26,.28,.09,trim,8);
      }
    }
    function span(x0,x1,z,d,h,m,dy){
      const y0=ground(x0),y1=ground(x1);
      const slat=box((x0+x1)/2,(y0+y1)/2+dy-h/2,z,Math.hypot(x1-x0,y1-y0),h,d,m);
      slat.rotation.z=Math.atan2(y1-y0,x1-x0);
    }
    function bridge(rect){
      const [x0,x1,z0,z1]=rect,z=(z0+z1)/2,w=z1-z0;
      const cut=[x0,...(sky?[2.65,6.15].filter(x=>x>x0&&x<x1):[]),x1];
      for(let k=1;k<cut.length;k++){
        const a=cut[k-1],b=cut[k];span(a,b,z,w,.21,hull,-.025);
        for(const edgeZ of [z0+.06,z1-.06]){span(a,b,edgeZ,.12,.36,dark,-.05);span(a,b,edgeZ,.06,.026,trim,.028);}
      }
      for(let x=x0+.10;x<x1-.05;x+=.25)box(x,ground(x)+.012,z,.13,.038,w-.22,deck);
      if(x1-x0>3){
        for(const zz of [z0+.10,z1-.10])for(let x=x0+.20;x<x1-.5;x+=2.50){
          const end=Math.min(x+1.23,x1-.15);
          rod([x,ground(x)-.46,zz],[end,ground(end)-.14,zz],.053,trim);
          box(x,ground(x)-.29,zz,.1,.47,.10,edge);
        }
      }
    }
    function pedestal(id){
      const p=level.points[id],y=ground(p.x),g=group(p.x,y,p.z,live),big=id==="goal";
      const color=["a","c"].includes(id)?honey:big?lilac:aqua;
      cyl(p.x,y+.038,p.z,big?.84:.78,big?.91:.85,.10,dark,8);
      cyl(0,.111,0,.63,.67,.11,trim,8,g);cyl(0,.183,0,.55,.56,.044,hull,8,g);
      const lamp=ring(0,.214,0,.51,.042,color,"y",g);
      for(const side of [-1,1])box(side*.25,.218,0,.057,.018,.57,edge,g);
      lamps.push({id,g,y,lamp,color});
      if(!big)label(id.toUpperCase(),p.x,y+.049,p.z+.87,.47,.35,{face:"floor",color:"#e2ded2"});
    }
    function gate(spec){
      const {x,z,half}=spec,base=ground(x);
      for(const side of [-1,1]){
        const zz=z+side*(half+.075);
        plate(x,base+.06,zz,.64,.56,.15,.10,dark);box(x,base+.86,zz,.44,1.58,.34,trim);
        box(x+.23,base+1.03,zz,.042,.82,.15,edge);box(x,base+1.71,zz,.43,.12,.38,accent);
      }
      const slider=group(x,base,z,live);
      box(0,.70,0,.17,1.39,half*1.92,hull,slider);box(.10,.91,0,.08,.22,half*1.91,trim,slider);
      for(let zz=-half+.23;zz<half;zz+=.34)box(.115,.65,zz,.037,.37,.115,brass,slider);
      // The approach is from negative X. Recesses and runners travel with the shutter.
      box(-.101,.74,0,.049,1.02,half*1.76,ink,slider);
      for(let row=0;row<5;row++)box(-.132,.34+.17*row,0,.058,.119,half*1.67,hull,slider);
      for(const side of [-1,1]){
        box(-.14,.70,side*half*.81,.106,1.32,.117,trim,slider);
        for(const y of [.22,1.18])box(-.19,y,side*half*.81,.049,.099,.13,edge,slider);
      }
      box(-.14,1.15,0,.063,.063,half*1.43,accent,slider);
      gates.push({base,slider});
    }
    for(const rect of level.platforms)slab(rect);
    for(const rect of level.bridges)bridge(rect);
    for(const id of level.pads)pedestal(id);
    for(const g of level.gates)gate(g);
    function rack(x,y,z,w,m){
      plate(x,y+.10,z,w+.20,1.04,.19,.12,dark);box(x,y+.75,z,w,1.18,.79,m);
      for(const xx of [x-w*.35,x+w*.35]){
        box(xx,y+.89,z+.41,w*.37,.61,.07,dark);
        for(let k=0;k<4;k++)box(xx,y+.68+k*.131,z+.465,w*.27,.045,.035,edge);
        box(xx,y+1.20,z+.46,.18,.06,.025,accent);
      }
      plate(x,y+1.36,z,w+.09,.90,.12,.10,silver);
    }
    function dish(x,z,size,angle){
      const y=ground(x);
      cyl(x,y+.12,z,size*.60,size*.75,.24,dark,12);
      for(const dx of [-1,1])for(const dz of [-1,1])rod([x+dx*size*.45,y+.19,z+dz*size*.26],[x,y+size*1.25,z],.094,trim);
      const head=group(x,y+size*1.25,z,live);head.rotation.y=angle;
      const bowl=group(0,0,0,head);bowl.rotation.x=.67;
      const shell=obj(new T.LatheGeometry([new T.Vector2(.04,0),new T.Vector2(size*.37,size*.064),new T.Vector2(size*.69,size*.23),new T.Vector2(size*.85,size*.41)],24),silver,0,0,0,bowl);
      shell.material=mat(0xc6cbb7);shell.material.side=T.DoubleSide;
      ring(0,size*.41,0,size*.85,.045,brass,"y",bowl);
      for(let j=0;j<8;j++){
        const a=j*Math.PI/4,px=Math.cos(a)*size*.83,pz=Math.sin(a)*size*.83;
        rod([0,.017,0],[px,size*.407,pz],.026,edge,bowl);
        if(j%2===0)rod([px,size*.407,pz],[0,size*.96,0],.029,trim,bowl);
      }
      ball(0,size*.97,0,.085,.12,.085,honey,bowl);rotors.push({head,angle});
    }
    function relay(){
      dish(8.45,-2.01,1.56,-.74);dish(-8.93,-4.28,1.24,.26);
      rack(3.23,0,-3.83,1.63,seagreen);
      const x=-9.50,z=-4.77,h=3.76;
      for(const a of [-1,1])for(const b of [-1,1])rod([x+a*.29,.08,z+b*.22],[x+a*.07,h,z+b*.07],.046,edge);
      for(let y=.44;y<3.25;y+=.51){rod([x-.23,y,z+.19],[x+.23,y+.46,z+.19],.041,copper);rod([x+.22,y,z-.17],[x-.22,y+.46,z-.17],.041,copper);}
      cyl(x,3.93,z,.042,.049,.48,edge,7);ball(x,4.21,z,.072,.084,.072,red);
      for(const [xx,zz] of [[-9.6,1],[-9.6,2.3]]){box(xx,.17,zz,.43,.31,1.07,seagreen);for(let j=0;j<5;j++)box(xx,.35,zz-.39+j*.18,.40,.032,.070,edge);}
      rail(-10.05,-4.89,-10.05,-1.79,.03,trim);
      rail(6.63,3.67,9.96,3.67,.03,trim);
      label("ADMIRALTY",-6.80,.048,4.64,2.58,.38,{face:"floor",color:"#e1d8b7"});
      const g=level.points.goal;cyl(g.x,.28,g.z, .58,.78,.56,hull,8);cyl(g.x,.58,g.z,.54,.59,.12,brass,8);
      gem=obj(new T.OctahedronGeometry(.37),aqua,g.x,1.03,g.z,live);gem.scale.set(.78,1.16,.78);
    }
    function airlock(){
      for(const x of [-1.40,-.10,1.22,2.72]){
        let prev;
        for(let k=0;k<=10;k++){
          const a=-.08+k*.202,p=[x,.18+2.36*Math.sin(a),-1.53*Math.cos(a)];
          if(prev)rod(prev,p,.105,hull);prev=p;
        }
        box(x,.16,1.48,.18,.26,.35,trim);
      }
      for(const [yy,zz] of [[.43,-1.52],[1.45,-1.20],[2.40,-.40]])rod([-1.5,yy,zz],[2.82,yy,zz],.069,edge);
      box(.65,.63,-1.56,4.13,1.02,.14,skyBlue);
      for(let i=0;i<9;i++)box(-1.23+i*.462,.74,-1.465,.29,.40,.044,ink);
      const x=.60,z=-.83,g=group(x,1.09,z);
      box(x,.54,z,.64,.88,.34,trim);
      const face=cyl(0,0,0,.417,.417,.14,ink,24,g);face.rotation.x=Math.PI/2;
      ring(0,0,.076,.386,.037,silver,"z",g);
      for(let k=0;k<=12;k++){const a=(.13+.74*k/12)*Math.PI;ball(Math.cos(a)*.310,Math.sin(a)*.31,.095,.028,.028,.016,k>=3&&k<=5?aqua:edge,g);}
      dial=group(x,1.09,z+.112,live);box(.162,0,0,.33,.042,.036,red,dial);ball(0,0,.018,.046,.046,.044,brass,dial);
      const sx=8.05,sz=-2.49;plate(sx,.11,sz,4.18,1.57,.20,.13,hull);
      ball(sx,.98,sz,1.85,.69,.73,trim);ball(sx-.45,1.27,sz,.72,.55,.61,skyBlue);
      for(const a of [-.94,.84]){const r=ring(sx+a,.96,sz,.62,.078,silver,"x");r.scale.set(1,1.01,1);}
      for(const a of [-.75,-.23,.34])ball(sx+a,1.18,sz+.64,.156,.151,.059,ink);
      for(const zz of [sz-.45,sz+.45])rod([sx-1.32,.31,zz],[sx+1.39,.31,zz],.095,brass);
      for(const zt of [-4.54,-3.76]){
        const tx=-9.03;cyl(tx,.75,zt,.32,.32,1.27,skyBlue,14);ball(tx,1.39,zt,.32,.19,.32,skyBlue);
        for(const y of [.29,1.15])cyl(tx,y,zt,.337,.337,.073,edge,14);
      }
      rail(5.59,4.14,9.96,4.14,.04,trim);label("CENTRAL",-7.43,.05,4.55,2.21,.35,{face:"floor",color:"#ded9c2"});
      const gpt=level.points.goal;band(gpt.x,.074,gpt.z+.68,1.44,.088,.30,5);
    }
    function observatory(){
      const xy=9.32,zy=-2.09,y=ground(xy);
      cyl(xy,y+.28,zy,.83,.96,.56,hull,16);cyl(xy,y+.64,zy,.81,.80,.19,silver,16);
      obj(new T.SphereGeometry(.79,18,8,0,Math.PI*2,0,Math.PI/2),skyBlue,xy,y+.73,zy);
      ring(xy,y+.75,zy,.79,.056,brass);
      rack(-9.19,0,-4.36,1.43,skyBlue);
      const x=8.01,z=-.52,gy=ground(x);
      cyl(x,gy+.30,z,.40,.62,.59,hull,12);cyl(x,gy+.77,z,.16,.27,.39,brass,12);
      scope=group(x,gy+1.45,z,live);
      const r1=ring(0,0,0,.72,.056,brass,"z",scope);r1.rotation.y=.61;
      const r2=ring(0,0,0,.63,.044,lilac,"x",scope);r2.rotation.z=.6;
      const r3=ring(0,0,0,.55,.035,silver,"y",scope);r3.rotation.x=1.03;
      ball(0,0,0,.225,.225,.225,brass,scope);
      const stars=mat(0xb3a7d9,true);
      for(let i=0;i<36;i++){
        const xx=-3.25+(i*37%92)/10,zz=-4.87+(i*17%94)/10;
        if(Math.abs(zz)<1.15||Math.abs(Math.abs(zz)-3.2)<1.15||xx>5.5)continue;
        const ss=i%3===0?.047:.025;ball(xx,-.95-(i%4)*.1,zz,ss,ss,ss,stars);
      }
      for(const station of ["c","d"]){
        const p=level.points[station];
        for(const sign of [-1,1]){cyl(p.x+.93,.41,p.z+sign*.74,.083,.13,.85,trim,8);ball(p.x+.93,.89,p.z+sign*.74,.10,.10,.10,lilac);}
      }
      rail(6.42,2.76,9.95,2.76,gy,trim);rail(-10.06,-2.73,-10.06,.22,0,trim);
      label("KWAI TSING",-8.30,.057,4.52,2.19,.38,{face:"floor",color:"#e2daea"});
      for(const x0 of [3.28,5.13]){const yy=ground(x0);box(x0,yy-.70,0,.22,1.40,1.22,hull);rod([x0-.53,-.98,0],[x0,yy-.34,0],.10,trim);}
    }
    if(sky)observatory();else if(dock)airlock();else relay();
    function animate(game,clock){
      const t=game.status==="ready"?clock:game.time;
      for(const p of lamps){const on=game.active(p.id);p.g.position.y=p.y-(on?.064:0);p.lamp.material=on?aqua:p.color;}
      gates.forEach((g,i)=>{g.slider.position.y=g.base-game.gateOpen[i]*1.64;});
      if(gem){gem.rotation.y=t*.70;gem.position.y=1.03+.075*Math.sin(t*2.4);gem.visible=game.status!=="won";}
      for(const r of rotors)r.head.rotation.y=r.angle+Math.sin(t*.37)*.17;
      if(dial)dial.rotation.z=Math.PI*(.87-.74*game.charge);
      if(scope)scope.rotation.y=t*(Math.PI*2/15);
      return 0;
    }
    return {fixed,live,animate};
  }
  globalThis.buildExpertScene=buildExpertScene;
})();
