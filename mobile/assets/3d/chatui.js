/* Chat UI shared by the lab's floating assistant and the study assistant tab (web preview + Flutter WebView).
   - messenger-style bubbles (RTL aware), typing indicator, smooth arrival, long answers / lists / code blocks
   - conversation history per student: list, open and continue, new, delete (with an in-page confirmation)
   - persistence goes through a store adapter (localStore here; Supabase-backed adapters implement the same async interface)
   Store interface (all async):
     list(kind) -> [{id,kind,title,updated,count,scope}]      get(id) -> {id,kind,title,scope,messages:[{id,role,text,ts,meta}]} | null
     create({kind,title,scope}) -> {id,...}                   append(id,[msg]) -> void     rename(id,title)     remove(id)
   ask(req) -> string | {text, meta}   req = {text, history:[{role,content}], convId, ctx, onText(partial), assistantCount}
   meta (optional) = {understood, label, sources:[{title,url}], cites:[string], basis:'book'|'other_book'|'external'|'general', actions:[{id,label}]}   */
(function (g) {
  const L = (g.Learn3D = g.Learn3D || {});
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const AR = '٠١٢٣٤٥٦٧٨٩';
  const hhmm = (t) => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const dayLabel = (t) => { const d = new Date(t), n = new Date(); const same = d.toDateString() === n.toDateString(); const y = new Date(n - 864e5).toDateString() === d.toDateString(); return same ? 'اليوم' : y ? 'أمس' : d.toLocaleDateString('ar-IQ', { day: 'numeric', month: 'short' }); };

  /* ---------- small markdown: paragraphs, lists, headings, **bold**, `code`, ``` fenced code ``` (always LTR) ---------- */
  function md(src) {
    const parts = String(src || '').split(/```/); let out = '';
    parts.forEach((seg, i) => {
      if (i % 2) { const m = seg.replace(/^[a-zA-Z0-9+#_-]*\n/, ''); out += `<div class="cu-code"><button class="cu-copy" type="button" aria-label="نسخ الكود">نسخ</button><pre dir="ltr"><code>${esc(m.replace(/\n$/, ''))}</code></pre></div>`; return; }
      const inl = (t) => esc(t).replace(/`([^`]+)`/g, '<code dir="ltr">$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
      let list = null, buf = [];
      const flushP = () => { if (buf.length) { out += '<p>' + buf.map(inl).join('<br>') + '</p>'; buf = []; } };
      const flushL = () => { if (list) { out += `<${list.t}>` + list.items.map((x) => '<li>' + inl(x) + '</li>').join('') + `</${list.t}>`; list = null; } };
      seg.split('\n').forEach((ln) => {
        const t = ln.trim(); let m;
        if (!t) { flushP(); flushL(); return; }
        if ((m = /^[-*•]\s+(.*)$/.exec(t))) { flushP(); if (!list || list.t !== 'ul') { flushL(); list = { t: 'ul', items: [] }; } list.items.push(m[1]); return; }
        if ((m = /^(\d+|[٠-٩]+)[.)\-]\s+(.*)$/.exec(t))) { flushP(); if (!list || list.t !== 'ol') { flushL(); list = { t: 'ol', items: [] }; } list.items.push(m[2]); return; }
        if ((m = /^#{1,4}\s+(.*)$/.exec(t))) { flushP(); flushL(); out += '<h5>' + inl(m[1]) + '</h5>'; return; }
        flushL(); buf.push(t);
      });
      flushP(); flushL();
    });
    return out;
  }

  /* friendly default portrait of the assistant (inline SVG, no external image) */
  function avatarSVG(size, id) {
    const k = 'cuav' + (id || '');
    return `<svg class="cu-face" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true"><defs><linearGradient id="${k}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset="1" stop-color="#7c3aed"/></linearGradient></defs><circle cx="32" cy="32" r="31" fill="url(#${k}g)"/><circle cx="32" cy="34" r="19" fill="#f4f8ff"/><rect x="19" y="26" width="26" height="11" rx="5.5" fill="#0b1a33"/><circle cx="26.5" cy="31.5" r="2.6" fill="#22d3ee"/><circle cx="37.5" cy="31.5" r="2.6" fill="#22d3ee"/><path d="M25.5 41.5q6.5 5 13 0" fill="none" stroke="#0b1a33" stroke-width="2.4" stroke-linecap="round"/><path d="M14 22l18-9 18 9-18 8z" fill="#0b1a33"/><path d="M50 22v8" stroke="#ffd166" stroke-width="2" stroke-linecap="round"/><circle cx="50" cy="31.5" r="2" fill="#ffd166"/></svg>`;
  }

  /* ---------- local store (per student key). Same async interface as the remote one. ---------- */
  function localStore(userKey) {
    const K = 'cl.chat.v1.' + String(userKey || 'guest');
    /* the parsed store is kept in memory and re-parsed only when the stored text really changed (another tab / another store instance), so a send or a list no longer parses every chat of the student */
    let lastRaw = null, lastDoc = null;
    const read = () => { try { const raw = localStorage.getItem(K); if (raw === lastRaw && lastDoc) return lastDoc; const j = JSON.parse(raw || 'null'); lastDoc = j && Array.isArray(j.c) ? j : { c: [] }; lastRaw = raw; return lastDoc; } catch (_) { lastRaw = null; lastDoc = null; return { c: [] }; } };
    const write = (d) => { try { d.c.sort((a, b) => b.updated - a.updated); d.c = d.c.slice(0, 80); d.c.forEach((c) => { if (c.messages.length > 240) c.messages = c.messages.slice(-240); }); const raw = JSON.stringify(d); localStorage.setItem(K, raw); lastRaw = raw; lastDoc = d; return true; } catch (_) { lastRaw = null; lastDoc = null; return false; } };
    return {
      key: K, async list(kind) { return read().c.filter((c) => !kind || c.kind === kind).map((c) => ({ id: c.id, kind: c.kind, title: c.title, updated: c.updated, count: c.messages.length, scope: c.scope || null })); },
      async get(id) { return read().c.find((c) => c.id === id) || null; },
      async create(o) { const d = read(), c = { id: uid(), kind: o.kind, title: o.title || 'محادثة جديدة', scope: o.scope || null, created: Date.now(), updated: Date.now(), messages: [] }; d.c.unshift(c); write(d); return { id: c.id, kind: c.kind, title: c.title, scope: c.scope }; },
      async append(id, msgs) { const d = read(), c = d.c.find((x) => x.id === id); if (!c) return; msgs.forEach((m) => c.messages.push(m)); c.updated = Date.now(); write(d); },
      async rename(id, title) { const d = read(), c = d.c.find((x) => x.id === id); if (c) { c.title = title; write(d); } },
      async remove(id) { const d = read(); d.c = d.c.filter((x) => x.id !== id); write(d); },
    };
  }

  /* ---------- the chat component ---------- */
  function create(o) {
    const root = o.container, kind = o.kind || 'tech', store = o.store || localStore('guest');
    const S = { conv: null, msgs: [], busy: false, histOpen: false, confirm: null, scope: o.scope || null, win: 60 };
    const name = () => { try { return (o.studentName && o.studentName()) || ''; } catch (_) { return ''; } };
    root.classList.add('cu'); if (o.compact) root.classList.add('compact');
    root.innerHTML = `<div class="cu-head"><span class="cu-avw">${avatarSVG(34, kind)}</span><div class="cu-ti"><b>${esc(o.title || 'المساعد')}</b><small>${esc(o.subtitle || '')}</small></div>
      <div class="cu-hb">${o.headExtra || ''}<button type="button" class="cu-ib" data-a="hist" aria-label="سجل المحادثات" title="سجل المحادثات"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 7v5l3 2"/><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3.5 4v4.5H8"/></svg></button>
      <button type="button" class="cu-ib" data-a="new" aria-label="محادثة جديدة" title="محادثة جديدة"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg></button>
      ${o.onClose ? '<button type="button" class="cu-ib" data-a="close" aria-label="إغلاق" title="إغلاق"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' : ''}</div></div>
      <div class="cu-ctx" hidden></div>
      <div class="cu-body"><div class="cu-log" role="log" aria-live="polite" aria-relevant="additions"></div><div class="cu-hist" hidden></div></div>
      <div class="cu-sug" hidden></div>
      <form class="cu-form" autocomplete="off"><textarea rows="1" maxlength="1000" placeholder="${esc(o.placeholder || 'اكتب سؤالك…')}" aria-label="رسالتك" enterkeyhint="send"></textarea><button type="submit" class="cu-send" aria-label="إرسال"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11.5L21 3l-6.5 18-3-7.5z"/><path d="M11.5 13.5L21 3"/></svg></button></form>`;
    const $ = (s) => root.querySelector(s), log = $('.cu-log'), ta = $('.cu-form textarea');

    const rowHtml = (m, i, arr) => {
      const prev = arr[i - 1], sep = !prev || new Date(prev.ts).toDateString() !== new Date(m.ts).toDateString() ? `<div class="cu-day">${esc(dayLabel(m.ts))}</div>` : '';
      return sep + bubble(m);
    };
    function metaHtml(m) {
      const x = m.meta || {}; let h = '';
      if (x.understood) h += `<div class="cu-und">↳ فهمتُ سؤالك: «${esc(x.understood)}»</div>`;
      if (x.label) h += `<div class="cu-lab ${esc(x.basis || '')}">${esc(x.label)}</div>`;
      return h;
    }
    function srcHtml(m) {
      const x = m.meta || {}; let h = '';
      if (x.cites && x.cites.length) h += `<div class="cu-src book"><b>📖 من الكتاب</b>${x.cites.map((c) => `<span class="cu-chip">${esc(c)}</span>`).join('')}</div>`;
      if (x.sources && x.sources.length) h += `<div class="cu-src ext"><b>🔗 مصدر خارجي</b>${x.sources.map((s) => `<a class="cu-chip" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title || s.url)}</a>`).join('')}</div>`;
      return h;
    }
    function bubble(m, extraCls) {
      const me = m.role === 'user';
      return `<div class="cu-row ${me ? 'me' : 'ai'} ${extraCls || ''}" data-id="${esc(m.id)}">${me ? '' : `<span class="cu-avs">${avatarSVG(26, 's' + kind)}</span>`}<div class="cu-b ${m.err ? 'err' : ''}">${me ? '' : metaHtml(m)}<div class="cu-tx" ${me ? 'dir="auto"' : ''}>${me ? md(m.text) : md(m.text)}</div>${me ? '' : srcHtml(m)}<time>${esc(hhmm(m.ts))}</time>${m.err ? '<button type="button" class="cu-retry" data-a="retry">إعادة المحاولة</button>' : ''}</div></div>`;
    }
    function scrollEnd(smooth) { try { log.scrollTo({ top: log.scrollHeight, behavior: smooth ? 'smooth' : 'auto' }); } catch (_) { log.scrollTop = log.scrollHeight; } }
    function renderLog(keepFrom) {
      if (!S.msgs.length) { const n = name(); log.innerHTML = `<div class="cu-empty">${avatarSVG(54, 'e' + kind)}<h4>${esc(o.greeting ? o.greeting(n) : (n ? 'أهلاً ' + n + '!' : 'أهلاً بك!'))}</h4><p>${esc(o.intro || 'اسألني أي سؤال وسأشرحه لك خطوة بخطوة.')}</p></div>`; }
      else { /* only the latest window of a long chat is drawn; older messages load on demand (keeps opening a 200-message chat instant) */ const extra = Math.max(0, S.msgs.length - S.win), arr = extra ? S.msgs.slice(-S.win) : S.msgs; log.innerHTML = (extra ? `<button type="button" class="cu-older" data-a="older">عرض الرسائل الأقدم (${extra})</button>` : '') + arr.map(rowHtml).join(''); }
      renderSug(); if (keepFrom != null) log.scrollTop = log.scrollHeight - keepFrom; else scrollEnd(false);
    }
    function renderSug() {
      const el = $('.cu-sug'); let list = []; try { list = (typeof o.suggestions === 'function' ? o.suggestions(S) : o.suggestions) || []; } catch (_) { }
      if (!list.length || S.busy) { el.hidden = true; el.innerHTML = ''; return; }
      el.hidden = false; el.innerHTML = list.slice(0, 6).map((t) => `<button type="button" class="cu-sg" data-q="${esc(t)}">${esc(t)}</button>`).join('');
    }
    function renderCtx() { const c = $('.cu-ctx'); let t = ''; try { t = o.contextChip ? o.contextChip() : ''; } catch (_) { } if (t) { c.hidden = false; c.innerHTML = t; } else { c.hidden = true; c.innerHTML = ''; } }

    function typing(on) {
      const ex = log.querySelector('.cu-row.typing'); if (ex) ex.remove();
      if (!on) return null;
      log.insertAdjacentHTML('beforeend', `<div class="cu-row ai typing in"><span class="cu-avs">${avatarSVG(26, 't' + kind)}</span><div class="cu-b"><div class="cu-dots" aria-label="المساعد يكتب"><i></i><i></i><i></i></div></div></div>`);
      scrollEnd(true); return log.querySelector('.cu-row.typing');
    }
    /* context management: only the recent turns travel with each question (the whole stored conversation is never re-sent); in a long chat the first question stays as the topic anchor */
    const turns = () => { const all = S.msgs.filter((m) => !m.err).map((m) => ({ role: m.role, content: String(m.text).slice(0, 1200) })); if (all.length <= 8) return all; const first = all.find((m) => m.role === 'user'); let tail = all.slice(-8); if (tail[0].role === 'assistant') tail = tail.slice(1); if (first && tail.length && !tail.includes(first)) tail[0] = { role: 'user', content: '(بدأت هذه المحادثة بسؤال: «' + first.content.slice(0, 160) + '») ' + tail[0].content }; return tail; };
    async function ensureConv(firstText) {
      if (S.conv) return S.conv;
      const c = await store.create({ kind, title: String(firstText || 'محادثة جديدة').replace(/\s+/g, ' ').slice(0, 48), scope: S.scope });
      S.conv = c; return c;
    }
    async function send(text, retry) {
      text = String(text || '').trim(); if (!text || S.busy) return;
      S.busy = true; $('.cu-send').disabled = true; renderSug();
      const hist = turns();
      let conv; try { conv = await ensureConv(text); } catch (_) { conv = { id: null }; }
      const first = !S.msgs.length;
      const um = { id: uid(), role: 'user', text, ts: Date.now() };
      if (!retry) { S.msgs.push(um); if (first) log.innerHTML = ''; log.insertAdjacentHTML('beforeend', rowHtml(um, S.msgs.length - 1, S.msgs).replace('cu-row me', 'cu-row me in')); }
      scrollEnd(true); await new Promise((r) => setTimeout(r, 120));
      const tp = typing(true); let live = null, pendT = null, pendRaf = 0; /* streamed text is drawn at most once per frame */
      let out, err = false;
      try {
        out = await o.ask({ text, history: hist, convId: conv && conv.id, ctx: o.getContext ? o.getContext() : null, assistantCount: S.msgs.filter((m) => m.role === 'assistant').length, onText: (t) => { if (!t) return; if (!live) { typing(false); log.insertAdjacentHTML('beforeend', bubble({ id: 'live', role: 'assistant', text: t, ts: Date.now() }, 'in')); live = log.querySelector('.cu-row[data-id="live"] .cu-tx'); } if (live) { pendT = t; if (!pendRaf) pendRaf = requestAnimationFrame(() => { pendRaf = 0; if (live && pendT != null) { live.innerHTML = md(pendT); scrollEnd(false); } }); } } });
      } catch (e) { err = true; out = { text: e && e.code === 'not_granted' ? 'لم تُمنح صلاحية المعلّم الذكي.' : e && e.code === 'rate_limited' ? 'طلبات كثيرة الآن، انتظر قليلاً ثم أعد المحاولة.' : 'تعذّر الحصول على إجابة الآن. تحقّق من الاتصال وأعد المحاولة.' }; }
      if (pendRaf) { cancelAnimationFrame(pendRaf); pendRaf = 0; } typing(false); const lv = log.querySelector('.cu-row[data-id="live"]'); if (lv) lv.remove();
      const res = typeof out === 'string' ? { text: out } : (out || { text: '' });
      const am = { id: uid(), role: 'assistant', text: res.text || 'لم يصل رد.', ts: Date.now(), meta: res.meta || null, err: err || !res.text };
      if (am.err) { S.msgs = S.msgs.filter((m) => m.id !== um.id); S.lastFailed = text; S.msgs.push(um); }
      S.msgs.push(am); log.insertAdjacentHTML('beforeend', bubble(am, 'in')); scrollEnd(true);
      if (!am.err) { try { await store.append(conv.id, [um, am]); } catch (_) { } S.lastFailed = null; }
      else { try { await store.append(conv.id, [um]); } catch (_) { } }
      if (o.afterAnswer && !am.err) { try { o.afterAnswer(am, log.querySelector('.cu-row.ai:last-child .cu-b')); } catch (_) { } }
      S.busy = false; $('.cu-send').disabled = false; renderSug(); if (o.onSent) o.onSent(am);
    }
    async function open(id) {
      const c = await store.get(id); if (!c) return false;
      S.conv = { id: c.id, kind: c.kind, title: c.title, scope: c.scope }; S.msgs = c.messages.slice(); S.win = 60; S.scope = c.scope || S.scope; S.histOpen = false; renderHist(); renderLog(); if (o.onOpenConversation) o.onOpenConversation(c); return true;
    }
    function newChat() { S.conv = null; S.msgs = []; S.win = 60; S.histOpen = false; S.confirm = null; renderHist(); renderLog(); renderCtx(); ta.focus && ta.focus(); }
    async function renderHist() {
      const h = $('.cu-hist'); h.hidden = !S.histOpen; log.hidden = S.histOpen; $('.cu-form').hidden = S.histOpen; $('.cu-sug').hidden = S.histOpen || $('.cu-sug').hidden; if (!S.histOpen) return;
      const items = await store.list(kind);
      h.innerHTML = `<div class="cu-hh"><b>المحادثات السابقة</b><button type="button" class="cu-newb" data-a="new">＋ محادثة جديدة</button></div>` + (items.length ? `<div class="cu-hl">${items.map((c) => `<div class="cu-hi ${S.conv && S.conv.id === c.id ? 'cur' : ''}" data-id="${esc(c.id)}">${S.confirm === c.id ? `<div class="cu-conf"><span>حذف «${esc(c.title)}» نهائياً؟</span><button type="button" class="cu-del2" data-a="delyes" data-id="${esc(c.id)}">حذف</button><button type="button" class="cu-no" data-a="delno">إلغاء</button></div>` : `<button type="button" class="cu-open" data-a="open" data-id="${esc(c.id)}"><b>${esc(c.title)}</b><small>${esc(dayLabel(c.updated))} ${esc(hhmm(c.updated))} · ${c.count} رسالة${c.scope && c.scope.label ? ' · ' + esc(c.scope.label) : ''}</small></button><button type="button" class="cu-del" data-a="del" data-id="${esc(c.id)}" aria-label="حذف المحادثة"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button>`}</div>`).join('')}</div>` : '<div class="cu-none">لا توجد محادثات سابقة بعد. ابدأ بسؤال وسيُحفظ هنا تلقائياً.</div>');
    }
    root.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-a],[data-q]'); if (!b) return;
      if (b.dataset.q) { send(b.dataset.q); return; }
      const a = b.dataset.a;
      if (a === 'hist') { S.histOpen = !S.histOpen; S.confirm = null; renderHist(); if (!S.histOpen) renderLog(); }
      else if (a === 'new') newChat();
      else if (a === 'older') { const h = log.scrollHeight; S.win += 60; renderLog(h); }
      else if (a === 'close') { if (o.onClose) o.onClose(); }
      else if (a === 'open') open(b.dataset.id);
      else if (a === 'del') { S.confirm = b.dataset.id; renderHist(); }
      else if (a === 'delno') { S.confirm = null; renderHist(); }
      else if (a === 'delyes') { const id = b.dataset.id; await store.remove(id); S.confirm = null; if (S.conv && S.conv.id === id) { S.conv = null; S.msgs = []; } renderHist(); if (o.onDeleted) o.onDeleted(id); }
      else if (a === 'retry') { const t = S.lastFailed; if (t) { S.msgs = S.msgs.filter((m) => !m.err); const lastU = S.msgs[S.msgs.length - 1]; if (lastU && lastU.role === 'user' && lastU.text === t) S.msgs.pop(); renderLog(); send(t); } }
      if (b.classList.contains('cu-copy')) { const code = b.parentElement.querySelector('code'); try { navigator.clipboard.writeText(code.textContent).then(() => { b.textContent = 'تم النسخ'; setTimeout(() => (b.textContent = 'نسخ'), 1400); }, () => { b.textContent = 'تعذّر'; }); } catch (_) { b.textContent = 'تعذّر'; } }
    });
    root.querySelectorAll('.cu-copy').forEach(() => { });
    root.addEventListener('click', (e) => { const b = e.target.closest('.cu-copy'); if (!b) return; const code = b.parentElement.querySelector('code'); try { navigator.clipboard.writeText(code.textContent).then(() => { b.textContent = 'تم النسخ'; setTimeout(() => (b.textContent = 'نسخ'), 1400); }, () => { b.textContent = 'تعذّر'; }); } catch (_) { b.textContent = 'تعذّر'; } });
    $('.cu-form').addEventListener('submit', (e) => { e.preventDefault(); const t = ta.value; ta.value = ''; fit(); send(t); });
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('.cu-form').requestSubmit(); } });
    const fit = () => { ta.style.height = 'auto'; ta.style.height = Math.min(110, ta.scrollHeight) + 'px'; };
    ta.addEventListener('input', fit);

    /* start with the most recent conversation of this kind (so the student never loses context), unless told otherwise */
    async function start(opts) {
      opts = opts || {};
      try { const l = await store.list(kind); const pick = opts.fresh ? null : (opts.id ? l.find((c) => c.id === opts.id) : (o.resumeLatest === false ? null : l[0])); if (pick) await open(pick.id); else newChat(); } catch (_) { newChat(); }
      renderCtx();
    }
    if (o.autostart === false) { renderLog(); renderCtx(); } else start();
    return { el: root, send, open, newChat, start, refreshCtx: renderCtx, renderLog, scrollEnd, state: S, setScope(s) { S.scope = s; }, focus() { ta.focus(); }, get busy() { return S.busy; }, get convId() { return S.conv && S.conv.id; }, messages: () => S.msgs.slice(), addActionsToLast(html) { const b = log.querySelector('.cu-row.ai:last-child .cu-b'); if (b) b.insertAdjacentHTML('beforeend', html); } };
  }

  /* ---------- remote store: the same async interface, backed by a host (Flutter -> Supabase ai_conversations / ai_messages, RLS = own rows only) ---------- */
  function remoteStore(call) {
    return {
      key: 'remote',
      async list(kind) { return (await call('list', { kind })) || []; },
      async get(id) { return call('get', { id }); },
      async create(o) { return call('create', { kind: o.kind, title: o.title, scope: o.scope || null }); },
      async append() { /* the Edge Function persists both turns of every exchange itself (saveTurn) so history can never diverge from what the model saw */ },
      async rename(id, title) { return call('rename', { id, title }); },
      async remove(id) { return call('remove', { id }); },
    };
  }

  L.Chat = { create, localStore, remoteStore, md, avatarSVG };
  L.css = (L.css || '') + `
.cu{display:flex;flex-direction:column;min-height:0;background:var(--surface,#0e1a2e);border:1px solid var(--line,rgba(76,201,255,.2));border-radius:18px;overflow:hidden;color:var(--fg,#e6f1ff);font-size:14px}
.cu-head{display:flex;align-items:center;gap:10px;padding:10px 12px;background:linear-gradient(180deg,rgba(34,211,238,.1),transparent);border-bottom:1px solid var(--line,rgba(76,201,255,.2))}
.cu-avw{flex:none;display:grid;place-items:center;border-radius:50%;box-shadow:0 0 0 2px rgba(34,211,238,.35)}.cu-face{display:block;border-radius:50%}
.cu-ti{flex:1;min-width:0;line-height:1.35}.cu-ti b{display:block;font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cu-ti small{color:var(--muted,#8aa0bd);font-size:11.5px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cu-hb{display:flex;gap:4px;flex:none}.cu-ib{width:34px;height:34px;border-radius:11px;border:1px solid transparent;background:transparent;color:inherit;display:grid;place-items:center;cursor:pointer}.cu-ib:hover,.cu-ib:active{background:rgba(255,255,255,.08);border-color:var(--line,rgba(76,201,255,.2))}
.cu-ctx{padding:6px 12px;font-size:12px;color:var(--accent,#22d3ee);background:rgba(34,211,238,.07);border-bottom:1px solid var(--line,rgba(76,201,255,.15))}
.cu-body{position:relative;flex:1;min-height:0;display:flex;flex-direction:column}
.cu-log{flex:1;min-height:180px;max-height:var(--cu-h,420px);overflow-y:auto;overscroll-behavior:contain;padding:12px 10px 6px;display:flex;flex-direction:column;gap:8px;scroll-behavior:smooth;touch-action:pan-y}
.cu.compact .cu-log{max-height:none}
.cu-older{align-self:center;font:inherit;font-size:12px;color:var(--accent,#22d3ee);background:transparent;border:1px solid var(--accent,#22d3ee);border-radius:14px;padding:4px 14px;cursor:pointer;flex:none}
.cu-day{align-self:center;font-size:11px;color:var(--muted,#8aa0bd);background:rgba(255,255,255,.06);border-radius:10px;padding:2px 10px;margin:4px 0}
.cu-row{display:flex;gap:7px;align-items:flex-end;max-width:100%}
.cu-row.me{align-self:flex-start;flex-direction:row}.cu-row.ai{align-self:flex-end;flex-direction:row-reverse}
.cu-row.in{animation:cuIn .28s cubic-bezier(.2,.8,.2,1)}@keyframes cuIn{from{opacity:0;transform:translateY(10px) scale(.98)}to{opacity:1;transform:none}}
.cu-avs{flex:none}.cu-avs .cu-face{border-radius:50%}
.cu-b{position:relative;max-width:min(86%,520px);padding:8px 12px 6px;border-radius:16px;line-height:1.85;word-break:break-word;overflow-wrap:anywhere}
.cu-row.me .cu-b{background:linear-gradient(135deg,#0ea5c6,#2563eb);color:#fff;border-end-start-radius:5px}
.cu-row.ai .cu-b{background:var(--surface2,#16253d);border:1px solid var(--line,rgba(76,201,255,.18));border-end-end-radius:5px}
.cu-b.err{border-color:#fb7185;color:#fecdd3}
.cu-tx p{margin:0 0 6px}.cu-tx p:last-child{margin-bottom:2px}.cu-tx ul,.cu-tx ol{margin:4px 0 6px;padding-inline-start:20px}.cu-tx li{margin:2px 0}.cu-tx h5{margin:6px 0 3px;font-size:14px;color:var(--accent,#22d3ee)}
.cu-tx code{background:rgba(255,255,255,.1);border-radius:6px;padding:0 5px;font-size:12.5px}
.cu-code{position:relative;margin:6px 0;border-radius:10px;background:#071121;border:1px solid rgba(76,201,255,.2);overflow:hidden}.cu-code pre{margin:0;padding:10px 12px;overflow-x:auto;font-size:12.5px;line-height:1.6;text-align:left}.cu-code code{background:none;padding:0}
.cu-copy{position:absolute;top:4px;inset-inline-end:4px;font:inherit;font-size:11px;border:1px solid rgba(76,201,255,.3);background:rgba(7,17,33,.9);color:#cfe9ff;border-radius:8px;padding:1px 8px;cursor:pointer;z-index:1}
.cu-b time{display:block;font-size:10.5px;opacity:.6;margin-top:1px;text-align:end}
.cu-und{font-size:11.5px;opacity:.75;font-style:italic;margin-bottom:3px}
.cu-lab{font-size:12px;line-height:1.7;margin:0 0 6px;padding:5px 9px;border-radius:9px;background:rgba(251,191,36,.12);border-inline-start:3px solid #fbbf24;color:#ffe9a8}.cu-lab.other_book{background:rgba(34,211,238,.1);border-color:#22d3ee;color:#bdf3fb}.cu-lab.external{background:rgba(139,92,246,.14);border-color:#a78bfa;color:#e0d4ff}
.cu-src{margin-top:6px;display:flex;flex-wrap:wrap;gap:5px;align-items:center;font-size:11.5px}.cu-src b{width:100%;font-size:11.5px;color:var(--muted,#9db3d0)}
.cu-chip{display:inline-block;font-size:11.5px;line-height:1.5;border-radius:12px;padding:2px 9px;background:rgba(34,211,238,.1);border:1px solid rgba(34,211,238,.3);color:inherit;text-decoration:none}a.cu-chip{color:#bdf3fb;text-decoration:underline}
.cu-retry{font:inherit;font-size:12px;margin-top:4px;border:1px solid #fb7185;color:#fecdd3;background:transparent;border-radius:10px;padding:2px 12px;cursor:pointer}
.cu-dots{display:flex;gap:5px;padding:7px 4px}.cu-dots i{width:7px;height:7px;border-radius:50%;background:var(--accent,#22d3ee);opacity:.35;animation:cuDot 1.1s infinite ease-in-out}.cu-dots i:nth-child(2){animation-delay:.18s}.cu-dots i:nth-child(3){animation-delay:.36s}@keyframes cuDot{0%,80%,100%{transform:translateY(0);opacity:.35}40%{transform:translateY(-5px);opacity:1}}
.cu-empty{margin:auto;text-align:center;padding:18px 14px;color:var(--muted,#8aa0bd)}.cu-empty h4{margin:10px 0 4px;color:var(--fg,#e6f1ff);font-size:16px}.cu-empty p{margin:0;font-size:13px;line-height:1.8}
.cu-sug{display:flex;gap:6px;overflow-x:auto;padding:4px 10px 6px;scrollbar-width:none;touch-action:pan-x}.cu-sg{flex:0 0 auto;font:inherit;font-size:12.5px;border:1px solid var(--accent,#22d3ee);color:var(--accent,#22d3ee);background:transparent;border-radius:16px;padding:4px 12px;cursor:pointer;white-space:nowrap}
.cu-form{display:flex;gap:8px;align-items:flex-end;padding:8px 10px 10px;border-top:1px solid var(--line,rgba(76,201,255,.15))}
.cu-form textarea{flex:1;min-width:0;resize:none;font:inherit;font-size:15px;line-height:1.6;color:inherit;background:var(--surface2,#16253d);border:1px solid var(--line,rgba(76,201,255,.25));border-radius:18px;padding:8px 14px;max-height:110px;outline:none}.cu-form textarea:focus{border-color:var(--accent,#22d3ee)}
.cu-send{flex:none;width:42px;height:42px;border-radius:50%;border:0;background:var(--accent,#22d3ee);color:var(--accent-fg,#001018);display:grid;place-items:center;cursor:pointer;transition:transform .15s,opacity .15s}.cu-send:active{transform:scale(.92)}.cu-send:disabled{opacity:.45}
[dir=rtl] .cu-send svg{transform:scaleX(-1)}
.cu-hist{flex:1;min-height:200px;max-height:var(--cu-h,420px);overflow-y:auto;padding:10px;touch-action:pan-y}
.cu-hh{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}.cu-newb{font:inherit;font-size:12.5px;border:1px solid var(--accent,#22d3ee);color:var(--accent,#22d3ee);background:transparent;border-radius:14px;padding:4px 12px;cursor:pointer}
.cu-hi{display:flex;align-items:stretch;gap:6px;margin:6px 0;border:1px solid var(--line,rgba(76,201,255,.2));border-radius:14px;background:var(--surface2,#16253d);overflow:hidden}.cu-hi.cur{border-color:var(--accent,#22d3ee)}
.cu-open{flex:1;min-width:0;text-align:start;font:inherit;color:inherit;background:none;border:0;padding:9px 12px;cursor:pointer}.cu-open b{display:block;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cu-open small{color:var(--muted,#8aa0bd);font-size:11.5px}
.cu-del{flex:none;width:42px;border:0;background:none;color:#fb7185;cursor:pointer;display:grid;place-items:center}
.cu-conf{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:9px 12px;width:100%;font-size:13px}.cu-conf span{flex:1;min-width:140px}.cu-del2{font:inherit;font-size:12.5px;border:0;background:#e11d48;color:#fff;border-radius:10px;padding:4px 14px;cursor:pointer}.cu-no{font:inherit;font-size:12.5px;border:1px solid var(--line,#456);background:none;color:inherit;border-radius:10px;padding:4px 14px;cursor:pointer}
.cu-none{text-align:center;color:var(--muted,#8aa0bd);padding:28px 10px;font-size:13px;line-height:1.9}
@media (prefers-reduced-motion:reduce){.cu-row.in,.cu-dots i{animation:none}.cu-log{scroll-behavior:auto}}
`;
})(typeof window !== 'undefined' ? window : globalThis);
