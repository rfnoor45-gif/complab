/* ================= v8: «مختبر الشبكات» — interactive network simulation based on the stage's networking book =================
   The simulation logic is NetSim (mobile/assets/net/netsim.js); the workspace UI is NetLab (netlab.js). Both are shared with the Flutter WebView. */
const NL={live:null};
const netSlug=()=>stageSlugs().find(s=>NetSim.PROFILES[s])||null;
const _stageLabs=stageLabs;
stageLabs=function(){const P=_stageLabs(),slug=netSlug();
  if(slug)P.push({go:{v:'netlab',id:slug},t:'مختبر الشبكات',s:'ابنِ شبكة ووصّلها وأرسل بيانات فعلاً',g:'net',tags:['SIM'],c:['#12305a','#07101e'],glow:'rgba(59,130,246,.45)',gc:'#60a5fa',key:'netlab'});
  return P};
function netlab(){
  if(NL.live){try{NL.live.destroy()}catch(e){}NL.live=null}
  const slug=cur.id&&NetSim.PROFILES[cur.id]&&inStage(cur.id)?cur.id:netSlug();
  if(!slug){cur={v:'home'};return home()}
  cur.id=slug;const b=C.books.find(x=>x.slug===slug)||{};
  return bar('مختبر الشبكات')+`<div class="pg" style="margin:0 0 6px">المصدر: ${esc(b.title||'')} — الأجهزة والبروتوكولات هنا هي المشروحة في هذا الكتاب فقط.</div><div id="nl-root"></div>`}
function netlabAfter(){
  const root=$('#nl-root');if(!root)return;
  NL.live=NetLab.mount(root,{slug:cur.id,tutor:askTutor,chat:window.labChatOpts&&window.labChatOpts(),onEvent:e=>{try{window.labEvent&&e&&['run','finish','ai_open'].includes(e.type)&&labEvent({type:'netlab_'+e.type,ok:e.ok})}catch(_){}}});
  window.__netlab=NL.live}
window.EXTRA_VIEWS=Object.assign(window.EXTRA_VIEWS||{},{netlab});
window.EXTRA_AFTER=Object.assign(window.EXTRA_AFTER||{},{netlab:netlabAfter});
