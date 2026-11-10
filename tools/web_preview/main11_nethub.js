/* ================= v13: «مختبر الشبكات والاتصالات» — one interactive scene per topic of the stage's networking book (NetHub, shared with the Flutter WebView) ================= */
const NH={live:null};
const nhSlug=()=>NetHub.stageOf(stageSlugs()); /* every stage has its own hub (stage 3: «مختبر وشبكات الإنترنت») */
const _stageLabs11=stageLabs;
stageLabs=function(){const P=_stageLabs11(),s=nhSlug();
  if(s)P.push({go:{v:'nethub',id:s},t:'مختبر الشبكات والاتصالات',s:'مشهد تفاعلي لكل موضوع في كتابك',g:'net',tags:['SIM'],c:['#0e3a4a','#07101e'],glow:'rgba(34,211,238,.45)',gc:'#22d3ee',key:'nethub'});
  return P};
function nethub(){
  if(NH.live){try{NH.live.dispose()}catch(e){}NH.live=null}
  const s=NetHub.STAGES[cur.id]?cur.id:nhSlug();if(!s){cur={v:'home'};return home()}cur.id=s; /* another stage can be opened from the hub's stage chips */
  return bar('مختبر الشبكات والاتصالات')+`<div id="nh-root"></div>`}
function nethubAfter(){
  const root=$('#nh-root');if(!root)return;
  NH.live=NetHub.mount(root,{slug:cur.id,home:nhSlug(),onStage:k=>{cur.id=k;render()},tutor:askTutor,chat:window.labChatOpts&&window.labChatOpts(),openSim:slug=>go({v:'netlab',id:slug}),
    onEvent:e=>{try{if(e.type==='send')award('nethub:'+e.topic,5,'جرّبت مشهداً في مختبر الشبكات');window.labEvent&&e&&['send','ai_open'].includes(e.type)&&labEvent({type:'nethub_'+e.type,ok:e.ok})}catch(_){}}});
  window.__nethub=NH.live}
window.EXTRA_VIEWS=Object.assign(window.EXTRA_VIEWS||{},{nethub});
window.EXTRA_AFTER=Object.assign(window.EXTRA_AFTER||{},{nethub:nethubAfter});
