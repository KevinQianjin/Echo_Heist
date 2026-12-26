/* Depth-buffer fallback for browsers without a usable WebGL context.
   The static structure is rasterized once per camera change. */
(() => {
  "use strict";
  const T=THREE, textures=new WeakMap(),light=new T.Vector3(-.43,.80,.48).normalize();
  const {min,max,floor,ceil,abs}=Math;
  function texels(map) {
    if(!map?.image?.getContext)return null;
    if(!textures.has(map)||textures.get(map).version!==map.version){
      const {width,height}=map.image;
      let level={w:width,h:height,version:map.version,p:map.image.getContext("2d").getImageData(0,0,width,height).data};
      textures.set(map,level);
      // The fallback has no GPU mipmaps. Only prefilter fine opaque patterns
      // that would alias at walking distance, never labels or cutout sprites.
      if(map.userData?.prefilter){
        let source=map.image;
        while(min(source.width,source.height)>8){
          const w=source.width>>1,h=source.height>>1,c=DepotArt.surface(w,h);
          c.drawImage(source,0,0,w,h);
          level=level.next={w,h,p:c.getImageData(0,0,w,h).data};
          source=c.canvas;
        }
      }
    }
    return textures.get(map);
  }
  function makeShadowMap(root) {
    const tour=root.userData.districtScale, size=tour?1536:840,map=new Float32Array(size*size);map.fill(Infinity);
    const camera=tour?new T.OrthographicCamera(-360,360,365,-365,.1,1650):new T.OrthographicCamera(-15.5,15.5,13.6,-13.6,.1,70);
    camera.position.fromArray(root.userData.lighting?.from??[-11,22,14]);if(tour)camera.position.setLength(820);camera.lookAt(0,0,0);camera.updateMatrixWorld();
    const pv=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),mx=new T.Matrix4();
    root.updateMatrixWorld(true);
    root.traverseVisible(o=>{
      if(!o.isMesh||!o.castShadow||o.material.isMeshBasicMaterial||o.material.alphaTest>0)return;
      const g=o.geometry,attr=g.attributes.position,v=attr.array,ix=g.index?.array;
      const m=mx.multiplyMatrices(pv,o.matrixWorld).elements,verts=new Float32Array(attr.count*3);
      for(let i=0;i<v.length;i+=3){
        const x=v[i],y=v[i+1],z=v[i+2];
        verts[i]=((m[0]*x+m[4]*y+m[8]*z+m[12])*.5+.5)*(size-1);
        verts[i+1]=(.5-(m[1]*x+m[5]*y+m[9]*z+m[13])*.5)*(size-1);
        verts[i+2]=m[2]*x+m[6]*y+m[10]*z+m[14];
      }
      const count=ix?ix.length:attr.count;
      for(let t=0;t<count;t+=3){
        const a=(ix?ix[t]:t)*3,b=(ix?ix[t+1]:t+1)*3,c=(ix?ix[t+2]:t+2)*3;
        const x0=verts[a],y0=verts[a+1],x1=verts[b],y1=verts[b+1],x2=verts[c],y2=verts[c+1];
        const ax=x1-x0,ay=y1-y0,bx=x2-x0,by=y2-y0,area=ax*by-ay*bx;if(abs(area)<.001)continue;
        const loX=max(0,floor(min(x0,x1,x2))),hiX=min(size-1,ceil(max(x0,x1,x2)));
        const loY=max(0,floor(min(y0,y1,y2))),hiY=min(size-1,ceil(max(y0,y1,y2)));
        const z0=verts[a+2],dz1=verts[b+2]-z0,dz2=verts[c+2]-z0;
        for(let y=loY;y<=hiY;y++)for(let x=loX;x<=hiX;x++){
          const rx=x+.5-x0,ry=y+.5-y0,u=(rx*by-ry*bx)/area,j=(ax*ry-ay*rx)/area;
          if(u<0||j<0||u+j>1)continue;
          const z=z0+dz1*u+dz2*j,k=y*size+x;if(z<map[k])map[k]=z;
        }
      }
    });
    return {map,size,pv};
  }
  // Clip a triangle crossing the eye plane before the perspective divide.
  // The extra vertices carry their original texture and light-space coordinates.
  function clipTriangle(indices,verts,uv,shade,weights,first,near){
    const poly=[];
    let next=first;
    for(let i=0;i<3;i++){
      const a=indices[i],b=indices[(i+1)%3];
      if(weights[a]>=near)poly.push(a);
      if((weights[a]>=near)===(weights[b]>=near))continue;
      const t=(near-weights[a])/(weights[b]-weights[a]);
      const id=next++;
      weights[id]=near;
      for(let j=0;j<3;j++){
        const va=verts[3*a+j],vb=verts[3*b+j];
        verts[3*id+j]=va+(vb-va)*t;
        if(shade)shade[3*id+j]=shade[3*a+j]*(1-t)+shade[3*b+j]*t;
      }
      if(uv)for(let j=0;j<2;j++)uv[2*id+j]=uv[2*a+j]*(1-t)+uv[2*b+j]*t;
      poly.push(id);
    }
    return poly;
  }
  class SoftwareView {
    constructor(canvas,fixed,live){
      this.canvas=canvas;this.ctx=canvas.getContext("2d",{alpha:true});this.fixed=fixed;this.live=live;
      // Keep the static buildings in the depth cache. Moving vehicles and
      // machinery remain live and depth-test against the cached street.
      this.street=live.getObjectByName("district-set");
      this.frustum=new T.Frustum();this.pv=new T.Matrix4();this.mvp=new T.Matrix4();this.nm=new T.Matrix3();this.normal=new T.Vector3();
      this.shadow=makeShadowMap(fixed);this.lightMatrix=new T.Matrix4();
      this.sun=fixed.userData.lighting?new T.Vector3().fromArray(fixed.userData.lighting.from).normalize():light;
      this.eye=new T.Vector3();this.half=new T.Vector3();
      this.vectors=Array.from({length:3},()=>new T.Vector3());
    }
    resize(w,h,follow=false){
      this.sourceWidth=w;this.sourceHeight=h;this.follow=follow;this.pendingResize=false;
      this.samples=0;this.elapsed=0;
      const cap=this.street?(this.crisp?1536:this.stepDown?800:1080):(this.stepDown?528:768);
      const ratio=follow?min(devicePixelRatio||1,1.25,cap/w,cap*.665/h):min(devicePixelRatio||1,1.25,1370/w,870/h);
      this.w=this.canvas.width=max(1,Math.round(w*ratio));this.h=this.canvas.height=max(1,Math.round(h*ratio));
      this.img=this.ctx.createImageData(this.w,this.h);this.depth=new Float32Array(this.w*this.h);
      this.cached=null;this.cachedZ=null;
      this.previousView=new T.Matrix4();
    }
    scan(root){
      const visit=o=>{
        if(!o.isMesh)return;
        if(o.frustumCulled&&!this.frustum.intersectsObject(o))return;
        if(root===this.fixed&&o.userData.faded){this.foreground.push(o);return;}
        const geo=o.geometry,p=geo.attributes.position,uv=geo.attributes.uv,n=geo.attributes.normal;
        if(!p)return;
        const idx=geo.index?.array,m=o.material;
        if(Array.isArray(m))return;
        this.mvp.multiplyMatrices(this.pv,o.matrixWorld);this.nm.getNormalMatrix(o.matrixWorld);
        const d=this.mvp.elements,w=this.w,h=this.h;
        const light=this.sun,tint=!m.isMeshBasicMaterial&&this.fixed.userData.lighting?.tint;
        const v=p.array,lightColor=m.color.getHex();
        const cr=((lightColor>>16)&255)*(tint?tint[0]:1),cg=((lightColor>>8)&255)*(tint?tint[1]:1),cb=(lightColor&255)*(tint?tint[2]:1);
        const haze=this.fixed.userData.lighting?.haze;
        const color=haze??0x284759,red=color>>16,green=(color>>8)&255,blue=color&255;
        const density=this.fixed.userData.fogDensity??(haze?.000125:.00026);
        const perspective=this.near>0;
        const needed=p.count+2;
        if(!this.weights||this.weights.length<needed){
          this.weights=new Float32Array(needed);
          this.verts=new Float32Array(needed*3);
          this.shade=new Float32Array(needed*3);
          this.smooth=new Float32Array(needed*2);
        }
        // Keep curved characters and the lacquered whale smooth on the CPU path.
        // Interpolate diffuse and a soft key-light reflection, not RGB textures.
        const smooth=n&&!m.isMeshBasicMaterial&&o.userData.softSurface?this.smooth:null;
        const gloss=o.userData.polished?1-(m.roughness??.6):0;
        const verts=this.verts,weights=perspective?this.weights:null;
        const receive=o.receiveShadow&&!m.isMeshBasicMaterial,shade=receive?this.shade:null;
        let visible=false,clip=false;
        const sh=this.shadow,lm=this.lightMatrix.multiplyMatrices(sh.pv,o.matrixWorld).elements,ss=sh.size-1;
        for(let i=0;i<p.count;i++){
          const k=i*3,x=v[k],y=v[k+1],z=v[k+2];
          if(smooth){
            const normal=this.normal.fromBufferAttribute(n,i).applyMatrix3(this.nm).normalize();
            const sun=normal.dot(light),facing=normal.dot(this.eye);
            smooth[2*i]=.68+.35*sun+.052*normal.y+.06*(1-abs(facing));
            if(gloss){
              const h=max(0,normal.dot(this.half)),rim=max(0,1-abs(facing));
              smooth[2*i+1]=gloss*(99*Math.pow(h,32)+88*Math.pow(rim,4)+20*max(0,normal.y));
            }else smooth[2*i+1]=0;
          }
          verts[k]=d[0]*x+d[4]*y+d[8]*z+d[12];
          verts[k+1]=d[1]*x+d[5]*y+d[9]*z+d[13];
          verts[k+2]=d[2]*x+d[6]*y+d[10]*z+d[14];
          if(perspective){
            weights[i]=d[3]*x+d[7]*y+d[11]*z+d[15];
            if(weights[i]<this.near)clip=true;else visible=true;
          }
          if(receive){shade[k]=((lm[0]*x+lm[4]*y+lm[8]*z+lm[12])*.5+.5)*ss;
            shade[k+1]=(.5-(lm[1]*x+lm[5]*y+lm[9]*z+lm[13])*.5)*ss;
            shade[k+2]=lm[2]*x+lm[6]*y+lm[10]*z+lm[14];}
        }
        if(perspective&&!visible)return;
        const tn=idx?idx.length:p.count,baseTex=texels(m.map),pix=this.img.data,depth=this.depth;
        let coords=uv?.array;
        if(clip&&baseTex&&uv){coords=new Float32Array(uv.array.length+4);coords.set(uv.array);}
        const raster=(ia,ib,ic,n0,n1,n2)=>{
          const a=ia*3,b=ib*3,c=ic*3;
          const wa=weights?1/weights[ia]:1,wb=weights?1/weights[ib]:1,wc=weights?1/weights[ic]:1;
          const x0=(verts[a]*wa+1)*w*.5,y0=(1-verts[a+1]*wa)*h*.5;
          const x1=(verts[b]*wb+1)*w*.5,y1=(1-verts[b+1]*wb)*h*.5;
          const x2=(verts[c]*wc+1)*w*.5,y2=(1-verts[c+1]*wc)*h*.5;
          if(max(x0,x1,x2)<0||max(y0,y1,y2)<0||min(x0,x1,x2)>=w||min(y0,y1,y2)>=h)return;
          const ax=x1-x0,ay=y1-y0,bx=x2-x0,by=y2-y0,area=ax*by-ay*bx;
          if(abs(area)<.015 || (area>0 && m.side!==T.DoubleSide))return;
          // Sort the edges once, then visit only the interval covered by each scanline.
          let xa=x0,ya=y0,xb=x1,yb=y1,xc=x2,yc=y2;
          if(ya>yb){[ya,yb]=[yb,ya];[xa,xb]=[xb,xa];}
          if(yb>yc){[yb,yc]=[yc,yb];[xb,xc]=[xc,xb];}
          if(ya>yb){[ya,yb]=[yb,ya];[xa,xb]=[xb,xa];}
          const ymin=max(0,ceil(ya-.5)),ymax=min(h-1,ceil(yc-.5)-1);
          if(ymax<ymin)return;
          const long=(xc-xa)/(yc-ya),upper=yb>ya?(xb-xa)/(yb-ya):0,lower=yc>yb?(xc-xb)/(yc-yb):0;
          let brightness=1,face=0;
          if(!m.isMeshBasicMaterial && n && (!smooth||receive)){
            this.normal.fromBufferAttribute(n,n0).add(this.vectors[0].fromBufferAttribute(n,n1)).add(this.vectors[1].fromBufferAttribute(n,n2)).applyMatrix3(this.nm).normalize();
            brightness=.62+.47*max(0,this.normal.dot(light))+.085*this.normal.y;face=this.normal.x;
            if(smooth){brightness=1;face=0;}
            if(m.emissiveMap&&m.emissiveIntensity>1)brightness=max(brightness,1.24);
          }
          let R=min(255,cr*brightness*(1-.025*face)),G=min(255,cg*brightness),B=min(255,cb*(brightness+.037*face));
          const bias=m.polygonOffset?(perspective ? .000015 : .00020):0;
          const inv=1/area,z0=verts[a+2]*wa-bias,dz1=verts[b+2]*wb-verts[a+2]*wa,dz2=verts[c+2]*wc-verts[a+2]*wa;
          // Sample around the texel centre. A steeper receiver needs more
          // clearance across the four shadow samples than a horizontal roof.
          const shadowBias=receive ? .001+.00105/max(.17,abs(this.normal.dot(light))) : 0;
          let tex=baseTex;
          if(tex?.next&&coords){
            const u=coords[2*ia],v=coords[2*ia+1];
            const uvArea=abs((coords[2*ib]-u)*(coords[2*ic+1]-v)-(coords[2*ic]-u)*(coords[2*ib+1]-v));
            while(tex.next&&uvArea*tex.w*tex.h>abs(area)*2)tex=tex.next;
          }
          const tr=cr*brightness/255,tg=cg*brightness/255,tb=cb*brightness/255;
          for(let y=ymin;y<=ymax;y++){
            const line=y+.5,ry=line-y0;
            const left=xa+(line-ya)*long,right=line<yb?xa+(line-ya)*upper:xb+(line-yb)*lower;
            const xmin=max(0,ceil(min(left,right)-.5)),xmax=min(w-1,ceil(max(left,right)-.5)-1);
            for(let x=xmin;x<=xmax;x++){
              const rx=x+.5-x0,s=(rx*by-ry*bx)*inv,k=(ax*ry-ay*rx)*inv;
              const z=z0+dz1*s+dz2*k,di=y*w+x;if(z>depth[di]+.000001)continue;
              const divisor=perspective?1/((1-s-k)*wa+s*wb+k*wc):1;
              const u1=s*wb*divisor,u2=k*wc*divisor,u0=1-u1-u2;
              let opacity=m.opacity;
              if(tex && coords){
                let u=coords[2*ia]*u0+coords[2*ib]*u1+coords[2*ic]*u2;
                let vt=coords[2*ia+1]*u0+coords[2*ib+1]*u1+coords[2*ic+1]*u2;
                if(m.map.wrapS===T.RepeatWrapping)u-=floor(u);
                if(m.map.wrapT===T.RepeatWrapping)vt-=floor(vt);
                const ti=(min(tex.h-1,max(0,(1-vt)*tex.h|0))*tex.w+min(tex.w-1,max(0,u*tex.w|0)))*4;
                if(m.transparent)opacity*=tex.p[ti+3]/255;
                else if(tex.p[ti+3]<95)continue;
                R=tex.p[ti]*tr;G=tex.p[ti+1]*tg;B=tex.p[ti+2]*tb;
              }
              let lit=1,spec=0;
              if(smooth){
                lit=u0*smooth[n0*2]+u1*smooth[n1*2]+u2*smooth[n2*2];
                spec=u0*smooth[n0*2+1]+u1*smooth[n1*2+1]+u2*smooth[n2*2+1];
              }
              if(m.depthWrite!==false)depth[di]=z;
              let shadow=0;
              if(receive){
                const sx=shade[a]+u1*(shade[b]-shade[a])+u2*(shade[c]-shade[a])-.5,lx=sx|0;
                const sy=shade[a+1]+u1*(shade[b+1]-shade[a+1])+u2*(shade[c+1]-shade[a+1])-.5,ly=sy|0;
                const lz=shade[a+2]+u1*(shade[b+2]-shade[a+2])+u2*(shade[c+2]-shade[a+2])-shadowBias;
                if(lx>0&&ly>0&&lx<ss&&ly<ss){const si=ly*sh.size+lx,sm=sh.map;
                  const fx=sx-lx,fy=sy-ly;
                  shadow=((lz>sm[si]?1-fx:0)+(lz>sm[si+1]?fx:0))*(1-fy)+
                    ((lz>sm[si+sh.size]?1-fx:0)+(lz>sm[si+sh.size+1]?fx:0))*fy;}
              }
              const fog=perspective?min(.89,divisor*divisor*density):0;
              const rr=(R*lit+spec)*(1-.43*shadow)*(1-fog)+red*fog,gg=(G*lit+spec)*(1-.36*shadow)*(1-fog)+green*fog,bb=(B*lit+spec)*(1-.29*shadow)*(1-fog)+blue*fog;
              const q=di*4;
              if(opacity<1){
                if(m.blending===T.AdditiveBlending&&pix[q+3]){
                  pix[q]+=R*opacity;pix[q+1]+=G*opacity;pix[q+2]+=B*opacity;continue;
                }
                const below=pix[q+3]*(1-opacity)/255,alpha=below+opacity;
                if(!alpha)continue;
                pix[q]=(pix[q]*below+R*opacity)/alpha;pix[q+1]=(pix[q+1]*below+G*opacity)/alpha;
                pix[q+2]=(pix[q+2]*below+B*opacity)/alpha;pix[q+3]=255*alpha;
              }else{pix[q]=rr;pix[q+1]=gg;pix[q+2]=bb;pix[q+3]=255;}
            }
          }
        };
        for(let t=0;t<tn;t+=3){
          const a=idx?idx[t]:t,b=idx?idx[t+1]:t+1,c=idx?idx[t+2]:t+2;
          if(!clip||min(weights[a],weights[b],weights[c])>=this.near){
            raster(a,b,c,a,b,c);continue;
          }
          if(max(weights[a],weights[b],weights[c])<this.near)continue;
          const poly=clipTriangle([a,b,c],verts,baseTex?coords:null,shade,weights,p.count,this.near);
          for(let i=2;i<poly.length;i++)raster(poly[0],poly[i-1],poly[i],a,b,c);
        }
      };
      if(root!==this.fixed||!this.fixed.userData.lighting){
        root.updateMatrixWorld(true);root.traverseVisible(visit);
      }else{
        // One static transform pass. Sort opaque pieces front to back to avoid
        // paying for fragments behind the full courtyard and skyline.
        if(!this.opaque||this.fixed.userData.districtScale){
          this.opaque=[];this.blends=[];
          root.updateMatrixWorld(true);
          root.traverseVisible(o=>{
            if(!o.isMesh)return;
            if(o.material.transparent||!o.material.depthWrite)this.blends.push(o);
            else this.opaque.push(o);
          });
        }
        const m=this.pv.elements;
        for(const o of this.opaque){
          const e=o.matrixWorld.elements;
          o.userData.order=m[3]*e[12]+m[7]*e[13]+m[11]*e[14]+m[15];
        }
        this.opaque.sort((a,b)=>a.userData.order-b.userData.order);
        for(const o of this.opaque)visit(o);
        for(const o of this.blends)visit(o);
      }
    }
    draw(camera){
      if(this.pendingResize)this.resize(this.sourceWidth,this.sourceHeight,this.follow);
      const adaptive=this.follow&&!!this.fixed.userData.lighting&&!this.stepDown;
      const start=adaptive?performance.now():0;
      this.eye.setFromMatrixColumn(camera.matrixWorld,2).normalize();
      this.half.copy(this.eye).add(this.sun).normalize();
      this.pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      this.frustum.setFromProjectionMatrix(this.pv);
      this.near=camera.isPerspectiveCamera?camera.near:0;
      const street=this.street;
      const visible=!!street?.parent.visible;
      const moved=!this.previousView.equals(this.pv);
      if(street&&this.follow){
        this.stillFrames=moved?0:(this.stillFrames||0)+1;
        const refine=this.stillFrames>=7;
        if(!!this.crisp!==refine){
          this.crisp=refine;
          this.resize(this.sourceWidth,this.sourceHeight,true);
        }
      }
      const changed=!this.cached||moved||this.streetVisible!==visible;
      this.streetVisible=visible;
      if(changed){
        this.previousView.copy(this.pv);
        this.foreground=[];this.img.data.fill(0);this.depth.fill(Infinity);this.scan(this.fixed);
        if(visible)this.scan(street);
        this.cached??=new Uint8ClampedArray(this.img.data.length);
        this.cachedZ??=new Float32Array(this.depth.length);
        this.cached.set(this.img.data);this.cachedZ.set(this.depth);
      }else{this.img.data.set(this.cached);this.depth.set(this.cachedZ);}
      if(street)street.visible=false;
      this.scan(this.live);
      if(street)street.visible=true;
      for(const o of this.foreground)this.scan(o);
      this.ctx.putImageData(this.img,0,0);
      if(adaptive&&changed&&!this.crisp){
        this.elapsed+=performance.now()-start;
        if(++this.samples>=14){
          // Cut the moving CPU scene budget only after repeated slow frames.
          // Text, the sky, menus, native WebGL and the simulation keep their resolution.
          if(this.elapsed/this.samples>43)this.stepDown=true;
          this.samples=0;this.elapsed=0;
          if(this.stepDown)this.pendingResize=true;
        }
      }
    }
  }
  globalThis.SoftwareView=SoftwareView;
})();
