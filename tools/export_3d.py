import os as _os; ROOT=_os.path.abspath(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)),'..'))  # repo root
# Builds mobile/assets/content/models3d.json (schema 3) from the verified claim sources.
# schema 3 = schema 2 + level.scene (glb / composite), level.kind (physical|schematic), model.flows, part.flow/struct
import json, parts3d_src as S, cpu3d_src as C, hw3d_src as H
M=json.load(open(ROOT+'/mobile/assets/content/modules.json'))['modules']
import tech_src4 as TS
TECH = TS.T
def tech_for(pid):
    return TECH.get(pid)

cyc=[m for m in M if m['id']=='cpu_cycle'][0]
def claims(*lsts):
    out={}
    for lst in lsts:
        for c in lst: out[c['id']]={'text':c['text'],'book':c['book'],'page':c['page']}
    return out
def part(id,ar,en,fn=(),how=(),rel=(),**k): return dict(id=id,ar=ar,en=en,fn=list(fn),how=list(how),rel=list(rel),**k)
def lvl(title,parts,scene=None,parent=None,kind='physical',note=None):
    d={'title':title,'kind':kind,'parts':[{k:v for k,v in p.items()} for p in parts]}
    if scene: d['scene']=scene
    if parent: d['parent']=parent
    if note: d['note']=note
    return d
def hp(parts):  # from hw3d part dicts
    return [part(p['id'],p['ar'],p['en'],p['fn'],p['how'],p['rel'],**{k:p[k] for k in ('child','flow','struct') if k in p}) for p in parts]

import subprocess
_T=json.loads(subprocess.check_output(['node','-e',"global.window=global;require('"+ROOT+"/mobile/assets/3d/scenesim.js');const D=Learn3D.SceneSims.DEFS;const o={};Object.keys(D).forEach(k=>o[k]=D[k].title);console.log(JSON.stringify(o))"]))
def SIM(id,level): return {'id':id,'level':level,'title':_T[id],'scene':True}
MORE={'mb':dict(model='motherboard_lab',title='مختبر اللوحة الأم',book='pc-maintenance-g3'),'hdd':dict(model='hdd_lab',title='مختبر القرص الصلب',book='pc-maintenance-g2'),
      'ram':dict(model='memory_lab',title='مختبر الذاكرة',book='pc-maintenance-g3'),'cooler':dict(model='cooling_lab',title='مختبر تبريد المعالج',book='pc-maintenance-g3')}
NOTE_NO='الشرح الذي تراه هنا معرفة تقنية عامة عن القطعة؛ وما ورد في الكتاب عنها يظهر منفصلاً مع رقم الصفحة.'
# ------------------------------------------------ system unit (book 3)
PS={p['id']:p for p in S.PARTS}
su_parts=[part(p['id'],p['ar'],p['en'],p['fn'],p['how'],p['rel'],child={'mb':'su_mb','cpu':'su_cpu','mem':'su_ram','psu':'su_psu','hdd':'su_hdd','optical':'su_opt','floppy':'su_floppy'}.get(p['id'])) for p in S.PARTS if p['id']!='case']
su_parts.insert(0,part('case','علبة النظام','Case',['case'],[],['case_list']))
su_parts.insert(1,part('case_front','الواجهة الأمامية','Front bezel',[],[],[]))
# v15: the side panel (case_panel) was removed from the system-unit model — it hid the components
su_parts.append(part('cooler','مبرّد المعالج (مبدد + مروحة)','CPU cooler',['cpu_fan'],[],[],child='su_cooler'))
su_parts.append(part('gpu','كرت الشاشة (GPU)','Graphics card',child='su_gpu'))
su_parts.append(part('ssd','قرص الحالة الصلبة (SSD)','Solid-state drive',child='su_ssd'))
su_parts.append(part('fans','مراوح العلبة','Case fans',child='su_fan'))
su_parts.append(part('case_cables','كيبلات الطاقة','Power cables'))
su_parts=[dict(p,child=p['child']) if p.get('child') else {k:v for k,v in p.items() if k!='child'} for p in su_parts]
for p in su_parts:
    if p['id']=='psu': p['flow']='su_power'
    if p['id'] in ('cpu','mem'): p['flow']='su_exec'
SU_FLOWS=[
 dict(id='su_power',title='من مأخذ الكهرباء إلى أجزاء الحاسوب',steps=[
  dict(label='يحوّل المتناوب إلى مستمر',claims=['psu','psu_ac'],active=['psu'],flow=[]),
  dict(label='كيبلات التغذية',claims=['psu_cables'],active=['psu','mb','hdd','optical'],flow=[['psu','mb'],['psu','hdd'],['psu','optical']]),
  dict(label='مروحة المجهز تطرد الهواء الحار',claims=['psu_fan'],active=['psu'],flow=[])]),
 dict(id='su_exec',title='تنفيذ البرنامج داخل الحاسوب',steps=[
  dict(label='الذاكرة تحفظ البيانات والتعليمات',claims=['mem'],active=['mem'],flow=[]),
  dict(label='وحدة التحكم تتابع التنفيذ بالترتيب',claims=['cu'],active=['cpu','mem'],flow=[['mem','cpu']]),
  dict(label='وحدة الحساب والمنطق تنفذ العمليات',claims=['alu'],active=['cpu'],flow=[])])]
CPU_NAMES=[('cpu_ihs','الغطاء المعدني (IHS)','Heat spreader'),('cpu_tim','مادة التوصيل الحراري','Thermal interface'),('cpu_die','الرقاقة (Die)','Die'),('cpu_substrate','القاعدة المطبوعة','Substrate'),('cpu_caps','مكثفات السطح','SMD capacitors')]
def cpu_parts(die_fn=(),die_how=(),child=None,ihs_rel=()):
    out=[]
    for id,ar,en in CPU_NAMES:
        p=part(id,ar,en)
        if id=='cpu_die': p['fn']=list(die_fn); p['how']=list(die_how); 
        if id=='cpu_die' and child: p['child']=child
        if id=='cpu_ihs': p['rel']=list(ihs_rel)
        out.append(p)
    return out
PSU_PARTS=[part('psu_case','هيكل المجهز','PSU case',['psu'],['psu_ac'],['psu_types','psu_case'],),part('psu_lid','الغطاء وشبكة المروحة','Lid & grille'),part('psu_fan','مروحة المجهز','PSU fan',['psu_fan']),part('psu_pcb','لوحة الدوائر','Circuit board'),part('psu_heatsink','مبددات الحرارة','Heat sinks'),part('psu_transformer','المحوّل','Transformer'),part('psu_caps','المكثفات','Capacitors'),part('psu_cables','حزمة الكيبلات','Cable harness',['psu_cables']),part('psu_inlet','مدخل التيار ومفتاح التشغيل','AC inlet & switch')]
def opt_parts(): return [part('optical_body','هيكل المشغل','Drive body',['optical'],['optical_cd'],['optical_link']),part('optical_bezel','الواجهة الأمامية','Bezel'),part('optical_tray','درج القرص','Disc tray'),part('optical_pcb','لوحة التحكم','Controller board')]
def flp_parts(): return [part('floppy_body','هيكل المشغل','Drive body',['floppy'],['floppy_less'],['floppy_link']),part('floppy_bezel','الواجهة الأمامية','Bezel'),part('floppy_head','رأس القراءة','Read/write head')]
su_hdd=[part('hdd_cover','الغطاء العلوي','Top cover'),part('hdd_magnet','مغناطيس الملف الصوتي','Voice-coil magnet'),part('hdd_arm','ذراع الرؤوس','Actuator arm',['hdd_parts']),part('hdd_head','رأس القراءة والكتابة','Read/write head',['hdd_parts']),part('hdd_platters','أقراص التخزين','Platters',['hdd_parts']),part('hdd_spindle','محرك الأقراص','Spindle motor'),part('hdd_pcb','بورد التحكم','Controller board'),part('hdd_base','هيكل القرص','Base',['hdd'],['hdd_store'],['hdd_long'])]
su_ram=[part('ram_dram','شرائح الذاكرة','RAM chips',['mem'],['ram_vol'],['rom']),part('ram_contacts','الأطراف الذهبية','Gold contacts'),part('ram_pcb','لوحة الدائرة المطبوعة','PCB'),part('ram_spd','شريحة SPD','SPD chip'),part('ram_smd','مكوّنات SMD','SMD parts'),part('ram_label','ملصق الذاكرة','Label')]
su_mb=[part(p['id'],p['ar'],p['en']) for p in H.MB_PARTS]
for p in su_mb:
    if p['id']=='mb_pcb': p['fn']=['mb']
su_cool=[part(p['id'],p['ar'],p['en'],['cpu_fan'] if p['id']=='cooler_fan' else []) for p in H.COOL_PARTS]

GPU_PARTS=[part(i,a,e) for i,a,e in [('gpu_shroud','الغلاف الخارجي','Shroud'),('gpu_fans','مراوح الكرت','Fans'),('gpu_heatsink','المبدّد الحراري','Heat sink'),('gpu_backplate','اللوحة الخلفية','Backplate'),('gpu_pcb','لوحة الكرت المطبوعة','PCB'),('gpu_die','رقاقة GPU','GPU die'),('gpu_vram','ذاكرة الرسوميات VRAM','VRAM'),('gpu_vrm','وحدة تنظيم الجهد','VRM'),('gpu_power','موصل الطاقة','Power connector'),('gpu_pcie','أطراف PCIe','PCIe fingers'),('gpu_bracket','الحامل المعدني والمنافذ','I/O bracket')]]
SSD_PARTS=[part(i,a,e) for i,a,e in [('ssd_cover','الغطاء العلوي','Top cover'),('ssd_pcb','اللوحة المطبوعة','PCB'),('ssd_nand','شرائح NAND','NAND flash'),('ssd_controller','المتحكم','Controller'),('ssd_dram','ذاكرة DRAM','DRAM cache'),('ssd_sata','موصل SATA','SATA connector'),('ssd_base','القاعدة','Base')]]
FAN_PARTS=[part(i,a,e) for i,a,e in [('fan_rotor','الدوّار والشفرات','Rotor & blades'),('fan_magnet','المغناطيس','Ring magnet'),('fan_stator','الثابت (الملفات)','Stator'),('fan_frame','الإطار','Frame'),('fan_cable','الكيبل','Cable')]]
sys_claims=claims(S.CLAIMS,H.SU_EXTRA)
def lvlmore(d,key): d['more']=MORE[key]; return d
system_unit={'id':'system_unit','title':'مكوّنات صندوق النظام','book_slug':'pc-assembly-g1','pages':[18,24],'root':'system_unit','conceptual':False,
 'levels':{
  'system_unit':lvl('صندوق النظام',su_parts,{'composite':'system_shell'}),
  'su_mb':lvlmore(lvl('اللوحة الأم',su_mb,{'glb':'mb'},'system_unit',note=NOTE_NO),'mb'),
  'su_cpu':lvl('المعالج المركزي',cpu_parts(['cpu','cpu_power'],['cu','alu']),{'glb':'cpu'},'system_unit',note=NOTE_NO),
  'su_ram':lvlmore(lvl('وحدة الذاكرة',su_ram,{'glb':'ram'},'system_unit',note=NOTE_NO),'ram'),
  'su_psu':lvl('مجهز القدرة',PSU_PARTS,{'glb':'psu'},'system_unit'),
  'su_hdd':lvlmore(lvl('القرص الصلب',su_hdd,{'glb':'hdd_open'},'system_unit',note=NOTE_NO),'hdd'),
  'su_opt':lvl('مشغل الأقراص المدمجة',opt_parts(),{'glb':'optical'},'system_unit'),
  'su_floppy':lvl('مشغل الأقراص المرنة',flp_parts(),{'glb':'floppy'},'system_unit'),
  'su_cooler':lvlmore(lvl('مبرّد المعالج',su_cool,{'glb':'cooler'},'system_unit',note=NOTE_NO),'cooler'),
  'su_gpu':lvl('كرت الشاشة',GPU_PARTS,{'glb':'gpu'},'system_unit'),
  'su_ssd':lvl('قرص الحالة الصلبة SSD',SSD_PARTS,{'glb':'ssd'},'system_unit'),
  'su_fan':lvl('مروحة العلبة',FAN_PARTS,{'glb':'fan'},'system_unit')},
 'claims':sys_claims,'flows':{f['id']:f for f in SU_FLOWS},'sims':[SIM('mem_path','system_unit'),SIM('power_dist','system_unit'),SIM('airflow','system_unit'),SIM('gpu_frame','system_unit'),SIM('hdd_read','su_hdd'),SIM('ssd_rw','su_ssd'),SIM('psu_conv','su_psu'),SIM('cooler_heat','su_cooler')]}
# ------------------------------------------------ dedicated labs
hdd_lab={'id':'hdd_lab','title':'مختبر القرص الصلب','book_slug':'pc-maintenance-g2','pages':[12,21],'root':'hdd','conceptual':False,
 'levels':{'hdd':lvl('القرص الصلب (مفتوح)',hp(H.HDD_PARTS),{'glb':'hdd_open'})},'claims':claims(H.HDD_CLAIMS),'flows':{f['id']:f for f in H.HDD_FLOWS},'sims':[SIM('hdd_read','hdd')]}
memory_lab={'id':'memory_lab','title':'مختبر الذاكرة RAM','book_slug':'pc-maintenance-g3','pages':[94,110],'root':'ram','conceptual':False,
 'levels':{'ram':lvl('وحدة الذاكرة',hp(H.RAM_PARTS),{'glb':'ram'})},'claims':claims(H.RAM_CLAIMS),'flows':{f['id']:f for f in H.RAM_FLOWS},'sims':[SIM('ram_module','ram')]}
mb_cpu=cpu_parts(['cache'],[],None,['why'])
mb_cpu[0]['fn']=['why']; mb_cpu[1]['fn']=['contact']
motherboard_lab={'id':'motherboard_lab','title':'مختبر اللوحة الأم','book_slug':'pc-maintenance-g3','pages':[8,16],'root':'mb','conceptual':False,
 'levels':{'mb':lvl('اللوحة الأم',hp(H.MB_PARTS),{'glb':'mb'}),
           'cpu_pkg':lvl('المعالج في المقبس',mb_cpu,{'glb':'cpu'},'mb',note=NOTE_NO),
           'ram':lvl('وحدة الذاكرة',hp(H.RAM_PARTS),{'glb':'ram'},'mb')},
 'claims':claims(H.MB_CLAIMS,H.RAM_CLAIMS,H.COOL_CLAIMS),'flows':{f['id']:f for f in H.MB_FLOWS+H.RAM_FLOWS},'sims':[SIM('mb_buses','mb'),SIM('ram_module','ram')]}
cooling_lab={'id':'cooling_lab','title':'مختبر تبريد المعالج','book_slug':'pc-maintenance-g3','pages':[75,79],'root':'cooler','conceptual':False,
 'levels':{'cooler':lvl('مبرّد المعالج',hp(H.COOL_PARTS),{'glb':'cooler'})},'claims':claims(H.COOL_CLAIMS),'flows':{f['id']:f for f in H.COOL_FLOWS},'sims':[SIM('cooler_heat','cooler')]}
# ------------------------------------------------ CPU lab (book 1): computer (schematic) -> CPU package (physical) -> die -> micro-architecture (schematic)
cpu_claims=claims(C.CLAIMS)
for k,v in cyc['claims'].items(): cpu_claims[k]={'text':v['text'],'book':v['book'],'page':v['page']}
cl={k:v for k,v in C.LEVELS.items()}
levels={}
for k,v in cl.items():
    parts=[dict(p) for p in v['parts']]
    if k=='cpu_computer':
        for p in parts:
            if p['id']=='cpu': p['child']='cpu_pkg'
    levels[k]=lvl(v['title'],parts,None,v.get('parent'),'schematic')
levels['cpu_micro']['parent']='cpu_pkg'
levels['cpu_pkg']=lvl('شريحة المعالج (الشكل الفيزيائي)',[dict(p) for p in cpu_parts(['mp_funcs'],['mp_stages'],'cpu_micro')],{'glb':'cpu'},'cpu_computer',note='الكتاب يشرح البنية المنطقية للمعالج لا هيئته الخارجية؛ المجسّم يعرض الشكل الفيزيائي، والمستويات التالية مخططات كتلية تعليمية.')
cpu_lab={'id':'cpu_lab','title':'مختبر المعالج الدقيق','book_slug':'microprocessors-g3','pages':[6,31],'root':'cpu_pkg','conceptual':True,
 'levels':levels,'claims':cpu_claims,'sims':[{'id':'cycle','level':'cpu_micro','title':'دورة التعليمة ADD A,B'},{'id':'alu','level':'cpu_alu','title':'تشغيل وحدة الحساب والمنطق'}]}
out={'schema':3,'models':[system_unit,hdd_lab,memory_lab,motherboard_lab,cooling_lab,cpu_lab]}
# integrity: every claim id referenced exists; every level child exists
bad=0
for m in out['models']:
    for lid,l in m['levels'].items():
        for p in l['parts']:
            for key in ('fn','how','rel'):
                for c in p[key]:
                    if c not in m['claims']: print('MISSING claim',m['id'],lid,p['id'],c); bad+=1
            if p.get('child') and p['child'] not in m['levels']: print('MISSING child',m['id'],lid,p['id'],p['child']); bad+=1
            if p.get('flow') and p['flow'] not in m.get('flows',{}): print('MISSING flow',m['id'],lid,p['id'],p['flow']); bad+=1
    for f in m.get('flows',{}).values():
        for s in f['steps']:
            for c in s['claims']:
                if c not in m['claims']: print('MISSING flow claim',m['id'],f['id'],c); bad+=1

# ------------------------------------------------ lab component catalog (the list shown at the top of every lab; each item opens a model/level)
def CI(key,ar,en,desc,model,level,thumb,book): return dict(id=key,ar=ar,en=en,desc=desc,model=model,level=level,thumb=thumb,book_slug=book)
CATALOG=[
 CI('case','علبة النظام','Case','الهيكل الذي يحتضن كل المكوّنات ويوجّه الهواء.','system_unit','system_unit','system_unit','pc-assembly-g1'),
 CI('mb','اللوحة الأم','Motherboard','تربط كل القطع وتوزّع الطاقة والبيانات.','system_unit','su_mb','mb','pc-assembly-g1'),
 CI('cpu','المعالج','CPU','عقل الحاسوب الذي ينفذ التعليمات.','system_unit','su_cpu','cpu','pc-assembly-g1'),
 CI('ram','الذاكرة RAM','RAM','ذاكرة سريعة مؤقتة للبرامج قيد التشغيل.','system_unit','su_ram','ram','pc-assembly-g1'),
 CI('psu','مجهز القدرة','PSU','يحوّل كهرباء الجدار إلى جهود الحاسوب.','system_unit','su_psu','psu','pc-assembly-g1'),
 CI('hdd','القرص الصلب','HDD','تخزين دائم بأطباق مغناطيسية دوّارة.','system_unit','su_hdd','hdd','pc-assembly-g1'),
 CI('ssd','قرص SSD','SSD','تخزين سريع بشرائح فلاش بلا أجزاء متحركة.','system_unit','su_ssd','ssd','pc-assembly-g1'),
 CI('gpu','كرت الشاشة','GPU','يعالج الرسوميات ويرسل الصورة للشاشة.','system_unit','su_gpu','gpu','pc-assembly-g1'),
 CI('cooler','مبرّد المعالج','CPU cooler','مبدّد ومروحة يبعدان حرارة المعالج.','system_unit','su_cooler','cooler','pc-assembly-g1'),
 CI('fan','مروحة العلبة','Case fan','تحرّك الهواء داخل الصندوق للتبريد.','system_unit','su_fan','fan','pc-assembly-g1'),
 CI('optical','مشغل الأقراص','Optical drive','يقرأ الأقراص المدمجة بالليزر.','system_unit','su_opt','optical','pc-assembly-g1'),
 CI('floppy','مشغل الأقراص المرنة','Floppy drive','تقنية قديمة لقراءة الأقراص المرنة.','system_unit','su_floppy','floppy','pc-assembly-g1'),
 CI('hdd2','القرص الصلب (مفتوح)','Hard disk','أطباق وذراع ورؤوس ومحرك ولوحة تحكم.','hdd_lab','hdd','hdd','pc-maintenance-g2'),
 CI('mb3','اللوحة الأم','Motherboard','المقابس والشقوق والرقائق التي تربط الأجهزة.','motherboard_lab','mb','mb','pc-maintenance-g3'),
 CI('cpu3','المعالج في المقبس','CPU package','الرقاقة والغطاء المعدني والقاعدة.','motherboard_lab','cpu_pkg','cpu','pc-maintenance-g3'),
 CI('ram3','وحدة الذاكرة','RAM module','الرقاقات والأطراف الذهبية وشريحة SPD.','motherboard_lab','ram','ram','pc-maintenance-g3'),
 CI('cool3','مبرّد المعالج','CPU cooler','القاعدة والزعانف والمروحة والمثبتات.','cooling_lab','cooler','cooler','pc-maintenance-g3'),
 CI('pcm','الحاسوب (مخطط)','Computer block diagram','المعالج والذاكرة والإدخال والإخراج والنواقل.','cpu_lab','cpu_computer','th_diagram','microprocessors-g3'),
 CI('pcp','شريحة المعالج','CPU package','الشكل الفيزيائي للمعالج.','cpu_lab','cpu_pkg','cpu','microprocessors-g3'),
 CI('pcu','داخل المعالج (مخطط)','Micro-architecture','السجلات ووحدة الحساب ووحدة السيطرة.','cpu_lab','cpu_micro','th_micro','microprocessors-g3'),
 CI('palu','وحدة الحساب والمنطق','ALU','دوائر الجمع والعكس والمنطق.','cpu_lab','cpu_alu','th_alu','microprocessors-g3'),
]
for it in CATALOG:
    m=[x for x in out['models'] if x['id']==it['model']][0]; assert it['level'] in m['levels'], it
    it['book_slug']=m['book_slug']
out['catalog']=CATALOG
# general technical knowledge for every part (separate from the verified book claims)
for m in out['models']:
    for l in m['levels'].values():
        for p in l['parts']:
            t=tech_for(p['id'])
            if t: p['tech']=t
# integrity: every part has technical text; every sim level/anchor level exists
for m in out['models']:
    for l in m['levels'].values():
        for p in l['parts']:
            if 'tech' not in p: print('NO TECH',m['id'],p['id']); bad+=1
    for sm in m.get('sims',[]):
        if sm['level'] not in m['levels']: print('BAD SIM LEVEL',m['id'],sm); bad+=1
json.dump(out,open(ROOT+'/mobile/assets/content/models3d.json','w'),ensure_ascii=False)
print({m['id']:(len(m['levels']),len(m['claims'])) for m in out['models']},'problems',bad)
