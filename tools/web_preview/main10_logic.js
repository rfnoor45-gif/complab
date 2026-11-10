/* ================= v13: «محرر الدوائر المنطقية» — build/edit/simulate logic circuits (LogicSim engine + LogicLab UI, shared with the Flutter WebView) ================= */
const LGL={live:null};
const lgSlug=()=>stageSlugs().find(s=>s==='logic-design-g2')||null;
const _stageLabs10=stageLabs;
stageLabs=function(){const P=_stageLabs10(),s=lgSlug();
  if(s)P.push({go:{v:'logiclab',id:s},t:'محرر الدوائر المنطقية',s:'ابنِ دوائرك بنفسك • جدول ومعادلة حيّان • تمارين',g:'gate',tags:['SIM'],c:['#2a1a5e','#07101e'],glow:'rgba(167,139,250,.45)',gc:'#a78bfa',key:'logiclab'});
  return P};
function logiclab(){
  if(LGL.live){try{LGL.live.dispose()}catch(e){}LGL.live=null}
  if(!lgSlug()){cur={v:'home'};return home()}
  return bar('محرر الدوائر المنطقية')+`<div class="pg" style="margin:0 0 6px">مفاهيم البوابات من كتاب «التصميم المنطقي»؛ أما التمارين فتمارين عامة في المنطق الرقمي وليست من نص الكتاب.</div><div id="lg-root"></div>`}
function logiclabAfter(){
  const root=$('#lg-root');if(!root)return;
  const mod=MODS.find(m=>m.kind==='logic_gates');
  LGL.live=LogicLab.mount(root,{gateInfo:LogicLab.gateInfoFrom(mod),tutor:askTutor,chat:window.labChatOpts&&window.labChatOpts(),
    onEvent:e=>{try{
      if(e.type==='pass'){award('logicex:'+e.ex,15,'حللت تمرين دوائر منطقية');}
      else if(e.type==='wire'){award('logiclab:wire',5,'وصّلت أول سلك في محرر الدوائر');}
      window.labEvent&&e&&['pass','check','ai_open'].includes(e.type)&&labEvent({type:'logiclab_'+e.type,ok:e.ok})}catch(_){}}});
  window.__logiclab=LGL.live}
window.EXTRA_VIEWS=Object.assign(window.EXTRA_VIEWS||{},{logiclab});
window.EXTRA_AFTER=Object.assign(window.EXTRA_AFTER||{},{logiclab:logiclabAfter});

/* ================= v14: «مختبر البوابات المنطقية» is now GateX — a real interactive explorer (inputs → inside the gate → output, live truth table, signal tracing, discover-the-gate) ================= */
const GX={live:null};
logicLab=function(m){if(GX.live){try{GX.live.dispose()}catch(e){}GX.live=null}return `<div id="gx-root"></div>`};
const _labAfter14=(window.EXTRA_AFTER||{}).lab;
window.EXTRA_AFTER=Object.assign(window.EXTRA_AFTER||{},{lab:function(){if(_labAfter14)_labAfter14();const root=$('#gx-root');if(!root)return;const m=MODS.find(x=>x.id===cur.id);
  GX.live=GateX.mount(root,{claims:LogicLab.gateInfoFrom(m),
    ask:(q)=>{window.__asPending={slug:m.book_slug||'logic-design-g2',text:q,pages:null};prog.book=m.book_slug;AS.lesson=null;setTab('assistant')},
    onEvent:e=>{try{if(e.type==='toggle')award('gatex:'+e.gate,3,'جرّبت بوابة '+e.gate);if(e.type==='discover_ok')award('gatexd:'+e.gate,10,'اكتشفت بوابة '+e.gate+' بالتجربة')}catch(_){}}});
  window.__gatex=GX.live}});
