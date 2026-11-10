// The editor owns the drawing and the lifetime of its enumeration worker.
function createGraphEditor(root, showResult) {
  const svg = root.querySelector(".drawing-board");
  const status = root.querySelector(".drawing-status");
  const run = root.querySelector('[data-action="generate"]');
  const cancel = root.querySelector('[data-action="cancel"]');
  const erase = root.querySelector('[data-action="erase"]');
  const count = root.querySelector(".drawing-count");
  const vertices=[], edges=[];
  let first=null, erasing=false, pointer=null, worker=null, result=null, visible=false;
  const ns="http://www.w3.org/2000/svg";
  const message = text => {status.textContent=text;};
  function stop() {
    if (worker) worker.terminate();
    worker=null; cancel.hidden=true; run.disabled=!vertices.length;
  }
  function invalidate() {
    stop(); result=null;
    if (visible) showResult(null);
    message("");
  }
  function element(tag, attrs, text) {
    const el=document.createElementNS(ns,tag);
    for (const [name,value] of Object.entries(attrs)) el.setAttribute(name,value);
    if (text!==undefined) el.textContent=text;
    return el;
  }
  function draw() {
    const width=svg.clientWidth, height=svg.clientHeight;
    const drawingHeight=width && height ? 560*height/width : 232;
    const sy=y=>y*drawingHeight/232;
    svg.setAttribute("viewBox","0 0 560 "+drawingHeight);
    svg.replaceChildren();
    if (!vertices.length) svg.append(element("text",{x:280,y:sy(114),"text-anchor":"middle",class:"board-hint"},"Click to place your first vertex"));
    const points = vertices.map(({x,y}) => ({x,y:sy(y)}));
    const controls = parallelEdgeControls(points,edges,{width:560,height:drawingHeight});
    edges.forEach(([a,b],k)=>{
      const u=points[a], v=points[b], c=controls[k];
      const d=`M${u.x},${u.y} `+(c ? `Q${c.x},${c.y} ` : "L")+`${v.x},${v.y}`;
      const line=element("g",{"data-edge":k,role:"button",tabindex:erasing?0:-1,"aria-label":`Edge ${k+1}, vertices ${a+1} and ${b+1}`,fill:"none"});
      line.append(element("path",{d,class:"sketch-hit"}),element("path",{d,class:"sketch-edge"}));svg.append(line);
    });
    vertices.forEach(({x,y},i)=>{
      const g=element("g",{"data-vertex":i,tabindex:0,role:"button","aria-label":`Vertex ${i+1}`,
        "aria-pressed":first===i,transform:`translate(${x} ${sy(y)})`,class:"sketch-vertex"+(first===i?" selected":"")});
      g.append(element("circle",{r:15,class:"sketch-target"}),element("circle",{r:5.5,class:"sketch-dot"}),
        element("text",{y:-13,"text-anchor":"middle"},i+1));svg.append(g);
    });
    count.textContent=`${vertices.length} ${vertices.length===1?"vertex":"vertices"} · ${edges.length} ${edges.length===1?"edge":"edges"}`;
    run.disabled=!!worker||!vertices.length;
  }
  function addVertex(x,y) {
    invalidate();vertices.push({x,y});first=null;draw();
  }
  function activateVertex(v) {
    if (erasing) {deleteVertex(v);return;}
    if (first===null) {first=v;draw();message(`Select another vertex to connect to ${v+1}.`);return;}
    const a=first;first=null;
    if (a===v) {draw();message("");return;}
    invalidate();edges.push([a,v]);draw();
  }
  function deleteVertex(v) {
    invalidate();first=null;vertices.splice(v,1);
    for(let i=edges.length-1;i>=0;i--){
      if(edges[i].includes(v))edges.splice(i,1);
      else edges[i]=edges[i].map(w=>w>v?w-1:w);
    }
    draw();
  }
  function deleteEdge(e) {invalidate();first=null;edges.splice(e,1);draw();}
  function point(evt) {
    const p=svg.createSVGPoint();p.x=evt.clientX;p.y=evt.clientY;
    const v=p.matrixTransform(svg.getScreenCTM().inverse());
    const h=svg.viewBox.baseVal.height;
    return {x:Math.max(18,Math.min(542,v.x)), y:232*Math.max(23,Math.min(h-14,v.y))/h};
  }
  function target(evt) {
    const g=evt.target.closest("[data-vertex],[data-edge]");
    return g?.hasAttribute("data-vertex") ? {v:Number(g.dataset.vertex)} :
      g?.hasAttribute("data-edge") ? {e:Number(g.dataset.edge)} : {};
  }
  svg.addEventListener("pointerdown",evt=>{
    if(evt.button!==0||pointer)return;
    const {x,y}=point(evt);
    pointer={id:evt.pointerId,x,y,drag:false,...target(evt)};
    svg.setPointerCapture(evt.pointerId);
  });
  svg.addEventListener("pointermove",evt=>{
    if(!pointer||evt.pointerId!==pointer.id||pointer.v===undefined||erasing)return;
    const p=point(evt);
    if(!pointer.drag && Math.hypot(p.x-pointer.x,p.y-pointer.y)<4)return;
    if(!pointer.drag){invalidate();first=null;pointer.drag=true;}
    vertices[pointer.v]=p;draw();
  });
  svg.addEventListener("pointerup",evt=>{
    if(!pointer||evt.pointerId!==pointer.id)return;
    const p=pointer;pointer=null;
    if(p.drag)return;
    if(p.v!==undefined)activateVertex(p.v);
    else if(p.e!==undefined){if(erasing)deleteEdge(p.e);}
    else if(!erasing) addVertex(p.x,p.y);
  });
  svg.addEventListener("lostpointercapture",()=>{pointer=null;});
  svg.addEventListener("keydown",evt=>{
    const {v,e}=target(evt);
    if(evt.key==="Escape"){first=null;draw();message("");return;}
    if(v===undefined&&e===undefined)return;
    if(!["Enter"," ","Backspace","Delete"].includes(evt.key))return;
    evt.preventDefault();
    if(v!==undefined){
      if(["Delete","Backspace"].includes(evt.key))deleteVertex(v);else activateVertex(v);
    } else if(erasing) deleteEdge(e);
    svg.querySelector(`[data-vertex="${Math.min(v??0,vertices.length-1)}"]`)?.focus();
  });
  erase.addEventListener("click",()=>{
    erasing=!erasing;first=null;erase.setAttribute("aria-pressed",erasing);
    svg.classList.toggle("erasing",erasing);draw();message(erasing?"Select a vertex or an edge to remove it.":"");
  });
  root.querySelector('[data-action="clear"]').addEventListener("click",()=>{
    invalidate();vertices.length=0;edges.length=0;first=null;erasing=false;erase.setAttribute("aria-pressed","false");svg.classList.remove("erasing");draw();
  });
  root.querySelector('[data-action="add"]').addEventListener("click",()=>{
    const k=vertices.length;
    // A keyboard-accessible starting position. Each vertex can also be dragged.
    const angle=k*2.4;
    addVertex(278+Math.cos(angle)*155,116+Math.sin(angle)*66);
    svg.querySelector(`[data-vertex="${k}"]`)?.focus();
  });
  cancel.addEventListener("click",()=>{stop();message("Generation cancelled.");});
  run.addEventListener("click",()=>{
    invalidate();first=null;draw();run.disabled=true;cancel.hidden=false;
    message("Enumerating clusters…");
    // A Blob worker works for both a hosted page and a local file:// preview.
    const source=parallelEdgeControls.toString()+"\n"+generateGraphExample.toString()+"\n"+
      `self.onmessage=({data})=>{try{
         const result=generateGraphExample(data,progress=>self.postMessage({progress}));
         self.postMessage({result});
       }catch(error){self.postMessage({error:error.message});}};`;
    let url;
    try{
      url=URL.createObjectURL(new Blob([source],{type:"text/javascript"}));
      const job=new Worker(url);worker=job;
      job.onmessage=({data})=>{
        if(worker!==job)return;
        if(data.progress){message(`${data.progress.found.toLocaleString()} clusters found · ${data.progress.processed.toLocaleString()} explored`);return;}
        stop();
        if(data.error){message(data.error);return;}
        result=data.result;message(`Complete · ${result.clusterCount.toLocaleString()} clusters`);
        if(visible)showResult(result);
      };
      job.onerror=evt=>{if(worker===job){stop();message(evt.message||"Unable to generate this graph.");}};
      const h=svg.viewBox.baseVal.height;
      job.postMessage({vertices:vertices.map(({x,y})=>({x,y:y*h/232})),edges,bounds:{width:560,height:h}});
    }catch(error){stop();message(error.message);}
    finally{if(url)URL.revokeObjectURL(url);}
  });
  draw();
  new ResizeObserver(()=>{if(visible)draw();}).observe(svg);
  return {
    show(){visible=true;root.hidden=false;draw();showResult(result);},
    hide(){visible=false;root.hidden=true; if(worker){stop();message("Generation cancelled.");}}
  };
}
