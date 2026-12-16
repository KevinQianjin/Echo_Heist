/* One desktop mouse shared by the campaign and the optional harbour practice. */
(()=>{
  "use strict";
  class GameMouse {
    constructor(doc,changed){
      this.doc=doc;this.changed=changed;
      this.owner=this.locked=this.anchor=null;
      this.alt=this.retry=this.granted=this.fallback=false;
      this.sequence=0;
      doc.addEventListener("pointerlockchange",()=>this.lockChange());
      doc.addEventListener("pointerlockerror",()=>this.denied(this.sequence));
      doc.addEventListener("mousemove",e=>{
        if(!this.active||!this.inside(e)){this.anchor=null;return;}
        const last=this.anchor;
        this.anchor={x:e.clientX,y:e.clientY};
        // Ignore the stale OS delta when the cursor re-enters an unlocked scene.
        if(this.fallback&&!last)return;
        const dx=this.fallback?e.clientX-last.x:e.movementX??(last?e.clientX-last.x:0);
        const dy=this.fallback?e.clientY-last.y:e.movementY??(last?e.clientY-last.y:0);
        if(dx||dy)this.owner.move(dx,dy);
      });
      doc.addEventListener("mousedown",e=>{
        if(!this.owner||this.alt||!this.inside(e)||e.sourceCapabilities?.firesTouchEvents)return;
        e.preventDefault();
        if(this.retry){
          // Consume the re-lock click. A second denial falls back to in-window movement.
          this.granted=false;this.request();this.changed();return;
        }
        this.owner.down(e);
      });
      doc.addEventListener("mouseup",e=>{if(this.active)this.owner.up(e);});
    }
    get active(){return !!this.owner&&!this.alt&&!this.retry;}
    inside(e){return !!this.locked||this.owner.node===e.target||this.owner.node.contains(e.target);}
    use(owner){
      if(this.owner===owner)return;
      this.release();
      this.owner=owner;this.retry=this.fallback=false;
      if(owner&&!this.alt)this.request();
      this.changed();
    }
    hold(value){
      if(this.alt===value)return;
      this.alt=value;
      if(value)this.release();
      else if(this.owner)this.request();
      this.changed();
    }
    request(){
      const node=this.owner.node,seq=++this.sequence;
      this.anchor=null;this.retry=false;
      this.fallback=false;
      if(!node.requestPointerLock){this.denied(seq);return;}
      try{
        // Some browsers return void and report failure only through pointerlockerror.
        node.requestPointerLock()?.catch(()=>this.denied(seq));
      }catch{this.denied(seq);}
    }
    denied(seq){
      if(seq!==this.sequence||this.locked||!this.owner||this.alt)return;
      // A browser which never permits locking can still steer within the viewport.
      // After a successful lock, a new user gesture may be needed to resume it.
      this.retry=this.granted;this.fallback=!this.retry;this.anchor=null;
      this.changed();
    }
    release(){
      ++this.sequence;
      this.anchor=this.locked=null;
      this.owner?.clear();
      if(this.owner&&this.doc.pointerLockElement===this.owner.node)this.doc.exitPointerLock();
    }
    lockChange(){
      const node=this.doc.pointerLockElement,was=this.locked;
      this.locked=this.anchor=null;
      if(node){
        if(this.alt||node!==this.owner?.node){this.doc.exitPointerLock();return;}
        this.locked=node;this.granted=true;this.retry=this.fallback=false;
      }else if(was&&this.owner?.node===was&&!this.alt){
        this.owner.clear();
        this.owner.escape();
      }
      this.changed();
    }
  }
  globalThis.EchoMouse=GameMouse;
})();
