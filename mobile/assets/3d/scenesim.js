/* Learn3D.SceneSims — simulations that run INSIDE the 3-D lab scene.
   Each simulation = list of stages. A stage describes what the viewer draws on top of the real model (see engine_gl.js setSim):
   routes (bit packets moving along real paths between real parts), marks (rings + labels on parts), cells (a labelled memory-array inset), spin (fans / platters),
   plus a short caption (`text`, shown on the stage), a longer explanation (`more`) and a state table (`regs`).
   Pure data/logic: values (address, data byte, ...) are computed from the parameters, so the stages are consistent with them.
   Everything here is general technical teaching material (not a book quotation); each simulation carries a `caveat` saying what is simplified. */
(function (g) {
  const L = (g.Learn3D = g.Learn3D || {});
  const C = { addr: '#c084fc', data: '#22d3ee', ctrl: '#fb923c', read: '#34d399', power: '#facc15', heat: '#fb7185', air: '#7dd3fc', cool: '#60a5fa', gold: '#ffd166' };
  const bin = (n, w) => (n >>> 0).toString(2).padStart(w, '0').slice(-w);
  const hex = (n) => '0x' + (n >>> 0).toString(16).toUpperCase().padStart(2, '0');

  /* ---------------------------------------------------------------- memory: how information reaches a memory cell */
  function memSteps(P, A) { /* A = anchors of the scene: cpu, mid[] waypoints between cpu and ram, ram, cellsAt, cellsOff */
    const addr = Math.max(0, Math.min(15, P.addr | 0)), data = Math.max(0, Math.min(255, P.data | 0)), ab = bin(addr, 4), db = bin(data, 8), row = addr >> 2, col = addr & 3;
    const path = [A.cpu].concat(A.mid || [], [A.ram]), cellsBase = { at: A.cellsAt || A.ram, off: A.cellsOff || [0.1, 0.45, 0], size: A.cellsSize || 0.7, rows: 4, cols: 4, rowBits: ['00', '01', '10', '11'], colBits: ['00', '01', '10', '11'] };
    const sel = { sel: [row, col], selRow: row, selCol: col }, stored = { data: { [row + ',' + col]: db } };
    const regsA = { 'العنوان (4 بت)': ab + ' = ' + addr, 'الصف (أعلى بتّين)': ab.slice(0, 2) + ' → R' + row, 'العمود (أدنى بتّين)': ab.slice(2) + ' → C' + col };
    const k = (o) => Object.assign({}, cellsBase, o);
    return {
      intro: 'تتبّع كتابة بايت واحد في الذاكرة ثم قراءته. غيّر العنوان (0–15) والقيمة (0–255) ثم شغّل: كل ما يظهر يُحسب من قيمك.',
      caveat: 'تمثيل تعليمي مبسّط: ذاكرة صغيرة من 16 خانة × 8 بت لتوضيح الفكرة؛ الذاكرة الحقيقية فيها مليارات الخلايا في مصفوفات كثيرة، وتعمل خطوط البيانات بالتوازي فعلاً (هنا 8 خطوط). في المعالجات الحديثة يقع متحكم الذاكرة داخل المعالج نفسه، وعرض المسار عبر مجموعة الرقائق يمثّل الحواسيب التي يشرحها المنهج.',
      steps: [
        { id: 'prep', label: 'المعالج يجهّز', text: 'المعالج يريد تخزين القيمة ' + db + ' (' + data + ') في الخانة ذات العنوان ' + ab + '.', more: 'البرنامج طلب حفظ قيمة. يحتاج المعالج أن يعرف أين يضعها (العنوان) وما هي (البيانات) ونوع العملية (كتابة).', marks: [{ at: A.cpu, text: 'CPU: كتابة ' + hex(data) + ' في الخانة ' + addr, color: C.gold }], cells: k({}), active: [A.cpuPart || 'cpu'], regs: Object.assign({ 'البيانات': db + ' = ' + data, 'العملية': 'كتابة' }, regsA) },
        { id: 'addr', label: 'العنوان على الناقل', text: 'العنوان ' + ab + ' ينتقل عبر ناقل العناوين (4 خطوط) إلى الذاكرة.', more: 'ناقل العناوين يحمل رقم الخانة فقط، في اتجاه واحد: من المعالج إلى الذاكرة. كل خط ينقل بتاً واحداً في اللحظة نفسها.', routes: [{ pts: path, color: C.addr, bits: ab, label: 'ناقل العناوين' }], cells: k({}), active: [A.cpuPart || 'cpu', A.ramPart || 'mem'], regs: regsA },
        { id: 'ctrl', label: 'إشارة الكتابة', text: 'خط التحكم يحمل الأمر WRITE: الذاكرة تعرف أنها ستستقبل بيانات.', more: 'ناقل التحكم ينقل أوامر مثل «اقرأ» و«اكتب» وإشارات التوقيت. بدونه لا تعرف الذاكرة هل تُخرج القيمة أم تحفظها.', routes: [{ pts: path, color: C.addr, bits: ab, label: 'العنوان وصل', delay: 0, span: 0.01 }, { pts: path, color: C.ctrl, bits: '1', label: 'ناقل التحكم: WRITE', shift: -2.6 }], cells: k({}), active: [A.cpuPart || 'cpu', A.ramPart || 'mem'], regs: Object.assign({ 'أمر التحكم': 'WRITE (كتابة)' }, regsA) },
        { id: 'decode', label: 'فك العنوان', text: 'دائرة فك العنوان تختار الصف R' + row + ' والعمود C' + col + ': تتحدد خانة واحدة بين 16.', more: 'تقسَّم بتات العنوان: الأعلى تحدد الصف والأدنى تحدد العمود. تلتقي الخطّان في خانة واحدة فقط فتُفتح للكتابة (في الذاكرة الحقيقية تُحدَّد أولاً بإشارة RAS ثم CAS).', marks: [{ at: A.ram, text: 'فك العنوان ' + ab, color: C.addr }], cells: k(sel), active: [A.ramPart || 'mem'], regs: regsA },
        { id: 'data', label: 'البيانات على الناقل', text: 'البايت ' + db + ' ينتقل عبر ناقل البيانات (8 خطوط) إلى الخانة المحددة.', more: 'ناقل البيانات ثنائي الاتجاه: هنا يحمل 8 بتات متوازية من المعالج إلى الذاكرة. كل خط يحمل بتاً: الشحنة العالية 1 والمنخفضة 0.', routes: [{ pts: path, color: C.data, bits: db, label: 'ناقل البيانات' }], cells: k(sel), active: [A.cpuPart || 'cpu', A.ramPart || 'mem'], regs: Object.assign({ 'البيانات على الناقل': db }, regsA) },
        { id: 'store', label: 'التخزين في الخلية', text: 'اكتمل التخزين: الخانة R' + row + '·C' + col + ' تحمل الآن ' + db + '.', more: 'في ذاكرة DRAM كل بت مكثف صغير: مشحون = 1 وفارغ = 0. تُعاد شحنة المكثفات دورياً (Refresh) وإلا تتبدد البيانات، وتضيع كلها عند انقطاع الكهرباء.', routes: [{ pts: path, color: C.data, bits: db, label: 'وصلت البيانات', delay: 0, span: 0.01 }], marks: [{ at: A.ram, text: 'خُزّن ' + db, color: C.read }], cells: k(Object.assign({}, sel, stored)), active: [A.ramPart || 'mem'], regs: Object.assign({ 'محتوى الخانة': db }, regsA) },
        { id: 'raddr', label: 'القراءة: العنوان', text: 'للقراءة يرسل المعالج العنوان ' + ab + ' مع الأمر READ.', more: 'القراءة تبدأ بنفس خطوات العنوان، لكن أمر التحكم هنا READ لتُخرج الذاكرة ما فيها.', routes: [{ pts: path, color: C.addr, bits: ab, label: 'ناقل العناوين' }, { pts: path, color: C.ctrl, bits: '0', label: 'ناقل التحكم: READ', shift: -2.6 }], cells: k(Object.assign({}, sel, stored)), active: [A.cpuPart || 'cpu', A.ramPart || 'mem'], regs: Object.assign({ 'أمر التحكم': 'READ (قراءة)' }, regsA) },
        { id: 'rdata', label: 'عودة البيانات', text: 'الذاكرة تضع محتوى الخانة ' + db + ' على ناقل البيانات فيصل إلى المعالج.', more: 'القراءة من DRAM تُفرغ المكثفات فتُعيد الذاكرة كتابة القيمة فوراً. تصل القيمة إلى المعالج دون أن تتغير في الذاكرة.', routes: [{ pts: path, color: C.read, bits: db, label: 'قراءة: البيانات', rev: true }], marks: [{ at: A.ram, text: 'الخانة R' + row + '·C' + col, color: C.gold }], cells: k(Object.assign({}, sel, stored)), active: [A.cpuPart || 'cpu', A.ramPart || 'mem'], regs: Object.assign({ 'القيمة المقروءة': db + ' = ' + data }, regsA) },
        { id: 'done', label: 'النتيجة', text: 'وصل ' + db + ' (' + data + ') إلى المعالج: قيمة مطابقة لما كُتب.', more: 'هذا هو الوصول العشوائي: العنوان وحده يكفي للوصول إلى أي خانة مباشرة دون المرور على ما قبلها.', routes: [{ pts: path, color: C.read, bits: db, label: 'وصلت إلى المعالج', rev: true, delay: 0, span: 0.01 }], marks: [{ at: A.cpu, text: 'استلم ' + hex(data), color: C.read }], cells: k(Object.assign({}, sel, stored)), active: [A.cpuPart || 'cpu'], regs: Object.assign({ 'القيمة في المعالج': db + ' = ' + data }, regsA) },
      ],
    };
  }
  const sceneAnchors = {
    system_unit: { cpu: { id: 'cpu' }, mid: [{ id: 'mb_chipset' }, { id: 'mb_dimm' }], ram: { id: 'mem', inst: 0 }, cpuPart: 'cpu', ramPart: 'mem', cellsOff: [0.05, 0.5, 0.0] },
    ram: { cpu: { id: 'ram_contacts' }, ram: { id: 'ram_dram', f: [0.5, 0.5, 0.5] }, cpuPart: 'ram_contacts', ramPart: 'ram_dram', cellsAt: { id: 'ram_dram' }, cellsOff: [0, 0.55, 0], cellsSize: 0.95 },
  };

  /* ---------------------------------------------------------------- the other simulations (pure stage lists) */
  const chip = (id, f) => ({ id, f });
  const DEFS = {
    mem_path: { title: 'كيف تصل المعلومة إلى الذاكرة؟', params: [{ id: 'addr', ar: 'العنوان (0–15)', min: 0, max: 15, def: 10 }, { id: 'data', ar: 'القيمة (0–255)', min: 0, max: 255, def: 178 }], build: (p) => memSteps(p, sceneAnchors.system_unit) },
    ram_module: { title: 'خلايا الذاكرة داخل الوحدة', params: [{ id: 'addr', ar: 'العنوان (0–15)', min: 0, max: 15, def: 6 }, { id: 'data', ar: 'القيمة (0–255)', min: 0, max: 255, def: 77 }], build: (p) => memSteps(p, sceneAnchors.ram) },
    power_dist: { title: 'رحلة الطاقة من المجهز إلى القطع', params: [], build: () => ({
      intro: 'تتبّع الطاقة من مجهز القدرة عبر الكيبلات إلى كل قطعة في الصندوق.', caveat: 'الألوان والمسارات تقريبية للتوضيح؛ الكيبلات الحقيقية تُسحب خلف الصينية وتتجمع حزماً. القيم النموذجية للجهود: 3.3 و5 و12 فولت.',
      steps: [
        { id: 'wall', label: 'من الجدار', text: 'كهرباء الجدار 220 فولت متناوبة تدخل المجهز.', more: 'التيار المتناوب لا يناسب الدوائر الإلكترونية؛ يجب تحويله إلى جهود مستمرة منخفضة.', marks: [{ at: 'psu', text: '220V ~ دخل', color: C.power }], active: ['psu'], spin: true, regs: { 'الدخل': '220V متناوب' } },
        { id: 'conv', label: 'التحويل', text: 'يحوّل المجهز المتناوب إلى جهود مستمرة: 12 و5 و3.3 فولت.', more: 'تقويم ثم تقطيع بتردد عالٍ ثم محوّل يخفض الجهد ثم تقويم وتنعيم. المروحة تطرد حرارة التحويل.', marks: [{ at: 'psu', text: '12V · 5V · 3.3V', color: C.power }], active: ['psu'], spin: true, regs: { 'الخرج': '12V / 5V / 3.3V مستمر' } },
        { id: 'mb', label: 'اللوحة والمعالج', text: 'كيبل 24 طرفاً يغذي اللوحة الأم، وكيبل 8 أطراف يغذي المعالج.', more: 'اللوحة تحتاج جهود 3.3 و5 و12 فولت؛ والمعالج يأخذ 12 فولت عبر مقبسه الخاص ثم تخفضه وحدة VRM إلى نحو 1 فولت.', routes: [{ pts: ['psu', { id: 'mb_atx24' }], color: C.power, bits: '+', label: 'ATX 24 طرف' }, { pts: ['psu', { id: 'mb_cpu8' }, 'cpu'], color: C.power, bits: '+', label: 'EPS للمعالج', shift: 3 }], active: ['psu', 'mb', 'cpu'], spin: true, regs: { 'اللوحة': '3.3 / 5 / 12 V', 'المعالج': '12 V ← VRM ← ~1 V' } },
        { id: 'gpu', label: 'كرت الشاشة', text: 'كيبل PCIe يغذي كرت الشاشة بطاقة إضافية.', more: 'شق PCIe يعطي نحو 75 واط فقط، فيأتي الباقي من كيبل مخصّص من المجهز مباشرة.', routes: [{ pts: ['psu', { id: 'gpu_power' }], color: C.power, bits: '+', label: 'PCIe 8 طرف' }], active: ['psu', 'gpu'], spin: true, regs: { 'الكرت': '12 V إضافي' } },
        { id: 'drv', label: 'الأقراص', text: 'كيبلات SATA تغذي القرص الصلب والـSSD ومشغل الأقراص.', more: 'كل قرص يستعمل 5 و12 فولت: الأولى للإلكترونيات والثانية للمحركات.', routes: [{ pts: ['psu', 'hdd'], color: C.power, bits: '+', label: 'SATA ← HDD' }, { pts: ['psu', 'ssd'], color: C.power, bits: '+', label: 'SATA ← SSD', shift: 3 }], active: ['psu', 'hdd', 'ssd'], spin: true, regs: { 'القرص الصلب': '5 / 12 V', 'SSD': '3.3 / 5 V' } },
        { id: 'fans', label: 'المراوح', text: 'تحصل المراوح على 12 فولت فتدور وتبرد الصندوق.', more: 'يضبط الجهد أو نبضات PWM سرعة المراوح حسب الحرارة.', routes: [{ pts: ['psu', 'fans'], color: C.power, bits: '+', label: '12V للمراوح' }], active: ['psu', 'fans'], spin: true, regs: { 'المراوح': '12 V' } },
      ] }) },
    airflow: { title: 'تدفق الهواء داخل الصندوق', params: [], build: () => ({
      intro: 'تتبّع الهواء البارد من الواجهة الأمامية حتى يخرج ساخناً من الخلف.', caveat: 'مسارات الهواء الحقيقية متعرّجة ومضطربة؛ الخطوط تبيّن الاتجاه العام فقط. المراوح تدور فعلياً في المجسّم.',
      steps: [
        { id: 'in', label: 'دخول الهواء', text: 'المراوح الأمامية تسحب هواءً بارداً من واجهة العلبة.', more: 'يدخل الهواء من شبكة الواجهة الأمامية عبر مرشح الغبار.', routes: [{ pts: [{ id: 'fans', inst: 1, d: [0, 0, 0.3] }, { id: 'fans', inst: 1 }], color: C.cool, bits: '~', label: 'هواء بارد' }], active: ['fans'], spin: true, regs: { 'الهواء': 'بارد (دخول)' } },
        { id: 'cross', label: 'عبر المكوّنات', text: 'يمرّ الهواء على اللوحة والمعالج وكرت الشاشة فيمتصّ حرارتها.', more: 'الهواء أبرد من المكوّنات فتنتقل الحرارة إليها بالحمل؛ كلما زاد التدفق زاد التبريد.', routes: [{ pts: [{ id: 'fans', inst: 1 }, 'mb', 'cpu'], color: C.cool, bits: '~', label: 'يبرّد المعالج' }, { pts: [{ id: 'fans', inst: 2 }, 'gpu'], color: C.cool, bits: '~', label: 'يبرّد الكرت', shift: 3 }], marks: [{ at: 'cpu', text: 'ساخن', color: C.heat }, { at: 'gpu', text: 'ساخن', color: C.heat }], active: ['fans', 'cpu', 'gpu', 'mb'], spin: true, regs: { 'الهواء': 'يسخن' } },
        { id: 'out', label: 'خروج الهواء', text: 'تطرد المروحة الخلفية والمجهز الهواء الساخن إلى الخارج.', more: 'لو لم يخرج الهواء الساخن لعاد وسخّن الصندوق كله.', routes: [{ pts: ['cpu', 'mb', { id: 'fans', inst: 0 }], color: C.heat, bits: '~', label: 'هواء ساخن' }, { pts: ['gpu', 'psu'], color: C.heat, bits: '~', label: 'عبر المجهز', shift: 3 }], active: ['fans', 'psu'], spin: true, regs: { 'الهواء': 'ساخن (خروج)' } },
      ] }) },
    gpu_frame: { title: 'كيف يصل الإطار إلى الشاشة؟', params: [], build: () => ({
      intro: 'تتبّع رحلة صورة واحدة من المعالج حتى منفذ الشاشة.', caveat: 'مبسّط: خط معالجة الرسوميات الحقيقي فيه عشرات المراحل (الرؤوس، التظليل، الإضاءة، الملمس).',
      steps: [
        { id: 'cmd', label: 'أوامر الرسم', text: 'المعالج يجهّز أوامر رسم المشهد ويرسلها إلى كرت الشاشة.', more: 'يحدد البرنامج المجسّمات والإضاءة والكاميرا، ويحزم المعالج ذلك كأوامر.', marks: [{ at: 'cpu', text: 'أوامر الرسم', color: C.gold }], active: ['cpu'], regs: { 'المرحلة': 'تجهيز' } },
        { id: 'pcie', label: 'عبر PCIe', text: 'تنتقل الأوامر والبيانات عبر شق PCIe x16 إلى الكرت.', more: 'ممرات PCIe التسلسلية تنقل بيانات الملمس والأوامر بسرعة عالية.', routes: [{ pts: ['cpu', { id: 'mb_pcie' }, { id: 'gpu_pcie' }], color: C.data, bits: '10110011', label: 'PCIe x16' }], active: ['cpu', 'gpu'], regs: { 'الناقل': 'PCIe x16' } },
        { id: 'gpu', label: 'المعالجة', text: 'آلاف نوى GPU تحسب لون كل بكسل بالتوازي.', more: 'تقسّم الرقاقة الصورة إلى بكسلات وتنفذ عليها التعليمات نفسها في وقت واحد.', marks: [{ at: { id: 'gpu_die' }, text: 'نوى GPU', color: C.gold }], active: ['gpu'], spin: true, regs: { 'المرحلة': 'حساب البكسلات' } },
        { id: 'vram', label: 'ذاكرة الرسوميات', text: 'تُحفظ الصورة الجاهزة في ذاكرة الرسوميات VRAM.', more: 'ناقل عريض جداً يربط الرقاقة بالذاكرة لنقل الصورة والملمس.', routes: [{ pts: [{ id: 'gpu_die' }, { id: 'gpu_vram' }], color: C.read, bits: '11010010', label: 'ناقل الذاكرة' }], active: ['gpu'], spin: true, regs: { 'المرحلة': 'مخزن الإطار' } },
        { id: 'out', label: 'إلى الشاشة', text: 'ينتقل الإطار إلى منفذ الشاشة ثم إلى الشاشة.', more: 'تحوّل دائرة العرض الإطار إلى إشارة HDMI أو DisplayPort تصل إلى الشاشة.', routes: [{ pts: [{ id: 'gpu_vram' }, { id: 'gpu_bracket' }], color: C.read, bits: '1010', label: 'إلى الشاشة', hold: 'fade' }], marks: [{ at: { id: 'gpu_bracket' }, text: 'منفذ الشاشة', color: C.read }], active: ['gpu'], spin: true, regs: { 'المرحلة': 'عرض' } },
      ] }) },
    hdd_read: { title: 'كيف يقرأ القرص الصلب البيانات؟', params: [], build: () => ({
      intro: 'تتبّع قراءة كتلة بيانات من القرص الصلب.', caveat: 'الذراع لا يتحرك بصرياً في هذا النموذج؛ الحركة موضّحة بالحزم والعلامات. السرعات والأحجام الحقيقية أدق بكثير.',
      steps: [
        { id: 'req', label: 'طلب القراءة', text: 'يصل أمر القراءة عبر SATA إلى بورد التحكم.', more: 'يحدد الأمر عنوان الكتلة المطلوبة على القرص.', marks: [{ at: 'hdd_pcb', text: 'أمر قراءة', color: C.gold }], active: ['hdd_pcb'], regs: { 'الأمر': 'قراءة كتلة' } },
        { id: 'spin', label: 'دوران الأطباق', text: 'يدوّر المحرك الأطباق بسرعة ثابتة.', more: 'تدور الأطباق آلاف الدورات في الدقيقة، ويتحكم بها المعالج في اللوحة.', routes: [{ pts: ['hdd_pcb', 'hdd_spindle'], color: C.power, bits: '+', label: 'طاقة المحرك' }], active: ['hdd_spindle', 'hdd_platters'], spin: true, regs: { 'الأطباق': 'تدور' } },
        { id: 'seek', label: 'تحريك الذراع', text: 'الملف الصوتي يحرّك الذراع فتصل الرؤوس إلى المسار المطلوب.', more: 'تيار في الملف يتفاعل مع المغناطيس فيحرّك الذراع بدقة ميكرونية.', routes: [{ pts: ['hdd_pcb', 'hdd_magnet', 'hdd_arm'], color: C.ctrl, bits: '+', label: 'تحكم الذراع' }], marks: [{ at: 'hdd_head', text: 'الرأس فوق المسار', color: C.gold }], active: ['hdd_magnet', 'hdd_arm', 'hdd_head'], spin: true, regs: { 'الذراع': 'عند المسار' } },
        { id: 'read', label: 'قراءة المغنطة', text: 'يقرأ الرأس اتجاه المغنطة فتظهر البتات.', more: 'يطفو الرأس فوق الطبق على وسادة هوائية ويستشعر اتجاه كل منطقة ممغنطة: شمال/جنوب = 0/1.', routes: [{ pts: ['hdd_platters', 'hdd_head'], color: C.data, bits: '10110010', label: 'بتات من الطبق' }], active: ['hdd_head', 'hdd_platters'], spin: true, regs: { 'البتات': '10110010' } },
        { id: 'out', label: 'إلى الحاسوب', text: 'تنتقل الكتلة إلى بورد التحكم ثم تخرج عبر SATA.', more: 'يصحح المعالج الأخطاء ويحفظ الكتلة في ذاكرة مؤقتة ثم يرسلها إلى الحاسوب.', routes: [{ pts: ['hdd_head', 'hdd_arm', 'hdd_pcb'], color: C.read, bits: '10110010', label: 'نحو بورد التحكم' }], marks: [{ at: 'hdd_pcb', text: 'إلى SATA', color: C.read }], active: ['hdd_pcb'], spin: true, regs: { 'الحالة': 'اكتملت القراءة' } },
      ] }) },
    ssd_rw: { title: 'كيف يكتب SSD البيانات؟', params: [], build: () => ({
      intro: 'تتبّع كتابة وقراءة بيانات في قرص الحالة الصلبة.', caveat: 'مبسّط: SSD الحقيقي يوزع الكتابة على عشرات القنوات والشرائح ويستخدم تصحيح أخطاء ثقيلاً. الأقراص M.2 تستخدم PCIe لا SATA.',
      steps: [
        { id: 'in', label: 'وصول البيانات', text: 'تصل البيانات عبر موصل SATA إلى المتحكم.', more: 'ينقل SATA البيانات تسلسلياً بإشارات تفاضلية سريعة.', routes: [{ pts: ['ssd_sata', 'ssd_controller'], color: C.data, bits: '10110010', label: 'SATA' }], active: ['ssd_sata', 'ssd_controller'], regs: { 'المرحلة': 'استقبال' } },
        { id: 'map', label: 'جدول العناوين', text: 'المتحكم يستشير ذاكرة DRAM ليعرف أين يضع البيانات.', more: 'جدول الترجمة يربط العنوان المنطقي بموضع الخلية الفعلي ويوزع التآكل بالتساوي.', routes: [{ pts: ['ssd_controller', 'ssd_dram'], color: C.addr, bits: '1010', label: 'جدول الترجمة' }], active: ['ssd_controller', 'ssd_dram'], regs: { 'المرحلة': 'اختيار الخلية' } },
        { id: 'write', label: 'الكتابة المتوازية', text: 'يوزّع المتحكم البيانات على شرائح NAND بالتوازي.', more: 'شحنة تُحبَس في بوابة الخلية: شحنة = 0 وغيابها = 1 (حسب النوع). التوازي يضاعف السرعة.', routes: [{ pts: ['ssd_controller', chip('ssd_nand', [0.2, 0.5, 0.5])], color: C.data, bits: '1011', label: 'قناة 1' }, { pts: ['ssd_controller', chip('ssd_nand', [0.8, 0.5, 0.5])], color: C.data, bits: '0010', label: 'قناة 2', shift: 3 }], marks: [{ at: 'ssd_nand', text: 'شحنة محبوسة', color: C.gold }], active: ['ssd_controller', 'ssd_nand'], regs: { 'المرحلة': 'برمجة الخلايا' } },
        { id: 'read', label: 'القراءة', text: 'عند القراءة يقيس المتحكم مستوى الشحنة فيستعيد البتات.', more: 'تقاس عتبة الجهد للخلية ثم تُصحَّح الأخطاء بحسابات إضافية.', routes: [{ pts: [chip('ssd_nand', [0.5, 0.5, 0.5]), 'ssd_controller', 'ssd_sata'], color: C.read, bits: '10110010', label: 'قراءة' }], active: ['ssd_nand', 'ssd_controller'], regs: { 'المرحلة': 'قراءة وتصحيح' } },
      ] }) },
    psu_conv: { title: 'كيف يحوّل المجهز الكهرباء؟', params: [], build: () => ({
      intro: 'تتبّع التيار داخل المجهز من المدخل حتى الكيبلات.', caveat: 'مخطط مبسّط للتبديل (SMPS): توجد داخل المجهز دوائر حماية وتصحيح معامل القدرة وتغذية راجعة لم تُرسم.',
      steps: [
        { id: 'in', label: 'المدخل', text: 'تدخل كهرباء الجدار 220 فولت متناوبة من المدخل.', more: 'يمرّ التيار أولاً بمرشح يخفف التشويش.', routes: [{ pts: ['psu_inlet', 'psu_pcb'], color: C.power, bits: '~', label: '220V ~' }], active: ['psu_inlet'], spin: true, regs: { 'الجهد': '220V ~' } },
        { id: 'rect', label: 'التقويم', text: 'يقوّم المقوّم التيار إلى مستمر عالٍ وتنعّمه المكثفات.', more: 'جسر من الصمامات يحوّل المتناوب إلى نبضات موجبة والمكثفات الكبيرة تسوّيها.', routes: [{ pts: ['psu_pcb', 'psu_caps'], color: C.power, bits: '+', label: '~310V مستمر' }], active: ['psu_pcb', 'psu_caps'], spin: true, regs: { 'الجهد': '~310V DC' } },
        { id: 'sw', label: 'التقطيع', text: 'ترانزستورات التبديل تقطّع التيار بتردد عالٍ نحو المحوّل.', more: 'القطع السريع يسمح بمحوّل صغير الحجم وعالي الكفاءة.', routes: [{ pts: ['psu_caps', 'psu_heatsink', 'psu_transformer'], color: C.ctrl, bits: '~', label: 'تردد عالٍ' }], active: ['psu_heatsink', 'psu_transformer'], spin: true, regs: { 'التردد': 'عشرات kHz' } },
        { id: 'xf', label: 'خفض الجهد', text: 'يخفض المحوّل الجهد ويعزل الخرج عن الشبكة.', more: 'نسبة اللفات بين الملفين تحدد الجهد الجديد.', marks: [{ at: 'psu_transformer', text: 'خفض الجهد', color: C.gold }], active: ['psu_transformer'], spin: true, regs: { 'الجهد': 'منخفض وعالي التيار' } },
        { id: 'out', label: 'الخرج', text: 'التقويم والتنعيم يعطيان 12 و5 و3.3 فولت إلى الكيبلات.', more: 'تحمل الكيبلات الجهود: الأصفر 12، الأحمر 5، البرتقالي 3.3.', routes: [{ pts: ['psu_transformer', 'psu_pcb', 'psu_cables'], color: C.power, bits: '+', label: '12V · 5V · 3.3V' }], active: ['psu_cables'], spin: true, regs: { 'الخرج': '12 / 5 / 3.3 V DC' } },
      ] }) },
    cooler_heat: { title: 'كيف يُبرَّد المعالج؟', params: [], build: () => ({
      intro: 'تتبّع الحرارة من المعالج حتى الهواء.', caveat: 'مبسّط: الأنابيب الحرارية والمعجون ودرجات الحرارة الحقيقية لم تُنمذج بدقة.',
      steps: [
        { id: 'gen', label: 'توليد الحرارة', text: 'المعالج يولّد حرارة بسبب مرور التيار في ترانزستوراته.', more: 'كل عملية حسابية تحرك شحنات وتولّد حرارة.', marks: [{ at: 'cooler_base', text: 'حرارة المعالج', color: C.heat }], active: ['cooler_base'], regs: { 'الحرارة': 'تتولد' } },
        { id: 'base', label: 'القاعدة', text: 'تمتص قاعدة المبرّد الحرارة عبر المعجون الحراري.', more: 'المعجون يملأ الفراغات المجهرية ويحسّن انتقال الحرارة.', routes: [{ pts: [{ id: 'cooler_base', d: [0, -0.25, 0] }, 'cooler_base'], color: C.heat, bits: '~', label: 'تنتقل للقاعدة' }], active: ['cooler_base'], regs: { 'الحرارة': 'في القاعدة' } },
        { id: 'fins', label: 'الزعانف', text: 'تنتشر الحرارة في الزعانف ذات المساحة الكبيرة.', more: 'مساحة السطح الكبيرة تسمح بتسليم حرارة أكبر إلى الهواء.', routes: [{ pts: ['cooler_base', 'cooler_fins'], color: C.heat, bits: '~', label: 'إلى الزعانف' }], active: ['cooler_fins'], regs: { 'الحرارة': 'تنتشر' } },
        { id: 'fan', label: 'المروحة', text: 'تدفع المروحة الهواء بين الزعانف فيحمل الحرارة بعيداً.', more: 'الحمل القسري يبرّد أفضل بكثير من الهواء الساكن.', routes: [{ pts: [{ id: 'cooler_fan', d: [0, 0.4, 0] }, 'cooler_fins'], color: C.cool, bits: '~', label: 'هواء بارد' }, { pts: ['cooler_fins', { id: 'cooler_fins', d: [0.6, 0.1, 0] }], color: C.heat, bits: '~', label: 'هواء ساخن', shift: 3 }], active: ['cooler_fan', 'cooler_fins'], spin: true, regs: { 'المروحة': 'تدور' } },
      ] }) },
    mb_buses: { title: 'مسارات البيانات على اللوحة الأم', params: [], build: () => ({
      intro: 'تتبّع المسارات التي تربط المعالج بالذاكرة وبقية الأجهزة.', caveat: 'في المعالجات الحديثة ينتقل متحكم الذاكرة وبعض مسارات PCIe إلى المعالج نفسه؛ التمثيل هنا يوافق التصميم الكلاسيكي بمجموعة الرقائق.',
      steps: [
        { id: 'fsb', label: 'المعالج ⇄ الجسر', text: 'ناقل سريع يربط المقبس بمجموعة الرقائق.', more: 'يحمل كل ما يطلبه المعالج من الذاكرة والأجهزة.', routes: [{ pts: ['mb_socket', 'mb_chipset'], color: C.data, bits: '1011', label: 'المعالج ⇄ الجسر' }], active: ['mb_socket', 'mb_chipset'], regs: { 'الناقل': 'المعالج ↔ الجسر' } },
        { id: 'mem', label: 'الجسر ⇄ الذاكرة', text: 'ناقل الذاكرة يربط الجسر بشقوق الذاكرة.', more: 'عرضه ينعكس على سرعة الوصول إلى الذاكرة.', routes: [{ pts: ['mb_chipset', 'mb_dimm'], color: C.addr, bits: '1010', label: 'ناقل الذاكرة' }], active: ['mb_chipset', 'mb_dimm'], regs: { 'الناقل': 'الجسر ↔ الذاكرة' } },
        { id: 'pcie', label: 'التوسعة', text: 'ممرات PCIe تربط الجسر بشقوق التوسعة (كرت الشاشة).', more: 'ممرات تسلسلية سريعة في الاتجاهين.', routes: [{ pts: ['mb_chipset', 'mb_pcie'], color: C.read, bits: '1101', label: 'PCIe' }], active: ['mb_chipset', 'mb_pcie'], regs: { 'الناقل': 'PCIe' } },
        { id: 'sata', label: 'الأقراص', text: 'منافذ SATA تربط الجسر بالأقراص.', more: 'تنقل بيانات القرص تسلسلياً.', routes: [{ pts: ['mb_chipset', 'mb_sata'], color: C.ctrl, bits: '1001', label: 'SATA' }], active: ['mb_chipset', 'mb_sata'], regs: { 'الناقل': 'SATA' } },
      ] }) },
  };

  L.SceneSims = {
    DEFS, C, bin, hex,
    paramsOf(id) { return (DEFS[id] && DEFS[id].params) || []; },
    defaults(id) { const o = {}; this.paramsOf(id).forEach((p) => (o[p.id] = p.def)); return o; },
    build(id, params) { const d = DEFS[id]; if (!d) throw new Error('simulation غير معروفة: ' + id); const p = Object.assign(this.defaults(id), params || {}); const b = d.build(p); b.params = p; b.title = d.title; return b; },
    memSteps,
  };
})(typeof window !== 'undefined' ? window : globalThis);
