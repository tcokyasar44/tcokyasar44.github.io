/* IDIS 450 course pages: progress on the route, practice questions, demos inside a lecture, Python cells. No external library is loaded before the first "Run". */
(function () {
  'use strict';
  const $ = (s, e) => (e || document).querySelector(s), $$ = (s, e) => [...(e || document).querySelectorAll(s)];
  const store = {
    get(k, d) { try { const v = localStorage.getItem('idis450-' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('idis450-' + k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } }
  };
  progress(); practice(); demos(); cells();

  /* lectures that the reader has marked as done */
  function progress() {
    const d = new Set(store.get('done', [])), cur = document.body.dataset.lecture, b = $('#mark');
    if (b) {
      const set = () => { b.textContent = d.has(cur) ? 'Done ✓ (click to undo)' : 'Mark this lecture as done'; b.setAttribute('aria-pressed', d.has(cur)); };
      b.onclick = () => { if (d.has(cur)) d.delete(cur); else d.add(cur); store.set('done', [...d]); set(); }; set();
    }
    $$('[data-stop]').forEach(e => e.classList.toggle('done', d.has(e.dataset.stop)));
    const t = $('#truck'); if (!t) return;
    const stops = $$('.map .stop'), next = stops.find(s => !d.has(s.dataset.stop)) || stops[stops.length - 1];
    stops.forEach(s => { if (d.has(s.dataset.stop)) $('text.c', s).textContent = '✓'; });
    t.setAttribute('transform', 'translate(' + next.dataset.x + ',' + next.dataset.y + ')');
    if (d.size) $('#pmsg').textContent = d.size + ' of ' + stops.length + ' lectures done. Next stop: ' + next.dataset.name + '.';
  }

  /* practice questions: assets/practice/NN.json, one file for each lecture */
  function practice() {
    const cache = {}, load = n => cache[n] || (cache[n] = fetch('assets/practice/' + n + '.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }));
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    $$('[data-practice]').forEach(box => {
      const sel = $('#topic'), keys = box.dataset.practice.split(' '); let pool = [], i = 0, ok = 0, n = 0, q = null;
      const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h !== undefined) e.innerHTML = h; return e; };
      async function start() {
        const k = sel && sel.value !== 'all' ? [sel.value] : keys; box.innerHTML = '<p class="muted">Loading the questions …</p>';
        try { pool = shuffle((await Promise.all(k.map(load))).flat()); } catch (e) { box.innerHTML = '<p>The questions could not be loaded. Please reload the page.</p>'; return; }
        i = ok = n = 0; show();
      }
      function show() {
        q = pool[i % pool.length]; box.innerHTML = '';
        box.append(el('div', 'meta', '<span>Question ' + (i % pool.length + 1) + ' of ' + pool.length + '</span><span>' + (n ? ok + ' of ' + n + ' correct' : 'Choose an answer') + '</span>'), el('div', 'st', q.s));
        q.o.forEach((o, j) => { const b = el('button', 'opt', '<b>' + 'ABCDEF'[j] + '</b><span>' + o + '</span>'); b.type = 'button'; b.onclick = () => answer(j, b); box.append(b); });
      }
      function answer(j, b) {
        n++; const good = j === q.a; if (good) ok++;
        $$('.opt', box).forEach((e, k) => { e.disabled = true; if (k === q.a) { e.classList.add('ok'); e.append(el('span', 'res', 'correct')); } });
        if (!good) { b.classList.add('no'); b.append(el('span', 'res', 'not correct')); }
        const w = el('div', 'why', '<strong>' + (good ? 'Correct.' : 'Not correct.') + '</strong> ' + (q.w || '')); w.setAttribute('role', 'status');
        const nx = el('button', 'btn primary', 'Next question'); nx.type = 'button'; nx.onclick = () => { i++; show(); box.scrollIntoView({ block: 'nearest' }); const f = $('.opt', box); if (f) f.focus({ preventScroll: true }); };
        box.append(w, nx); $('.meta span:last-child', box).textContent = ok + ' of ' + n + ' correct'; nx.focus({ preventScroll: true });
      }
      if (sel) { const h = location.hash.slice(1); if (h && [...sel.options].some(o => o.value === h)) sel.value = h; sel.onchange = start; }
      if (!('IntersectionObserver' in window) || sel) start();
      else { const io = new IntersectionObserver(e => { if (e[0].isIntersecting) { io.disconnect(); start(); } }, { rootMargin: '600px' }); io.observe(box); }
    });
  }

  /* a demo opens inside the lecture */
  function demos() {
    $$('[data-frame]').forEach(b => {
      b.onclick = () => {
        const d = b.closest('.demo'), f0 = d.nextElementSibling;
        if (f0 && f0.classList.contains('frame')) { f0.remove(); b.textContent = 'Run it here'; b.setAttribute('aria-expanded', 'false'); return; }
        const f = document.createElement('iframe'); f.className = 'frame'; f.src = b.dataset.frame; f.title = b.dataset.title; d.after(f); b.textContent = 'Close the demo'; b.setAttribute('aria-expanded', 'true');
      };
    });
    /* the demos follow the light and dark button of the page */
    new MutationObserver(() => $$('.frame').forEach(f => { try { const t = document.documentElement.dataset.theme; if (t) f.contentDocument.documentElement.dataset.theme = t; } catch (e) { /* not loaded yet */ } })).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }

  /* Python in the browser (Pyodide) */
  const PYV = 'v0.28.3'; let boot = null;
  function cells() {
    const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const rx = /(#[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|\b(import|from|as|for|in|if|else|elif|def|return|print|True|False|None|and|or|not|range|with|while|lambda)\b|\b(\d[\d_]*\.?\d*(?:e-?\d+)?)\b/g;
    const paint = t => { let o = '', i = 0, m; rx.lastIndex = 0; while ((m = rx.exec(t))) { o += esc(t.slice(i, m.index)) + '<span class="' + (m[1] ? 'hc' : m[2] ? 'hs' : m[3] ? 'hk' : 'hn') + '">' + esc(m[0]) + '</span>'; i = m.index + m[0].length; } return o + esc(t.slice(i)) + '\n'; };
    $$('.cell').forEach(c => {
      const ta = $('textarea', c), pre = $('.ed pre', c), out = $('.out', c), run = $('.run', c), orig = ta.value;
      const up = () => { pre.innerHTML = paint(ta.value); ta.style.height = 'auto'; ta.style.height = pre.offsetHeight + 'px'; };
      up(); if (document.fonts) document.fonts.ready.then(up); ta.oninput = up;
      $('.reset', c).onclick = () => { ta.value = orig; up(); out.classList.remove('on'); };
      ta.onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run.click(); } };
      run.onclick = async () => {
        run.disabled = true; out.classList.add('on'); const say = t => { out.innerHTML = '<p role="status">' + t + '</p>'; }; let text = '';
        try {
          const py = await start(say); say('Running …'); await new Promise(r => setTimeout(r, 30));
          await py.loadPackagesFromImports(ta.value, { messageCallback() {}, errorCallback() {} }); py.setStdout({ batched: s => { text += s + '\n'; } }); py.setStderr({ batched() {} });
          const ns = py.globals.get('dict')(), plt = /matplotlib/.test(ta.value);
          if (plt) py.runPython("import matplotlib; matplotlib.use('Agg')\nimport matplotlib.pyplot as _p; _p.show=lambda *a,**k: None; _p.close('all')", { globals: ns });
          await py.runPythonAsync(ta.value, { globals: ns }); let figs = [];
          if (plt) { const r = py.runPython("import io as _io,base64 as _b\n_o=[]\nfor _i in _p.get_fignums():\n    _f=_io.BytesIO(); _p.figure(_i).savefig(_f,format='png',dpi=130,bbox_inches='tight'); _o.append(_b.b64encode(_f.getvalue()).decode())\n_o", { globals: ns }); figs = r.toJs(); r.destroy(); }
          out.innerHTML = '<pre tabindex="0" aria-label="Output of the code"></pre>' + figs.map(f => '<img alt="Chart created by the code" src="data:image/png;base64,' + f + '">').join('');
          $('pre', out).textContent = text || (figs.length ? '' : 'The code ran without output. Use print(...) to see a result.'); ns.destroy();
        } catch (e) {
          const m = String(e.message || e).trim().split('\n'), ln = [...String(e.message || '').matchAll(/File "<exec>", line (\d+)/g)].pop();
          out.innerHTML = '<pre></pre><p class="err"></p>'; $('pre', out).textContent = text; $('.err', out).textContent = boot ? (ln ? 'Line ' + ln[1] + ': ' : '') + m[m.length - 1] : 'Python could not be loaded. Check your internet connection, or copy the code into Google Colab.';
        }
        run.disabled = false;
      };
    });
  }
  async function start(say) {
    if (!boot) {
      say('Loading Python into your browser. The first run takes 10 to 20 seconds …');
      boot = (async () => { if (!window.loadPyodide) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/pyodide/' + PYV + '/full/pyodide.js'; s.onload = ok; s.onerror = () => no(new Error('offline')); document.head.append(s); }); return window.loadPyodide(); })();
      boot.catch(() => { boot = null; });
    }
    return boot;
  }
})();
