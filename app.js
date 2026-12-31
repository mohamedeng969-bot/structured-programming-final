/* Structured Programming final exam - plain JS, no dependencies. */
(function () {
  'use strict';

  var app = document.getElementById('app');
  var announcer = document.getElementById('announcer');
  var REDUCE = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var NUM = ['1', '2', '3', '4', '5', '6'];

  var state = {
    bank: null,
    chapters: [],
    topics: new Map(),
    session: null,
    last: null
  };

  /* ---------------- helpers ---------------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function plain(s) {
    return String(s == null ? '' : s).replace(/```[^\n]*\n?([\s\S]*?)```/g, '$1').replace(/`([^`]+)`/g, '$1').trim();
  }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function announce(msg) {
    if (!announcer) return;
    announcer.textContent = '';
    window.setTimeout(function () { announcer.textContent = msg; }, 60);
  }
  function count(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  /* ---- code vs prose ---- */
  var CODE_START = /^\s*(#include|using\s+namespace|int\s|float\s|double\s|char\s|bool\s|string\s|void\s|const\s|for\s*\(|while\s*\(|if\s*\(|else\b|switch\s*\(|return\b|cout\s*<<|cin\s*>>)/;

  function looksLikeCode(block) {
    var lines = block.split('\n').filter(function (l) { return l.trim(); });
    if (!lines.length) return false;
    if (lines.length > 1) return true;
    var b = lines[0].trim();
    if (/^(#include|using\s+namespace)/.test(b)) return true;
    if (CODE_START.test(b) && /[;{}]$/.test(b)) return true;
    if (/;$/.test(b) && /(<<|>>|\+\+|--|=[^=])/.test(b)) return true;
    return false;
  }

  function codeBlock(code) {
    return '<pre class="code"><code>' + esc(code) + '</code></pre>';
  }

  function latinTokens(html) {
    return html.replace(/([A-Za-z0-9_][A-Za-z0-9_+#<>.\-]*[+#])/g, '<bdi>$1</bdi>');
  }
  function ar(text) {
    return latinTokens(esc(text));
  }
  function prose(text) {
    return '<p>' + latinTokens(esc(text).replace(/\n/g, '<br>')) + '</p>';
  }

  /* «...» spans are quoted option text: highlight them, keep < > " and newlines intact. */
  function quoteHTML(inner) {
    var t = inner.replace(/\s+$/, '');
    var isArabic = /[\u0600-\u06FF]/.test(t);
    var codey = /\n/.test(t) || /(<<|>>|#include|;|\{|\})/.test(t);
    var cls = 'quote' + (!isArabic && codey ? ' quote--code' : '');
    if (!isArabic && (t.length > 40 || /\n/.test(t))) cls += ' quote--block';
    return '<mark class="' + cls + '"' + (!isArabic && codey ? ' dir="ltr"' : '') + '>' + esc(t) + '</mark>';
  }

  /* Render question / option text: fenced code, blank-line blocks, code heuristics. */
  function fmt(raw) {
    var quotes = [];
    var text = String(raw == null ? '' : raw).replace(/\r\n?/g, '\n')
      .replace(/«([\s\S]*?)»/g, function (m, inner) { quotes.push(inner); return '\u0000' + (quotes.length - 1) + '\u0000'; });
    var out = '';
    var re = /```[^\n]*\n?([\s\S]*?)```/g;
    var last = 0, m;
    function textPart(str) {
      var blocks = str.split(/\n[ \t]*\n/);
      for (var i = 0; i < blocks.length; i++) {
        var b = blocks[i].replace(/^\n+|\n+$/g, '');
        if (!b.trim()) continue;
        out += looksLikeCode(b) ? codeBlock(b) : prose(b);
      }
    }
    while ((m = re.exec(text)) !== null) {
      if (m.index > last) textPart(text.slice(last, m.index));
      out += codeBlock(m[1].replace(/^\n+|\n+$/g, ''));
      last = re.lastIndex;
    }
    if (last < text.length) textPart(text.slice(last));
    return out.replace(/\u0000(\d+)\u0000/g, function (m, i) { return quoteHTML(quotes[Number(i)]); });
  }

  /* Options are short: single-line code becomes an inline chip, not a block. */
  function fmtOption(raw) {
    var text = String(raw == null ? '' : raw).replace(/\r\n?/g, '\n').trim();
    if (!/\n/.test(text) && looksLikeCode(text)) {
      return '<code class="inline">' + esc(text) + '</code>';
    }
    return fmt(text);
  }

  /* Arabic translation: question head + four numbered options. */
  function parseTranslation(raw) {
    var lines = String(raw == null ? '' : raw).replace(/\r\n?/g, '\n').split('\n');
    var start = -1;
    for (var i = 0; i < lines.length; i++) {
      if (/^\s*1\)/.test(lines[i])) { start = i; break; }
    }
    if (start < 0) return { head: String(raw || ''), options: [] };
    var head = lines.slice(0, start).join('\n').trim();
    var options = [], cur = null;
    for (var j = start; j < lines.length; j++) {
      var m = lines[j].match(/^\s*(\d)\)\s*(.*)$/);
      if (m) {
        if (cur !== null) options.push(cur);
        cur = m[2];
      } else if (cur !== null && lines[j].trim()) {
        cur += ' ' + lines[j].trim();
      }
    }
    if (cur !== null) options.push(cur);
    return { head: head, options: options };
  }

  var ICONS = {
    eye: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2.2 12S5.8 5.6 12 5.6 21.8 12 21.8 12 18.2 18.4 12 18.4 2.2 12 2.2 12Z"/><circle cx="12" cy="12" r="2.7"/></svg>',
    eyeOff: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4l16 16"/><path d="M9.9 5.9A9.9 9.9 0 0 1 12 5.6c6.2 0 9.8 6.4 9.8 6.4a17.4 17.4 0 0 1-3.5 4.2"/><path d="M6.4 7.6A17.6 17.6 0 0 0 2.2 12S5.8 18.4 12 18.4c1.4 0 2.7-.3 3.8-.9"/><path d="M10.1 10.1a2.7 2.7 0 0 0 3.8 3.8"/></svg>',
    check: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m4.5 12.5 5 5 10-11"/></svg>',
    x: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    close: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    arrow: '<svg class="arrow" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5"/><path d="m11 18-6-6 6-6"/></svg>',
    chev: '<svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m14 6-6 6 6 6"/></svg>',
    chevDown: '<svg class="chev-down" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
    play: '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5-11-6.5Z"/></svg>',
    ext: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 5h5v5"/><path d="M19 5 10.5 13.5"/><path d="M18.5 14.5V18a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 18V7A1.5 1.5 0 0 1 6 5.5h3.5"/></svg>',
    eyeSmall: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2.2 12S5.8 5.6 12 5.6 21.8 12 21.8 12 18.2 18.4 12 18.4 2.2 12 2.2 12Z"/><circle cx="12" cy="12" r="2.7"/></svg>',
    spark: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5 13.9 9l5.6 1.9-5.6 1.9L12 18.4l-1.9-5.6L4.5 10.9 10.1 9 12 3.5Z"/></svg>',
    flag: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 21V4"/><path d="M5.5 4.8h9.2l-1.4 3.4 1.4 3.4H5.5"/></svg>'
  };

  /* ---------------- data ---------------- */
  function loadJSON(url) {
    return fetch(url, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error(url + ': HTTP ' + r.status);
      return r.json();
    });
  }

  function loadAll() {
    return Promise.all([
      loadJSON('questions.json'),
      loadJSON('chapters.json').catch(function () { return { chapters: [] }; })
    ]).then(function (res) {
      var bank = res[0];
      var problems = validate(bank);
      if (problems.length) throw new Error(problems.join('\n'));
      state.bank = bank;
      state.topics = new Map();
      bank.topics.forEach(function (t) { state.topics.set(t.id, t); });
      state.chapters = (res[1].chapters || []).filter(function (c) {
        return c.topicIds && c.topicIds.some(function (id) { return state.topics.has(id); });
      });
      document.title = (bank.title || 'Final exam') + ' · البرمجة الهيكلية';
    });
  }

  function validate(bank) {
    var p = [];
    if (!bank || typeof bank !== 'object') return ['questions.json is not an object'];
    if (!Array.isArray(bank.topics) || !bank.topics.length) p.push('missing "topics" array');
    if (!Array.isArray(bank.questions) || !bank.questions.length) p.push('missing "questions" array');
    if (p.length) return p;
    var ids = new Set();
    bank.topics.forEach(function (t, i) {
      if (!t || !t.id) p.push('topic #' + (i + 1) + ' has no id');
      else if (ids.has(t.id)) p.push('duplicate topic id: ' + t.id);
      if (t && t.id) ids.add(t.id);
    });
    bank.questions.forEach(function (q, i) {
      var at = 'question #' + (i + 1) + (q && q.id ? ' (' + q.id + ')' : '');
      if (!q || !q.id) p.push(at + ' has no id');
      if (!q || !q.question) p.push(at + ' has no question text');
      if (!q || !Array.isArray(q.options) || q.options.length < 2) p.push(at + ' needs at least 2 options');
      if (!q || !Number.isInteger(q.answerIndex) || q.answerIndex < 0 || q.answerIndex >= (q.options || []).length) p.push(at + ' has an invalid answerIndex');
      if (!q || !ids.has(q.topicId)) p.push(at + ' points at an unknown topicId: ' + (q && q.topicId));
      if (!q || !q.translationAr) p.push(at + ' has no translationAr');
      if (!q || !q.explanationAr) p.push(at + ' has no explanationAr');
    });
    return p;
  }

  function questionsOfTopic(topicId) {
    return state.bank.questions.filter(function (q) { return q.topicId === topicId; });
  }
  function questionsOfChapter(ch) {
    var set = new Set(ch.topicIds);
    return state.bank.questions.filter(function (q) { return set.has(q.topicId); });
  }
  function topicsWithCounts() {
    return state.bank.topics.map(function (t) {
      return { topic: t, count: questionsOfTopic(t.id).length };
    }).filter(function (x) { return x.count > 0; });
  }
  function chapterCount() {
    return state.chapters.length;
  }

  /* ---------------- views ---------------- */
  function setView(html) {
    app.innerHTML = html;
    window.scrollTo(0, 0);
  }

  function topbar() {
    return '<header class="topbar">' +
      '<div class="brand"><span class="brand-badge mono">C++</span>' +
      '<span class="brand-name">البرمجة الهيكلية</span></div>' +
      '<span class="brand-meta mono">final · 2026</span></header>';
  }

  function chapterRow(ch, idx) {
    var qs = questionsOfChapter(ch);
    var topics = ch.topicIds.filter(function (id) { return state.topics.has(id); });
    var body = topics.map(function (id, i) {
      var t = state.topics.get(id);
      var n = questionsOfTopic(id).length;
      return '<li><button class="topic" type="button" data-topic="' + esc(id) + '">' +
        '<span class="topic-num mono">' + String(i + 1).padStart(2, '0') + '</span>' +
        '<span class="topic-main"><span class="topic-ar">' + ar(t.titleAr) + '</span>' +
        '<span class="topic-en">' + esc(t.title) + '</span></span>' +
        '<span class="topic-count">' + count(n, 'سؤال', 'أسئلة') + '</span>' + ICONS.chev + '</button></li>';
    }).join('');

    return '<li class="chapter">' +
      '<button class="chapter-row" type="button" data-chapter-toggle="' + esc(ch.id) + '" aria-expanded="false" aria-controls="body-' + esc(ch.id) + '">' +
        '<span class="chapter-num mono">' + String(idx + 1).padStart(2, '0') + '</span>' +
        '<span class="chapter-main">' +
          '<span class="chapter-label">' + esc(ch.label || '') + '</span>' +
          '<span class="chapter-title">' + ar(ch.titleAr) + '</span>' +
          '<span class="chapter-meta">' + topics.length + ' مواضيع · ' + qs.length + ' سؤال</span>' +
        '</span>' + ICONS.chevDown +
      '</button>' +
      '<div class="chapter-body" id="body-' + esc(ch.id) + '" hidden>' +
        '<ul class="topic-list">' + body + '</ul>' +
        '<button class="btn btn-quiet btn-block chapter-start" type="button" data-chapter="' + esc(ch.id) + '">' +
          'ابدأ ' + (ch.label || 'الفصل') + ' كله · ' + qs.length + ' سؤال</button>' +
      '</div>' +
    '</li>';
  }

  function renderHome() {
    state.session = null;
    var bank = state.bank;
    var total = bank.questions.length;
    var topics = topicsWithCounts();
    var chapters = state.chapters;
    var sizes = [10, 20, 30].filter(function (n) { return n < total; });
    if (!sizes.length) sizes = [Math.min(5, total)];
    var picked = sizes[0];

    var segs = sizes.map(function (n) {
      return '<button type="button" data-size="' + n + '" aria-pressed="' + (n === picked) + '">' + n + '</button>';
    }).join('');

    var chapterList = chapters.length
      ? chapters.map(chapterRow).join('')
      : topics.map(function (x, i) { return chapterRow({ id: 't' + i, label: '', titleAr: x.topic.titleAr, topicIds: [x.topic.id] }, i); }).join('');

    setView(
      topbar() +
      '<section class="hero">' +
        '<p class="eyebrow">مراجعة الفاينل</p>' +
        '<h1>الامتحان النهائي</h1>' +
        '<p class="hero-sub">' + total + ' سؤال على ' + (chapters.length || topics.length) + ' فصول و' + topics.length + ' موضوع. اختار إجابتك، والشرح يظهر بعد ما تجاوب — مش قبلها.</p>' +
        '<p class="hero-en mono">' + esc(bank.title || 'Structured Programming') + '</p>' +
      '</section>' +

      '<section class="start-grid">' +
        '<div class="card start-card start-card--primary">' +
          '<div><h2>امتحان عشوائي</h2><p>اختار عدد الأسئلة، ونجيبهم عشوائي من كل الفصول.</p></div>' +
          '<div class="seg" role="group" aria-label="عدد أسئلة الامتحان العشوائي" data-seg>' + segs + '</div>' +
          '<button class="btn btn-primary btn-block" type="button" data-action="start-random">' +
            '<span>ابدأ</span>' + ICONS.arrow + '</button>' +
        '</div>' +
        '<div class="card start-card">' +
          '<div><h2>الامتحان الكامل</h2><p>كل الـ' + total + ' سؤال، بترتيب الفصول. ده امتحان طويل، خده لما تكون جاهز.</p></div>' +
          '<button class="btn btn-outline btn-block" type="button" data-action="start-full">ابدأ الـ' + total + '</button>' +
        '</div>' +
      '</section>' +

      '<section>' +
        '<div class="section-head"><h2>أو ذاكر فصل</h2><span>' + (chapters.length ? chapters.length + ' فصول · ' : '') + topics.length + ' موضوع</span></div>' +
        '<ul class="chapter-list">' + chapterList + '</ul>' +
      '</section>' +

      '<section class="card legend">' +
        '<h2>إزاي الصفحة شغالة</h2>' +
        '<ul>' +
          '<li><span class="li-ico">' + ICONS.eyeSmall + '</span><span><b>أيقونة العين</b> تحت كل سؤال تفتح السؤال والاختيارات الأربعة بالعربي، مرقّمين بنفس ترقيم الاختيارات. مقفولة في الأول، ومفيش فيها أي حاجة عن الإجابة.</span></li>' +
          '<li><span class="li-ico">' + ICONS.spark + '</span><span><b>الشرح</b> مش بيظهر غير بعد ما تجاوب السؤال. قبل كده مفيش لون ولا علامة بتقول الإجابة الصح.</span></li>' +
          '<li><span class="li-ico">' + ICONS.flag + '</span><span><b>في الآخر</b> تلاقي درجتك، وكل سؤال غلطته مع الإجابة الصح وشرحها وفيديو للموضوع ده.</span></li>' +
        '</ul>' +
      '</section>' +
      '<p class="foot mono" dir="ltr">' + total + ' questions · ' + topics.length + ' topics · ' + (chapters.length || 0) + ' chapters</p>'
    );

    app.querySelectorAll('[data-size]').forEach(function (b) {
      b.addEventListener('click', function () {
        app.querySelectorAll('[data-size]').forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
        b.setAttribute('aria-pressed', 'true');
      });
    });
  }

  /* ---------------- exam ---------------- */
  function startSession(questions, mode, label) {
    state.session = {
      questions: questions,
      answers: new Array(questions.length).fill(null),
      index: 0,
      mode: mode,
      label: label || ''
    };
    renderExam();
  }

  function topicOf(q) {
    return state.topics.get(q.topicId) || { title: '', titleAr: '', videoTitle: '', videoUrl: '' };
  }

  function translationHTML(q) {
    var tr = parseTranslation(q.translationAr);
    if (tr.options.length !== q.options.length) {
      return '<div class="panel translation" id="translation" hidden>' +
        '<div class="panel-label"><span class="dot"></span>الترجمة</div>' +
        '<div class="rich">' + fmt(q.translationAr) + '</div></div>';
    }
    var opts = tr.options.map(function (o, i) {
      return '<li><span class="tr-num mono">' + NUM[i] + '</span><span class="tr-text">' + fmtOption(o) + '</span></li>';
    }).join('');
    return '<div class="panel translation" id="translation" hidden>' +
      '<div class="panel-label"><span class="dot"></span>الترجمة · السؤال والاختيارات</div>' +
      (tr.head ? '<div class="rich tr-head">' + fmt(tr.head) + '</div>' : '') +
      '<ol class="tr-opts">' + opts + '</ol></div>';
  }

  function renderExam() {
    var s = state.session;
    if (!s) return renderHome();
    var q = s.questions[s.index];
    var topic = topicOf(q);
    var total = s.questions.length;
    var pct = Math.round((s.index / total) * 100);

    setView(
      '<div class="exam-wrap">' +
      '<div class="exam-top">' +
        '<div class="exam-top-row">' +
          '<button class="icon-btn" type="button" data-action="quit" aria-label="اقفل الامتحان">' + ICONS.close + '</button>' +
          '<div class="exam-count">السؤال <b class="tnum">' + (s.index + 1) + '</b> من <span class="tnum">' + total + '</span></div>' +
          '<div class="exam-topic-tag">' + ar(topic.titleAr) + '</div>' +
        '</div>' +
        '<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '" aria-label="التقدم في الامتحان"><span style="width:' + pct + '%"></span></div>' +
      '</div>' +
      '<div class="exam-body">' +
        '<article class="q-card">' +
          '<div class="q-meta"><span class="chip">' + ar(topic.titleAr) + '</span></div>' +
          '<div class="q-text latin" lang="en">' + fmt(q.question) + '</div>' +
          '<div class="reveal-row">' +
            '<button class="reveal" type="button" data-action="toggle-tr" aria-expanded="false" aria-controls="translation">' +
              '<span data-eye>' + ICONS.eye + '</span><span>الترجمة العربية</span>' +
            '</button>' +
          '</div>' +
          translationHTML(q) +
          '<div class="options" role="group" aria-label="الاختيارات">' +
            q.options.map(function (opt, i) {
              return '<button class="option" type="button" data-opt="' + i + '">' +
                '<span class="key">' + NUM[i] + '</span>' +
                '<span class="opt-text">' + fmtOption(opt) + '</span>' +
                '<span class="mark" aria-hidden="true"></span>' +
                '<span class="sr">اختيار ' + NUM[i] + '</span>' +
              '</button>';
            }).join('') +
          '</div>' +
          '<div class="explain-slot"></div>' +
          '<div class="actions-slot"></div>' +
        '</article>' +
        '<p class="kbd-hint mono">1–4 or A–D to answer · Enter for next</p>' +
      '</div></div>'
    );

    announce('السؤال ' + (s.index + 1) + ' من ' + total);
  }

  function setPanel(panel, open) {
    if (!panel) return;
    if (open) {
      panel.hidden = false;
      if (REDUCE) { panel.style.maxHeight = 'none'; panel.style.opacity = '1'; return; }
      var h = panel.scrollHeight;
      panel.style.maxHeight = '0px';
      panel.style.opacity = '0';
      window.requestAnimationFrame(function () {
        panel.style.maxHeight = h + 'px';
        panel.style.opacity = '1';
      });
      window.setTimeout(function () { panel.style.maxHeight = 'none'; }, 380);
    } else {
      if (REDUCE) { panel.hidden = true; return; }
      panel.style.maxHeight = panel.scrollHeight + 'px';
      window.requestAnimationFrame(function () {
        panel.style.maxHeight = '0px';
        panel.style.opacity = '0';
      });
      window.setTimeout(function () {
        panel.hidden = true;
        panel.style.maxHeight = '';
        panel.style.opacity = '';
      }, 340);
    }
  }

  function toggleTranslation(force) {
    var btn = app.querySelector('[data-action="toggle-tr"]');
    var panel = app.querySelector('#translation');
    if (!btn || !panel) return;
    var open = typeof force === 'boolean' ? force : btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(open));
    btn.querySelector('[data-eye]').innerHTML = open ? ICONS.eyeOff : ICONS.eye;
    btn.querySelector('span:last-child').textContent = open ? 'إخفاء الترجمة' : 'الترجمة العربية';
    setPanel(panel, open);
  }

  function answer(choice) {
    var s = state.session;
    if (!s) return;
    var q = s.questions[s.index];
    if (s.answers[s.index] !== null) return;
    if (!Number.isInteger(choice) || choice < 0 || choice >= q.options.length) return;
    s.answers[s.index] = choice;
    var correct = q.answerIndex;
    var wrong = choice !== correct;

    var opts = Array.prototype.slice.call(app.querySelectorAll('.option'));
    opts.forEach(function (el, i) {
      el.disabled = true;
      var mark = el.querySelector('.mark');
      if (i === correct) {
        el.classList.add('is-correct');
        mark.innerHTML = ICONS.check;
      } else if (i === choice) {
        el.classList.add('is-wrong');
        mark.innerHTML = ICONS.x;
      } else {
        el.classList.add('is-dim');
      }
      el.setAttribute('aria-label', NUM[i] + (i === correct ? ' — الإجابة الصحيحة' : i === choice ? ' — إجابتك' : ''));
    });

    var slot = app.querySelector('.explain-slot');
    slot.innerHTML =
      '<div class="panel explain' + (wrong ? ' is-wrong' : '') + '">' +
        '<div class="panel-label">' + ICONS.spark + (wrong ? 'ليه دي غلط؟' : 'ليه دي صح؟') + '</div>' +
        '<p class="verdict">' + (wrong ? 'الإجابة الصح: ' : 'إجابتك صح: ') +
          '<bdi>' + (wrong ? NUM[correct] + ' — ' : '') + esc(plain(q.options[correct])) + '</bdi></p>' +
        '<div class="rich">' + fmt(q.explanationAr) + '</div>' +
      '</div>';
    setPanel(slot.firstElementChild, true);

    var last = s.index === s.questions.length - 1;
    var actions = app.querySelector('.actions-slot');
    actions.innerHTML = '<div class="exam-actions">' +
      '<button class="btn btn-primary" type="button" data-action="next">' +
        (last ? 'شوف النتيجة' : 'السؤال اللي بعده') + ICONS.arrow + '</button></div>';

    var bar = app.querySelector('.bar span');
    if (bar) bar.style.width = Math.round(((s.index + 1) / s.questions.length) * 100) + '%';
    announce(wrong ? 'إجابة غلط. الإجابة الصحيحة ' + NUM[correct] : 'إجابة صحيحة');
  }

  function nextQuestion() {
    var s = state.session;
    if (!s || s.answers[s.index] === null) return;
    if (s.index === s.questions.length - 1) return finish();
    s.index += 1;
    renderExam();
  }

  function finish() {
    var s = state.session;
    if (!s) return renderHome();
    var wrong = [];
    s.answers.forEach(function (a, i) {
      if (a !== s.questions[i].answerIndex) wrong.push(i);
    });
    state.last = { questions: s.questions, answers: s.answers, wrong: wrong, mode: s.mode };
    renderResult();
  }

  /* ---------------- result ---------------- */
  function verdictFor(pct) {
    if (pct === 100) return { title: 'كامل، من غير غلطة واحدة.', sub: 'ده مستوى ثابت. راجع بسرعة قبل الفاينل وخلاص.' };
    if (pct >= 85) return { title: 'ممتاز.', sub: 'فاضل حتة صغيرة تراجعها، والباقي تمام.' };
    if (pct >= 70) return { title: 'كويس، بس لسه فيه شغل.', sub: 'راجع الغلط اللي تحت، وارجع جرّب تاني.' };
    if (pct >= 50) return { title: 'عدّي، بس محتاج مراجعة.', sub: 'المواضيع اللي غلطت فيها تحت، خدها واحدة واحدة.' };
    return { title: 'الامتحان ده محتاج مراجعة من الأول.', sub: 'ابدأ بالفيديوهات اللي تحت، وبعدها ارجع للامتحان.' };
  }

  function renderResult() {
    var r = state.last;
    if (!r) return renderHome();
    var total = r.questions.length;
    var correctCount = total - r.wrong.length;
    var pct = Math.round((correctCount / total) * 100);
    var v = verdictFor(pct);
    var label = r.mode === 'wrong' ? 'الغلط بس' : r.mode === 'topic' ? 'موضوع واحد' : r.mode === 'chapter' ? 'فصل واحد' : r.mode === 'random' ? 'امتحان عشوائي' : 'الامتحان الكامل';

    var misses = r.wrong.map(function (qi) {
      var q = r.questions[qi];
      var topic = topicOf(q);
      var chosen = r.answers[qi];
      var video = topic.videoUrl
        ? '<a class="video" href="' + esc(topic.videoUrl) + '" target="_blank" rel="noopener noreferrer">' +
            '<span class="play">' + ICONS.play + '</span>' +
            '<span class="v-main"><span class="v-label">فيديو يشرح الموضوع ده</span>' +
            '<span class="v-title">' + esc(topic.videoTitle || topic.title) + '</span></span>' +
            ICONS.ext + '</a>'
        : '';
      return '<article class="miss">' +
        '<div class="miss-head"><span class="miss-num mono">سؤال ' + (qi + 1) + '</span>' +
        '<span class="chip">' + ar(topic.titleAr) + '</span></div>' +
        '<div class="miss-q latin" lang="en">' + fmt(q.question) + '</div>' +
        '<div class="answers">' +
          '<div class="ans ans-wrong"><span class="tag">إجابتك ' + NUM[chosen] + '</span><span>' + fmtOption(q.options[chosen]) + '</span></div>' +
          '<div class="ans ans-right"><span class="tag">الصح ' + NUM[q.answerIndex] + '</span><span>' + fmtOption(q.options[q.answerIndex]) + '</span></div>' +
        '</div>' +
        '<div class="miss-explain"><div class="panel-label">' + ICONS.spark + 'الشرح</div><div class="rich">' + fmt(q.explanationAr) + '</div></div>' +
        video +
      '</article>';
    }).join('');

    var body =
      topbar() +
      '<div class="result-head">' +
        '<div class="result-hero">' +
          '<p class="eyebrow">' + esc(label) + '</p>' +
          '<div class="ring-wrap">' +
            '<svg class="ring" viewBox="0 0 200 200" aria-hidden="true">' +
              '<circle class="track" cx="100" cy="100" r="88"></circle>' +
              '<circle class="prog" cx="100" cy="100" r="88" data-prog></circle>' +
            '</svg>' +
            '<div class="score-in"><span class="score-num" data-count="' + correctCount + '">0</span>' +
            '<span class="score-den">من ' + total + '</span></div>' +
          '</div>' +
          '<p class="verdict">' + esc(v.title) + '</p>' +
          '<p class="verdict-sub">' + esc(v.sub) + '</p>' +
          '<div class="hero-actions">' +
            '<button class="btn btn-mint" type="button" data-action="retake-all">' + (r.mode === 'wrong' ? 'أعد الغلط تاني' : 'أعد الامتحان كله') + '</button>' +
            (r.wrong.length
              ? '<button class="btn btn-ghost-dark" type="button" data-action="retake-wrong">ذاكر الغلط بس (' + r.wrong.length + ')</button>'
              : '') +
          '</div>' +
          '<a href="#" class="link-quiet" data-action="home">الرئيسية</a>' +
        '</div>' +
        '<div class="stats">' +
          '<div class="stat ok"><b>' + correctCount + '</b><span>صح</span></div>' +
          '<div class="stat no"><b>' + r.wrong.length + '</b><span>غلط</span></div>' +
          '<div class="stat"><b>' + pct + '%</b><span>النسبة</span></div>' +
        '</div>' +
      '</div>' +
      '<section class="misses">' +
        (r.wrong.length
          ? '<div class="section-head"><h2>الأسئلة اللي غلطت فيها</h2><span>' + r.wrong.length + ' سؤال</span></div>' + misses
          : '<div class="perfect">' + ICONS.check + '<span>مفيش سؤال غلط. جرّب امتحان عشوائي تاني عشان تتأكد إنها مش حظ.</span></div>') +
      '</section>' +
      '<div class="result-foot">' +
        '<button class="btn btn-outline" type="button" data-action="home">رجوع للرئيسية</button>' +
        '<button class="btn btn-quiet" type="button" data-action="retake-all">أعد الامتحان كله</button>' +
      '</div>';

    setView(body);
    animateScore(correctCount, pct);
    announce('نتيجتك ' + correctCount + ' من ' + total);
  }

  function animateScore(target, pct) {
    var num = app.querySelector('[data-count]');
    var ring = app.querySelector('[data-prog]');
    var C = 2 * Math.PI * 88;
    if (ring) {
      ring.style.strokeDasharray = '0 ' + C;
      window.requestAnimationFrame(function () {
        window.setTimeout(function () {
          ring.style.strokeDasharray = ((pct / 100) * C) + ' ' + C;
        }, REDUCE ? 0 : 120);
      });
    }
    if (!num) return;
    if (REDUCE) { num.textContent = String(target); return; }
    var start = performance.now(), dur = 900;
    function step(t) {
      var k = Math.min(1, (t - start) / dur);
      var eased = 1 - Math.pow(1 - k, 3);
      num.textContent = String(Math.round(eased * target));
      if (k < 1) window.requestAnimationFrame(step);
    }
    window.requestAnimationFrame(step);
  }

  /* ---------------- dialog ---------------- */
  function confirmSheet(opts) {
    return new Promise(function (resolve) {
      var back = document.createElement('div');
      back.className = 'sheet-backdrop';
      back.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" tabindex="-1">' +
        '<h3 id="sheet-title">' + esc(opts.title) + '</h3>' +
        '<p>' + esc(opts.body) + '</p>' +
        '<div class="sheet-actions">' +
          '<button class="btn btn-primary" type="button" data-yes>' + esc(opts.confirm) + '</button>' +
          '<button class="btn btn-outline" type="button" data-no>' + esc(opts.cancel) + '</button>' +
        '</div></div>';
      document.body.appendChild(back);
      var sheet = back.querySelector('.sheet');
      var yes = back.querySelector('[data-yes]');
      var no = back.querySelector('[data-no]');
      function close(val) {
        document.removeEventListener('keydown', onKey);
        back.remove();
        resolve(val);
      }
      function onKey(e) {
        if (e.key === 'Escape') { e.preventDefault(); close(false); }
        if (e.key === 'Tab') {
          var f = [yes, no];
          var i = f.indexOf(document.activeElement);
          if (e.shiftKey && i <= 0) { e.preventDefault(); f[1].focus(); }
          else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
        }
      }
      yes.addEventListener('click', function () { close(true); });
      no.addEventListener('click', function () { close(false); });
      back.addEventListener('click', function (e) { if (e.target === back) close(false); });
      document.addEventListener('keydown', onKey);
      sheet.focus();
    });
  }

  /* ---------------- events ---------------- */
  app.addEventListener('click', function (e) {
    var t = e.target.closest('[data-action], [data-opt], [data-topic], [data-chapter], [data-chapter-toggle]');
    if (!t) return;

    if (t.hasAttribute('data-chapter-toggle')) {
      var id = t.getAttribute('data-chapter-toggle');
      var body = document.getElementById('body-' + id);
      var open = t.getAttribute('aria-expanded') !== 'true';
      t.setAttribute('aria-expanded', String(open));
      if (body) {
        body.hidden = !open;
        if (open) setPanel(body, true); else setPanel(body, false);
      }
      return;
    }
    if (t.hasAttribute('data-topic')) {
      var tid = t.getAttribute('data-topic');
      startSession(questionsOfTopic(tid), 'topic');
      return;
    }
    if (t.hasAttribute('data-chapter')) {
      var ch = state.chapters.filter(function (c) { return c.id === t.getAttribute('data-chapter'); })[0];
      if (ch) startSession(questionsOfChapter(ch), 'chapter');
      return;
    }
    if (t.hasAttribute('data-opt')) {
      answer(Number(t.getAttribute('data-opt')));
      return;
    }

    var action = t.getAttribute('data-action');
    if (action === 'start-full') {
      var n = state.bank.questions.length;
      if (n > 60) {
        confirmSheet({
          title: 'الامتحان الكامل',
          body: n + ' سؤال بترتيب الفصول. ده ممكن ياخد ساعة ونص أو أكتر. تقدر تخرج في أي وقت وتعيد.',
          confirm: 'ابدأ',
          cancel: 'رجّعني'
        }).then(function (ok) { if (ok) startSession(state.bank.questions.slice(), 'full'); });
      } else {
        startSession(state.bank.questions.slice(), 'full');
      }
    } else if (action === 'start-random') {
      var seg = app.querySelector('[data-seg] [aria-pressed="true"]');
      var val = seg ? seg.getAttribute('data-size') : '10';
      var k = val === 'all' ? state.bank.questions.length : Number(val);
      k = Math.max(1, Math.min(k, state.bank.questions.length));
      startSession(shuffle(state.bank.questions).slice(0, k), 'random');
    } else if (action === 'toggle-tr') {
      toggleTranslation();
    } else if (action === 'next') {
      nextQuestion();
    } else if (action === 'quit') {
      askQuit();
    } else if (action === 'retake-all') {
      var r = state.last;
      if (r) startSession(r.questions.slice(), r.mode);
    } else if (action === 'retake-wrong') {
      var l = state.last;
      if (l && l.wrong.length) {
        startSession(l.wrong.map(function (i) { return l.questions[i]; }), 'wrong');
      }
    } else if (action === 'home') {
      e.preventDefault();
      renderHome();
    }
  });

  function askQuit() {
    var s = state.session;
    if (!s) return renderHome();
    var answered = s.answers.filter(function (a) { return a !== null; }).length;
    if (!answered) return renderHome();
    confirmSheet({
      title: 'تخرج من الامتحان؟',
      body: 'جاوبت ' + answered + ' من ' + s.questions.length + '، وهتضيع لو خرجت.',
      confirm: 'اخرج',
      cancel: 'كمّل'
    }).then(function (ok) { if (ok) renderHome(); });
  }

  document.addEventListener('keydown', function (e) {
    if (!state.session || document.querySelector('.sheet-backdrop')) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var s = state.session;
    var q = s.questions[s.index];
    var k = e.key.toLowerCase();
    var answered = s.answers[s.index] !== null;

    if (k === 'escape') { e.preventDefault(); askQuit(); return; }
    if (k === 'e') { e.preventDefault(); toggleTranslation(); return; }
    if (!answered) {
      var idx = -1;
      if (k >= '1' && k <= '6') idx = Number(k) - 1;
      else if (k >= 'a' && k <= 'f') idx = k.charCodeAt(0) - 97;
      if (idx >= 0 && idx < q.options.length) {
        e.preventDefault();
        answer(idx);
      }
      return;
    }
    if (k === 'enter' || k === ' ') { e.preventDefault(); nextQuestion(); }
  });

  /* ---------------- boot ---------------- */
  function showError(err) {
    app.innerHTML = '<div class="err"><h1>مش عارف أحمّل الأسئلة</h1>' +
      '<p>الصفحة بتحاول تقرا <code class="mono">questions.json</code> و <code class="mono">chapters.json</code> من نفس الفولدر. اتأكد إنهم موجودين، وإنك فاتح الصفحة من سيرفر مش من الملف مباشرة.</p>' +
      '<pre>' + esc(err && err.message ? err.message : String(err)) + '</pre></div>';
  }

  loadAll().then(renderHome).catch(showError);
})();
