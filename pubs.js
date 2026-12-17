/* Publications page: search, affiliation filter, expand/collapse all, live counts. No dependencies. */
(function () {
  var box = document.getElementById('pub-search');
  var affSel = document.getElementById('pub-aff');
  var groups = function () { return document.querySelectorAll('details.pub-year'); };
  var sections = document.querySelectorAll('.bib-section');
  var empty = document.getElementById('pub-empty');
  var tr = (document.documentElement.lang || '').slice(0, 2) === 'tr';

  document.querySelectorAll('[data-pub-act]').forEach(function (b) {
    b.addEventListener('click', function () {
      var open = b.getAttribute('data-pub-act') === 'expand';
      groups().forEach(function (g) { if (!g.hidden) g.open = open; });
    });
  });

  function text(p) {
    var c = p.cloneNode(true);
    var bt = c.querySelector('details.bibtex'); if (bt) bt.remove();
    return c.textContent.toLowerCase();
  }
  var papers = Array.prototype.map.call(document.querySelectorAll('.bibbase_paper'), function (p) {
    return { el: p, txt: text(p), aff: (p.getAttribute('data-aff') || '').split(/\s+/) };
  });
  var initialOpen = Array.prototype.map.call(groups(), function (g) { return g.open; });

  // Show how many entries each affiliation has, e.g. "Texas A&M University (28)".
  if (affSel) {
    Array.prototype.forEach.call(affSel.options, function (o) {
      if (!o.value) return;
      var n = papers.filter(function (p) { return p.aff.indexOf(o.value) !== -1; }).length;
      o.textContent = o.textContent + ' (' + n + ')';
    });
    try {
      var q = new URLSearchParams(window.location.search).get('aff');
      if (q && affSel.querySelector('option[value="' + q + '"]')) affSel.value = q;
    } catch (e) {}
  }

  function apply() {
    var q = ((box && box.value) || '').toLowerCase().trim();
    var terms = q ? q.split(/\s+/) : [];
    var aff = affSel ? affSel.value : '';
    var active = terms.length > 0 || aff !== '';
    var shown = 0;
    papers.forEach(function (p) {
      var ok = terms.every(function (t) { return p.txt.indexOf(t) !== -1; }) &&
               (!aff || p.aff.indexOf(aff) !== -1);
      p.el.hidden = !ok; if (ok) shown++;
    });
    groups().forEach(function (g, i) {
      var n = g.querySelectorAll('.bibbase_paper:not([hidden])').length;
      g.hidden = n === 0;
      var c = g.querySelector('.bibbase_group_count'); if (c) c.textContent = '(' + n + ')';
      g.open = active ? n > 0 : initialOpen[i];
    });
    sections.forEach(function (s) {
      var c = document.querySelector('[data-bib-count="' + s.id + '"]');
      var all = s.querySelectorAll('.bibbase_paper').length;
      var vis = s.querySelectorAll('.bibbase_paper:not([hidden])').length;
      s.hidden = active && vis === 0;
      if (c) c.textContent = active ? '(' + vis + (tr ? ' / ' : ' of ') + all + ')' : '(' + all + ')';
    });
    if (empty) empty.hidden = !(active && shown === 0);
    if (affSel && window.history && window.history.replaceState) {
      try {
        var u = new URL(window.location.href);
        if (aff) u.searchParams.set('aff', aff); else u.searchParams.delete('aff');
        window.history.replaceState(null, '', u.toString());
      } catch (e) {}
    }
  }
  if (box) box.addEventListener('input', apply);
  if (affSel) affSel.addEventListener('change', apply);
  // Run after site.js has filled in the section counts (its first 500 ms tick), so a filter from the URL (?aff=...) sticks.
  function initial() { if ((box && box.value) || (affSel && affSel.value)) apply(); }
  if (document.readyState === 'complete') setTimeout(initial, 800);
  else window.addEventListener('load', function () { setTimeout(initial, 800); });
})();
