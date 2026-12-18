// Same topology for each SVG silhouette: 12 points, interpolated without moving text.
const archive=[5,4,89,4,95,12,95,65,89,76,10,76,5,69,5,20,10,10,12,8,10,5,5,4];
const forms={
 home:archive,
 explorer:[8,14,29,4,53,11,74,3,94,13,95,60,79,73,58,66,35,76,12,67,5,50,5,25],
 map:[5,16,25,5,51,13,76,6,96,16,93,68,76,75,52,68,28,76,6,67,4,49,4,28],
 list:[7,8,71,8,91,12,96,25,96,62,89,72,74,73,16,73,6,67,4,54,4,27,5,17],
 frise:[7,21,23,22,30,10,46,10,67,4,86,8,95,21,95,62,78,73,55,66,30,74,6,59],
 themes:[15,7,42,8,52,15,73,13,90,7,96,16,91,61,79,73,50,72,21,75,7,63,4,26],
 recherche:[9,18,39,10,60,10,88,14,97,30,94,58,79,70,56,73,29,71,12,68,4,55,4,31],
 filtered:[9,9,78,7,91,12,96,28,96,56,86,68,70,73,23,72,8,66,4,55,4,27,6,18],
 empty:[13,13,37,15,59,11,84,17,95,33,90,57,74,69,50,70,27,68,11,60,6,46,8,27],
 recit:[9,6,72,6,86,17,94,22,94,67,86,75,20,75,8,68,6,55,6,28,7,15,8,9],
 source:[7,9,76,9,91,14,95,29,95,63,87,72,16,72,6,66,5,50,5,32,5,18,6,13],
 tiapa:[5,13,23,5,49,10,65,5,91,14,96,38,90,69,65,73,41,72,18,73,5,59,4,37],
 papehue:[7,15,36,13,47,4,73,5,96,22,96,48,88,71,68,74,43,68,17,75,5,65,4,41],
 maraa:[6,22,25,7,48,6,63,13,91,15,96,29,92,58,78,73,47,76,26,72,10,62,5,39],
 'non-localise':[12,10,34,12,59,9,84,13,95,23,96,51,88,67,71,72,50,72,22,71,8,57,6,37],
 dark:[15,13,34,4,63,5,82,12,94,27,96,47,88,63,71,74,45,77,22,69,7,56,4,34],
 light:[11,7,34,5,57,4,80,7,94,15,96,48,91,65,76,74,48,76,22,71,8,64,4,39],
};
export const silhouette=(state)=>forms[state]??archive;
export const pathOf=(p)=>'M'+p[0]+','+p[1]+' '+p.slice(2).reduce((a,v,i)=>a+(i%2?','+v:(i?' L':'L')+v),'')+' Z';
export function connectPaperMotion(path, state, view=window) {
 const host=path.closest('[data-paper-host]');
 if(!host)return;
 const motion=view.matchMedia('(prefers-reduced-motion: reduce)');
 let current=silhouette(state),target=current,frame=0;
 const draw=(p)=>path.setAttribute('d',pathOf(p));
 draw(current);
 host.dataset.paperState=state;
 function finish(){view.cancelAnimationFrame(frame);frame=0;current=target;draw(current);delete host.dataset.paperAnimating;}
 function animate(next,variant){
  if(!Object.hasOwn(forms,next))return;
  host.dataset.paperState=next;
  target=silhouette(next==='filtered'&&['tiapa','papehue','maraa','non-localise'].includes(variant)?variant:next);
  if(motion.matches||view.document.hidden){finish();return;}
  view.cancelAnimationFrame(frame);
  const from=current.slice(),dest=target;
  if(from.every((x,i)=>x===dest[i])){finish();return;}
  host.dataset.paperAnimating='true';
  const start=view.performance.now(), duration=290;
  function tick(now){
   const t=Math.max(0,Math.min(1,(now-start)/duration));
   const ease=1-Math.pow(1-t,3);
   current=from.map((x,i)=>Math.round((x+(dest[i]-x)*ease)*100)/100);
   draw(current);
   if(t<1)frame=view.requestAnimationFrame(tick);else finish();
  }
  frame=view.requestAnimationFrame(tick);
 }
 motion.addEventListener('change',()=>{if(motion.matches)finish();});
 view.document.addEventListener('visibilitychange',()=>{if(view.document.hidden)finish();});
 view.document.addEventListener('paea:morph',e=>animate(e.detail?.state,e.detail?.variant));
}
