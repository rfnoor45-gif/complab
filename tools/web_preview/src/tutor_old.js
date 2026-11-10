/* AI tutor: Claude via the viewer's own account (sample capability). It sees only the verified facts in ctx and can drive the lab through tools. */
async function askTutor(ctx,q,api,hist,onText){
  const sample=await claude.use('sample');
  if(!sample)return 'المعلّم الذكي غير متاح في هذا العرض. افتح الصفحة داخل تطبيق Claude.';
  const S=(props,req)=>({type:'object',properties:props,required:req||[]});
  const tools=[
    {name:'select_component',description:'يحدد جزءاً في المجسم الحالي (معرّف الجزء من componentsAtThisLevel).',inputSchema:S({id:{type:'string'}},['id']),execute:({id})=>{api.select(id);return api.context().selected||{error:'جزء غير موجود في هذا المستوى'}}},
    {name:'open_level',description:'يدخل إلى المستوى الداخلي للجزء المحدد أو المعطى إن كان hasInnerLevel.',inputSchema:S({id:{type:'string'}},['id']),execute:({id})=>{api.select(id);return {opened:api.openLevel(id),level:api.context().level}}},
    {name:'set_mode',description:'يبدّل وضع المختبر: explore أو teardown أو simulate.',inputSchema:S({mode:{type:'string',enum:['explore','teardown','simulate']}},['mode']),execute:({mode})=>{api.setMode(mode);return {mode}}},
    {name:'run_simulation',description:'يشغّل محاكاة فعلية (cycle أو alu). للـ alu يمكن تحديد op من add,sub,cmp,or,and,not,inc,dec,clr,shl,shr والقيمتين a وb من 0 إلى 255.',inputSchema:S({id:{type:'string',enum:['cycle','alu']},op:{type:'string'},a:{type:'number'},b:{type:'number'}},['id']),execute:({id,op,a,b})=>api.runSimulation(id,{op,a,b})},
    {name:'simulation_step',description:'ينتقل خطوة واحدة في المحاكاة الجارية ويعيد حالتها (الخطوة والسجلات).',inputSchema:S({}),execute:()=>api.simulationStep()},
  ];
  const turns=[{role:'user',content:Learn3D.tutorPrompt(ctx,q,hist)}];
  try{const r=await sample(turns,{tools,cache:false,modelTier:'quick',onText:({text})=>onText(text)});return r.text}
  catch(e){if(e&&e.code==='not_granted')throw e;if(e&&e.code==='rate_limited')return 'طلبات كثيرة الآن. انتظر قليلاً ثم أعد المحاولة.';throw e}
}
