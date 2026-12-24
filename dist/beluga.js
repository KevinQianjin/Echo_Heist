/* 白鯨 03 · One toy for the fitting room, the shooter and the echoes.
   Local +Z points out of the bubble hoop. All offsets are in metres. */
(()=>{
  "use strict";
  const T=THREE,PI=Math.PI;
  // A sequence of rings forms a continuous surface. Interpolate the profile
  // with monotone tangents to keep the shell from folding at the narrow tail.
  function skin(rows,arc,point){
    const xyz=[],tri=[],last=rows.length-1,n=last*3;
    function slope(i,k){
      if(!i||i===last)return 0;
      const a=rows[i][k]-rows[i-1][k],b=rows[i+1][k]-rows[i][k];
      return a*b<=0?0:2*a*b/(a+b);
    }
    for(let j=0;j<=n;j++){
      const i=Math.min(last-1,Math.floor(j/3)),t=j/3-i,s=1-t;
      const profile=rows[i].map((a,k)=>a*s*s*(1+2*t)+rows[i+1][k]*t*t*(3-2*t)
        +s*t*(s*slope(i,k)-t*slope(i+1,k)));
      for(let u=0;u<=arc;u++){
        xyz.push(...point(profile,u/arc));
        if(j===n||u===arc)continue;
        const a=j*(arc+1)+u,b=a+arc+1;
        tri.push(a,b,a+1,a+1,b,b+1);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
    g.setIndex(tri);g.computeVertexNormals();
    return g;
  }
  function build(kit,toy,echo){
    const {obj,mat,group,ball}=kit;
    toy.name="beluga-03";
    function lacquer(color,roughness=.32,metalness=.055){
      return new T.MeshStandardMaterial({color,roughness,metalness});
    }
    const ivory=lacquer(0xffefe4,.25),sea=lacquer(0x046486),navy=lacquer(0x263866,.51),
      gold=lacquer(0xffc887,.26,.32),orange=lacquer(0xff7921,.27),ink=lacquer(0x0b1331,.19),
      foam=lacquer(0x4de9e2,.26),glass=lacquer(0x03aabd,.16,.14),shine=mat(0xfffcf7,true),
      aqua=mat(0x39fffd,true),warm=mat(0xffab45,true),violet=mat(0xd4bcff,true);
    glass.emissive.setHex(0x035461);
    const sphere=new T.SphereGeometry(1,24,16);
    function oval(x,y,z,rx,ry,rz,m,p=toy){
      const o=obj(sphere,m,x,y,z,p);o.scale.set(rx,ry,rz);return o;
    }
    // Shared sheer line, from the tail stock to the rounded snout.
    // z, half-width, crown, seam, keel
    const hull=[
      [-.226,.001,.105,.104,.103],[-.200,.042,.101,.073,.036],
      [-.153,.073,.105,.051,-.019],[-.084,.111,.119,.040,-.063],
      [.018,.139,.145,.029,-.086],[.128,.154,.183,.014,-.096],
      [.227,.174,.232,-.008,-.116],[.336,.194,.253,-.031,-.137],
      [.404,.197,.249,-.042,-.146],[.493,.181,.222,-.044,-.141],
      [.564,.146,.167,-.027,-.121],[.618,.099,.096,-.013,-.091],
      [.635,.078,.078,-.009,-.075]
    ];
    for(const lower of [false,true]){
      const shell=skin(hull,16,([z,r,top,seam,base],v)=>{
        const a=PI*(v+(lower?.5:-.5));
        return [r*Math.sin(a),seam+(lower?seam-base:top-seam)*Math.cos(a),z];
      });
      obj(shell,lower?sea:ivory,0,0,0,toy).name=lower?"ocean-keel":"porcelain-shell";
    }
    // The flukes spread from a single, flexible root. Both lobes sweep up and out.
    const tail=group(0,.077,-.176,toy);tail.name="whale-tail";
    const fluke=[
      [-.155,.130,.113,.001,.001],[-.152,.128,.109,.010,.008],[-.139,.121,.095,.024,.014],
      [-.110,.101,.074,.043,.027],[-.078,.069,.058,.055,.032],
      [-.046,.038,.042,.044,.029],[-.015,.015,.018,.027,.021],
      [.018,.010,.003,.026,.018]
    ];
    const indicators=[],eyes=[],fins=[];
    for(const s of [-1,1]){
      const leaf=skin(fluke,12,([z,x,y,w,h],v)=>{
        const a=2*PI*v,dx=w*Math.sin(a);
        return [s*x+dx,y-.48*s*dx+h*Math.cos(a),z];
      });
      obj(leaf,foam,0,0,0,tail);
      const eye=group(s*.181,.074,.417,toy);
      eye.rotation.set(-.31,-s*.12,s*.235,"YXZ");
      oval(0,0,0,.016,.046,.036,ink,eye);
      ball(.015*s,.017,.008,.004,.010,.011,shine,eye);eyes.push(eye);
      const fin=group(s*.18,.028,.342,toy);fin.rotation.y=-s*.22;
      const wing=skin([[-.208,.001,.001],[-.204,.017,.009],[-.188,.035,.02],[-.141,.054,.032],
        [-.085,.061,.039],[-.025,.047,.030],[.008,.018,.012],[.013,.002,.002]],12,([z,h,w],v)=>
        [w*Math.sin(2*PI*v),h*Math.cos(2*PI*v),z]);
      obj(wing,ivory,0,0,0,fin);fins.push(fin);
      const rail=group(s*.126,-.037,.035,toy);
      rail.rotation.set(0,-s*.135,-s*.44,"YXZ");
      oval(0,0,0,.016,.028,.077,navy,rail);
      for(let i=0;i<3;i++){
        const led=ball(s*.015,0,(i-1)*.033,.006,.010,.010,aqua,rail);
        led.userData.index=i;indicators.push(led);
      }
    }
    // Deep oval porthole and a raised lens: baked glints remain readable in
    // the CPU renderer and the actual room lights move across it in WebGL.
    const pod=group(0,.145,.026,toy);pod.rotation.x=-.315;
    oval(0,-.013,0,.121,.046,.173,navy,pod);
    oval(0,0,0,.112,.043,.163,gold,pod);
    const dome=oval(0,.008,0,.100,.081,.148,glass,pod);
    dome.name="tide-window";
    oval(-.062,.066,.008,.012,.004,.055,mat(0xb5f6ff,true),pod).rotation.z=.61;
    const pearls=[[-.019,-.074,.006],[.029,.046,.012],[.045,.011,.006]].map(([x,z,r])=>{
      const o=ball(x,0,z,r,r*.62,r,mat(0x9ffffe,true),pod);
      o.userData.z=z;return o;
    });
    // Repeat the charge readout on the rear bezel, in the first-person sightline.
    oval(0,.022,-.149,.061,.013,.020,navy,pod);
    for(let i=0;i<3;i++){
      const x=(i-1)*.035,z=-.156+Math.abs(x)*.22;
      const led=ball(x,.032,z-.006,.009,.008,.009,aqua,pod);
      led.userData.index=i;indicators.push(led);
    }
    const lip=group(0,.002,.62,toy);
    obj(new T.TorusGeometry(.093,.03,12,36),orange,0,0,0,lip);
    obj(new T.TorusGeometry(.068,.008,8,32),sea,0,0,.003,lip);
    const film=oval(0,0,.001,.065,.065,.02,glass,lip);
    oval(-.025,.029,.017,.008,.013,.003,shine,lip).rotation.z=-.52;
    const muzzle=group(0,0,.074,lip);muzzle.name="bubble-nozzle";
    const handle=skin([[.063,.103,.147,.058],[.106,.069,.094,.042],
      [.157,.063,.079,.018],[.243,.067,.081,-.011],[.276,.063,.075,-.012],[.29,.050,.066,-.012],[.296,.033,.045,-.012],
      [.298,.001,.001,-.012]],16,([z,w,d,c],v)=>[w*Math.sin(v*2*PI),c+d*Math.cos(v*2*PI),z]);
    obj(handle,navy,0,0,0,toy).rotation.x=PI/2;
    const guard=new T.CatmullRomCurve3([[.211,-.095],[.196,-.182],[.168,-.195],[.067,-.197]]
      .map(([z,y])=>new T.Vector3(0,y,z)));
    obj(new T.TubeGeometry(guard,10,.011,8,false),navy,0,0,0,toy);
    const tab=skin([[-.043,.013,.022,0],[-.03,.029,.029,0],[.006,.030,.023,-.009],
      [.032,.028,.038,.002],[.042,.020,.038,.004],[.045,.001,.001,0]],12,
      ([z,x,w,c],v)=>[x*Math.sin(v*2*PI),c+w*Math.cos(v*2*PI),z]);
    const trigger=obj(tab,orange,0,-.137,.13,toy);trigger.rotation.x=PI/2;
    toy.traverse(o=>{if(o.isMesh)o.userData.softSurface=o.userData.polished=true;});
    return {muzzle,film,anchors:[new T.Vector3(-.013,-.18,.009),new T.Vector3(.128,-.153,.317)],
      animate(m,t,dip){
        const charge=EchoSim.clamp(m.recharge?1-m.recharge/(m.rechargeTime||1.5):1-(m.heat||0),0,1);
        const kick=m.motion?m.kick:0,time=m.motion?t:0;
        for(const light of indicators)light.material=light.userData.index<Math.round(charge*3)
          ?echo?violet:m.recharge?warm:aqua:ink;
        tail.rotation.x=kick*.46+dip*.18+.045*Math.sin(time*3.2);
        for(const fin of fins)fin.rotation.x=-.47+.25*kick-.12*dip;
        for(const eye of eyes)eye.scale.y=1-.64*kick;
        dome.scale.y=.066+.015*charge+.01*kick;
        if(!echo)glass.emissiveIntensity=.34+.62*charge+.7*kick;
        for(const [i,bubble] of pearls.entries()){
          const {x}=bubble.position,z=bubble.userData.z+.022*Math.sin(time*2.6+i*3);
          bubble.position.set(x,.009+dome.scale.y*Math.sqrt(1-(x/.10)**2-(z/.148)**2),z);
          bubble.visible=i<Math.round(charge*3);
        }
        trigger.position.z=.13-.019*kick;
        lip.position.z=.62-.014*kick;
        film.scale.z=.02+.048*kick;
      }};
  }
  globalThis.buildBeluga=build;
})();
