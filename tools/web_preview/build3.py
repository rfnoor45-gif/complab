import json,os,re,sys
H=os.path.dirname(os.path.abspath(__file__))+'/'
sp=H+'src/'
A=os.path.abspath(H+'../../mobile/assets')+'/'
W=H
head=open(sp+'head2.html').read()
css2=open(sp+'extra2.css').read()
css2=css2.replace('.l3d-ai.docked{background:#0a1424;border-color:var(--line2);box-shadow:0 -10px 40px rgba(0,0,0,.6)}\n','').replace('.l3d-stage{height:min(46vh,380px)}\n','').replace('.l3d-stage{height:min(52vh,420px);background:','.l3d-stage{background:')
head=head.replace('</style>',css2+open(W+'extra3.css').read()+open(W+'extra4.css').read()+open(W+'extra5.css').read()+open(W+'extra6.css').read()+open(W+'extra7.css').read()+open(W+'extra8.css').read()+open(W+'extra9.css').read()+'</style>',1)
head=head.replace('family=JetBrains+Mono:wght@500','family=JetBrains+Mono:wght@500&family=Orbitron:wght@500;700')
data=json.dumps({'cur':json.load(open(A+'content/curriculum.json')),'mods':json.load(open(A+'content/modules.json')),'quiz':json.load(open(A+'content/quizzes.json')),'m3d':json.load(open(A+'content/models3d.json')),'chal':json.load(open(A+'content/challenges.json')),'dev':json.load(open(A+'content/developer.json'))},ensure_ascii=False,separators=(',',':')).replace('</','<\\/')
def rd(p): return open(p).read()
idx=rd(A+'3d/glbjs/glb_index.js')
libs=rd(A+'3d/three.min.js')+'\n'+rd(A+'3d/three-addons.min.js')+'\n'
pr_src=re.sub(r'^export (const|function) ',r'\1 ',rd(H+'../../supabase/functions/study-assistant/pagerange.js'),flags=re.M)
pagerange='var PageRange=(function(){'+pr_src+'\nreturn {parsePageRequest,rangeChapter,printedBounds,normCmd,MAX_RANGE_PAGES,scopeKey};})();\n'
gc_src=re.sub(r'^export (const|function) ',r'\1 ',rd(H+'../../supabase/functions/study-assistant/ground_check.js'),flags=re.M)
groundcheck='var GroundCheck=(function(){'+gc_src+'\nreturn {groundCheck,coverage,sourceIndex,unsupported};})();\n'
eng=idx+'\n'+rd(sp+'grounding_iife.js')+'\n'+pagerange+groundcheck+''.join(rd(A+'3d/'+f)+'\n' for f in ['engine3d.js','partmodels.js','engine_gl.js','teardown.js','sims.js','scenesim.js','models.js','lab3d.js','chatui.js'])+rd(A+'net/netsim.js')+'\n'+rd(A+'net/netlab.js')+'\n'+rd(A+'net/nethub_logic.js').replace('if (typeof module','if (false && typeof module')+'\n'+rd(A+'net/nethub.js')+'\n'+rd(A+'logic/logicsim.js')+'\n'+rd(A+'logic/logicex.js')+'\n'+rd(A+'logic/logiclab.js')+'\n'+rd(A+'logic/gatex.js')+'\n'
glbloader='Learn3D.glbLoader=function(n){var get=function(){return fetch("glb/"+n+".b64.txt",{cache:"no-cache"})};return get().then(function(r){return r.ok?r:new Promise(function(ok){setTimeout(ok,700)}).then(get)}).then(function(r){if(!r.ok)throw new Error("GLB "+n+" "+r.status);return r.text()}).then(function(t){var b=atob(t),u=new Uint8Array(b.length);for(var i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer})};\n'
# patch app sources
a=rd(sp+'main2a.js')
a=a.replace("const TABS=[['home','المحطة','home'],['map','الخريطة','map'],['chals','التحديات','target'],['profile','ملفي','user']];","const TABS=[['home','المكتبة','layers'],['assistant','المساعد','spark'],['books','الكتب','book'],['chals','التحديات','target'],['profile','ملفي','user']];")
a=a.replace(" home:'<path d=", " book:'<path d=\"M14 12h28a8 8 0 0 1 8 8v34H22a8 8 0 0 1-8-8z\"/><path d=\"M14 46a8 8 0 0 1 8-8h28\"/><path d=\"M24 22h16\"/>',\n home:'<path d=",1)
a=a.replace(" home:'<path d="," spark:'<path d=\"M32 8l5 16 16 5-16 5-5 16-5-16-16-5 16-5z\"/><path d=\"M50 44l2 6 6 2-6 2-2 6-2-6-6-2 6-2z\"/>',\n home:'<path d=",1)
a=a.replace("const V={home,map,chals,profile,subject,lesson,quiz,lab,m3d,chal};","document.body.dataset.v=cur.v;const V=Object.assign({landing,stages,assistant,home,map,chals,profile,subject,lesson,quiz,lab,m3d,chal},window.EXTRA_VIEWS||{});")
a=a.replace("const A={home:homeAfter,lesson:lessonAfter,m3d:m3dAfter,chals:null}[cur.v];","const A={landing:landingAfter,home:homeAfter,lesson:lessonAfter,m3d:m3dAfter,chals:null}[cur.v];")
a=a.replace('lesson:lessonAfter,m3d:m3dAfter,chals:null}[cur.v];','lesson:lessonAfter,m3d:m3dAfter,chals:null,...(window.EXTRA_AFTER||{})}[cur.v];')
assert 'landingAfter' in a and 'spark:' in a and "'assistant','المساعد'" in a
b=rd(sp+'main2b.js')
# subject view: cover + ask-the-book button; profile: change stage
b=b.replace("""<div class="pg">${L.filter(l=>(prog.lessons[l.id]||0)>=100).length}/${L.length} دروس مكتملة</div></div></div>`;""","""<div class="pg">${L.filter(l=>(prog.lessons[l.id]||0)>=100).length}/${L.length} دروس مكتملة</div><button class="pill" style="margin-top:8px" onclick="prog.book='${s.slug}';AS.lesson=null;setTab('assistant')">اسأل هذا الكتاب ›</button></div></div>`;""")
assert 'اسأل هذا الكتاب' in b
b=b.replace("""<h3 class="sec">الإعدادات</h3><div class="glass">""","""<h3 class="sec">المرحلة الدراسية</h3><div class="glass row" style="justify-content:space-between"><span><b>${esc((stageObj()||{}).name||'غير محددة')}</b><br><small class="pg">تظهر كتب هذه المرحلة فقط</small></span><button class="pill" onclick="changeStage()">تغيير</button></div><h3 class="sec">الإعدادات</h3><div class="glass">""")
assert 'تغيير</button></div><h3' in b
c=rd(sp+'main2c.js'); lab_old=rd(sp+'labs_old.js'); tut=rd(sp+'tutor_old.js'); m3=rd(W+'main3.js')+'\n'+rd(W+'main4_challenges.js')+'\n'+(rd(W+'main4_profile.js') if os.path.exists(W+'main4_profile.js') else '')+'\n'+rd(W+'main5_chat.js')+'\n'+rd(W+'main6_books.js')+'\n'+rd(W+'main7_summary.js')+'\n'+rd(W+'main8_netlab.js')+'\n'+rd(W+'main10_logic.js')+'\n'+rd(W+'main11_nethub.js')+'\n'+rd(W+'main12_mcq.js')+'\n'+rd(W+'main9_nav.js')+'\n'+rd(W+'main13_remote.js')
main=a+'\n'+b+'\n'+c+'\n'+lab_old+'\n'+tut+'\n'+m3+'\nrender();\n'
html=head+f'<script id="data" type="application/json">{data}</script>\n<script>\n{libs}</script>\n<script>\n{eng}{glbloader}</script>\n<script>\n{main}</script>\n'
os.makedirs(W+'out',exist_ok=True)
open(W+'out/app3.html','w').write(html)
skel='<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px)}body{margin:0;font:14px system-ui}[hidden]{display:none!important}</style></head><body>'
os.makedirs(W+'out/site/glb',exist_ok=True)
open(W+'out/site/index.html','w').write(skel+html+'</body></html>')
print(len(html))

import shutil
shutil.copytree(A+'3d/thumbs',W+'out/site/thumbs',dirs_exist_ok=True)
# the books of the reader / summaries (page images + extracted text), produced by tools/ingest_book.py pack --site tools/web_preview/books
if not os.path.exists(W+'books/index.json'): print('ERROR tools/web_preview/books/index.json missing (the book data of the reader)'); sys.exit(1)
shutil.copytree(W+'books',W+'out/site/books',dirs_exist_ok=True)


# v15: the GLB payloads are part of the deliverable — every model in the index must have a CURRENT payload next to the page
# (a missing glb/hdd_open.b64.txt on the published preview was the «GLB hdd_open 404»). Fail the build instead of shipping a page that cannot load a model.
import base64,hashlib
G=A+'3d/glb/'; gidx=json.load(open(G+'index.json')); bad=[]; man={}
for n in gidx:
    src=open(G+n+'.glb','rb').read(); b64=base64.b64encode(src); p=W+'out/site/glb/'+n+'.b64.txt'
    if not os.path.exists(p) or open(p,'rb').read()!=b64: bad.append(n)
    man[n]={'bytes':len(b64),'sha256':hashlib.sha256(b64).hexdigest()[:16]}
json.dump(man,open(W+'out/site/glb/manifest.json','w'),indent=0)
if bad: print('ERROR stale/missing GLB payloads (run: node tools/glb/pack.js tools/web_preview/out/site/glb):',', '.join(bad)); sys.exit(1)
print('GLB payloads OK:',len(man))
