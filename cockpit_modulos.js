/**
 * ==============================================================================
 * COCKPIT DE INGLÊS (ESL) — V9.4 ROTATIVO (cockpit_modulos.js)
 * Painel Deep 2x3 + Podcast & Acervo Permanente (MP3 Drive + Col. J + Telemetria)
 * + Cinema (IPA Americano no Topo + Holofote Sync + Highlights Azuis + Trio YouGlish/Cambridge/Reverso)
 * + 14 Pílulas (10q, ≥85%, Pílula 7 Deep + Fila 10q/Tópico + YouTube Curado)
 * + Ditado + SRS Geral com Selos Coloridos, Grifo & Contador de Phrasal Verbs + Boletim
 * ==============================================================================
 */

(function () {
  'use strict';

  const DEEP = {
    activeView: null, // 'panel' | 'cinema' | 'podcast' | 'exercises' | 'srs' | 'boletim'
    cinemaPlayer: null,
    cinemaReady: false,
    cinemaPlaying: false,
    cinemaLoadedVideoId: '',
    cinemaSeekStartedAt: 0,
    cinemaRaf: null,
    cinemaMode: 'en_pt', // 'en_pt' | 'en' | 'blind'
    cinemaShowIpa: true, // exibe IPA Americano (Col. K) acima da frase em inglês
    cinemaEco: false,
    cinemaEcoPaused: false,
    cinemaEcoTimer: null,
    cinemaSpeeds: [1.0, 1.15, 1.25, 1.5, 0.85],
    cinemaSpeedIdx: 0,
    cinemaActiveIdx: 0,
    cinemaSyncOffset: 0.25, // compensa leve adiantamento natural das legendas do YouTube
    cinemaHighlightsCache: {}, // { partCode: [ {phraseIdx, term, type, pt}, ... ] }
    cinemaSavedTerms: {},      // { "term_lower": true }

    // Podcast & Acervo Permanente (MP3 Google Drive)
    podPlaying: false,
    podAudio: null,
    podAudioCache: {},
    podItems: [],
    podCurrentVlog: '',
    podTab: 'current',
    podStatusFilter: 'all',
    podSearch: '',
    podSelectedRow: null,
    podLoadedRow: null,
    podSpeeds: [1.0, 1.15, 1.25, 1.5, 0.85],
    podSpeedIdx: 0,
    podLoop: false,
    podTicker: null,
    podSessionSec: 0,
    podStartTimeStr: '',

    // Exercícios (14 pílulas)
    exActiveMod: null,
    exCache: {},
    exQuizState: null,
    readLooping: false,
    readIdx: 0,

    // SRS Geral (filtros de fila + categoria + modo cards/lista)
    srsFilter: 'due',      // 'due' | 'weak' | 'all'
    srsCatFilter: 'all',   // 'all' | 'phrasal' | 'collocation' | 'idiom' | 'chunk'
    srsViewMode: 'cards',  // 'cards' | 'list'
    srsItems: [],
    srsIdx: 0,
    srsRevealed: false,

    // Boletim
    boletimData: null
  };

  const SRS_CAT_META = {
    phrasal:     { key: 'phrasal',     label: 'Phrasal Verb',      plural: 'Phrasal Verbs', emoji: '🟢', cls: 'cat-phrasal' },
    collocation: { key: 'collocation', label: 'Collocation',       plural: 'Collocations',  emoji: '🔵', cls: 'cat-collocation' },
    idiom:       { key: 'idiom',       label: 'Idiom / Expressão', plural: 'Idioms',        emoji: '🟠', cls: 'cat-idiom' },
    chunk:       { key: 'chunk',       label: 'Chunk / Gramática', plural: 'Chunks',        emoji: '🟣', cls: 'cat-chunk' }
  };

  const PILLS_META = [
    { id: 'b1',  num: 1,  name: 'Cloze & Lacunas',           sub: 'Vocabulário-chave (10q)' },
    { id: 'b2',  num: 2,  name: 'Compreensão',               sub: 'Inferência textual (10q)' },
    { id: 'b3',  num: 3,  name: 'Sintaxe & Ordem',           sub: 'Estrutura natural (10q)' },
    { id: 'b4',  num: 4,  name: 'Tradução Ativa',            sub: 'PT → EN natural (10q)' },
    { id: 'b5',  num: 5,  name: 'Sinônimos & Nuances',       sub: 'Escolha contextual (10q)' },
    { id: 'b6',  num: 6,  name: 'Leitura Expandida',         sub: 'EN/PT + Holofote duplo' },
    { id: 'b7',  num: 7,  name: 'Gramática & Raio-X',        sub: 'Aprofundamento + 10q/tópico' },
    { id: 'b8',  num: 8,  name: 'Padrões & Looping',         sub: 'Estruturas úteis (10q)' },
    { id: 'b9',  num: 9,  name: 'Desafio Interativo',        sub: 'Mix de mecânicas (10q)' },
    { id: 'b10', num: 10, name: 'Revisão Relâmpago',         sub: 'Termos essenciais (10q)' },
    { id: 'b11', num: 11, name: 'Phrasal Verbs (10×)',       sub: 'Saturação por item' },
    { id: 'b12', num: 12, name: 'Collocations (10×)',        sub: 'Combinações nativas' },
    { id: 'b13', num: 13, name: 'Idioms (10×)',              sub: 'Expressões idiomáticas' },
    { id: 'b14', num: 14, name: 'Connected Speech & Ditado', sub: '5× Linking + 10 Ditados' }
  ];

  function app() { return window.ESL_APP; }
  function root() { return document.getElementById('eslDeepRoot'); }

  function escHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function escAttr(str) {
    return escHtml(str).replace(/'/g, '&#39;');
  }

  function escRegex(str) {
    return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function cleanLookupTerm(term) {
    return String(term || '')
      .replace(/[.,!?;:"()[\]{}]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function buildYouglishUrl(term) {
    return 'https://youglish.com/pronounce/' + encodeURIComponent(cleanLookupTerm(term)) + '/english/us';
  }

  function buildCambridgeUrl(term) {
    return 'https://dictionary.cambridge.org/search/english/direct/?q=' + encodeURIComponent(cleanLookupTerm(term));
  }

  function buildReversoUrl(term) {
    return 'https://context.reverso.net/traducao/ingles-portugues/' + encodeURIComponent(cleanLookupTerm(term));
  }

  /* ==========================================================================
   * 0. ESTILOS V9.4 (IPA CINEMA + MENU TRIPLO + SELOS COLORIDOS NO SRS GERAL)
   * ========================================================================== */

  function ensureV9EnhancementStyles() {
    if (document.getElementById('eslV94Styles')) return;
    const st = document.createElement('style');
    st.id = 'eslV94Styles';
    st.textContent =
      '.esl-sub-ipa{font-size:12.5px;font-weight:600;color:#6366f1;line-height:1.35;margin-bottom:3px;letter-spacing:0.15px;font-family:"Segoe UI","Roboto","Noto Sans",system-ui,sans-serif;}' +
      'body.dark .esl-sub-ipa{color:#a5b4fc;}' +
      '.esl-sub-line.blind:not(.peek) .esl-sub-ipa{filter:blur(6px);opacity:0.2;user-select:none;}' +
      '.esl-lookup-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-top:2px;}' +
      '.esl-lookup-btn{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:9px 6px;border-radius:11px;border:1px solid var(--esl-border,#cbd5e1);background:var(--esl-card-soft,#f8fafc);color:var(--esl-text,#0f172a);font-size:12px;font-weight:800;text-decoration:none;text-align:center;transition:transform .12s,border-color .15s;}' +
      '.esl-lookup-btn small{font-size:10px;font-weight:600;color:var(--esl-muted,#64748b);}' +
      '.esl-lookup-btn:active{transform:scale(0.97);}' +
      '.esl-lookup-btn.is-yg{border-color:rgba(79,70,229,0.45);}' +
      '.esl-lookup-btn.is-fv{border-color:rgba(16,185,129,0.45);}' +
      '.esl-lookup-btn.is-rv{border-color:rgba(245,158,11,0.45);}' +
      '.esl-cat-bar{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;align-items:center;}' +
      '.esl-cat-chip{display:inline-flex;align-items:center;gap:4px;padding:5px 10px;border-radius:99px;border:1px solid var(--esl-border,#cbd5e1);background:var(--esl-card,#fff);color:var(--esl-text,#0f172a);font-size:11.5px;font-weight:800;cursor:pointer;white-space:nowrap;}' +
      '.esl-cat-chip.active{box-shadow:inset 0 0 0 1.5px currentColor;}' +
      '.esl-cat-chip.cat-phrasal{background:rgba(16,185,129,0.14);border-color:rgba(16,185,129,0.45);color:#059669;}' +
      '.esl-cat-chip.cat-collocation{background:rgba(37,99,235,0.14);border-color:rgba(37,99,235,0.45);color:#2563eb;}' +
      '.esl-cat-chip.cat-idiom{background:rgba(245,158,11,0.16);border-color:rgba(245,158,11,0.48);color:#d97706;}' +
      '.esl-cat-chip.cat-chunk{background:rgba(139,92,246,0.15);border-color:rgba(139,92,246,0.45);color:#7c3aed;}' +
      'body.dark .esl-cat-chip.cat-phrasal{color:#34d399;}' +
      'body.dark .esl-cat-chip.cat-collocation{color:#60a5fa;}' +
      'body.dark .esl-cat-chip.cat-idiom{color:#fbbf24;}' +
      'body.dark .esl-cat-chip.cat-chunk{color:#a78bfa;}' +
      '.esl-srs-badge-row{display:flex;justify-content:center;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px;}' +
      '.esl-srs-cat-badge{display:inline-flex;align-items:center;gap:4px;padding:3px 10px;border-radius:99px;font-size:11px;font-weight:900;letter-spacing:0.2px;border:1px solid transparent;}' +
      '.esl-srs-cat-badge.cat-phrasal{background:rgba(16,185,129,0.16);border-color:rgba(16,185,129,0.45);color:#059669;}' +
      '.esl-srs-cat-badge.cat-collocation{background:rgba(37,99,235,0.16);border-color:rgba(37,99,235,0.45);color:#2563eb;}' +
      '.esl-srs-cat-badge.cat-idiom{background:rgba(245,158,11,0.18);border-color:rgba(245,158,11,0.5);color:#d97706;}' +
      '.esl-srs-cat-badge.cat-chunk{background:rgba(139,92,246,0.16);border-color:rgba(139,92,246,0.45);color:#7c3aed;}' +
      'body.dark .esl-srs-cat-badge.cat-phrasal{color:#34d399;}' +
      'body.dark .esl-srs-cat-badge.cat-collocation{color:#60a5fa;}' +
      'body.dark .esl-srs-cat-badge.cat-idiom{color:#fbbf24;}' +
      'body.dark .esl-srs-cat-badge.cat-chunk{color:#a78bfa;}' +
      '.esl-srs-mark{padding:1px 5px;border-radius:6px;font-weight:900;}' +
      '.esl-srs-mark.cat-phrasal{background:rgba(16,185,129,0.20);color:#059669;}' +
      '.esl-srs-mark.cat-collocation{background:rgba(37,99,235,0.20);color:#2563eb;}' +
      '.esl-srs-mark.cat-idiom{background:rgba(245,158,11,0.22);color:#d97706;}' +
      '.esl-srs-mark.cat-chunk{background:rgba(139,92,246,0.20);color:#7c3aed;}' +
      'body.dark .esl-srs-mark.cat-phrasal{color:#34d399;}' +
      'body.dark .esl-srs-mark.cat-collocation{color:#60a5fa;}' +
      'body.dark .esl-srs-mark.cat-idiom{color:#fbbf24;}' +
      'body.dark .esl-srs-mark.cat-chunk{color:#c4b5fd;}' +
      '.esl-srs-list-item{background:var(--esl-card,#fff);border:1px solid var(--esl-border,#e2e8f0);border-radius:12px;padding:11px 12px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:flex-start;gap:10px;}';
    document.head.appendChild(st);
  }

  /* ==========================================================================
   * 0.1. CATEGORIAS & CACHE LOCAL DE TAGS SRS (FUNCIONA IMEDIATAMENTE)
   * ========================================================================== */

  function normalizeSrsCategory(rawType) {
    const s = String(rawType || '').toLowerCase();
    if (!s) return '';
    if (s.indexOf('phrasal') !== -1) return 'phrasal';
    if (s.indexOf('colloc') !== -1) return 'collocation';
    if (s.indexOf('idiom') !== -1 || s.indexOf('express') !== -1 || s.indexOf('slang') !== -1 || s.indexOf('gíria') !== -1) return 'idiom';
    if (s.indexOf('chunk') !== -1 || s.indexOf('gram') !== -1 || s.indexOf('link') !== -1 || s.indexOf('struct') !== -1) return 'chunk';
    return 'chunk';
  }

  function loadLocalSrsTagMap() {
    try {
      return JSON.parse(localStorage.getItem('esl_srs_tags_v91') || '{}');
    } catch (e) {
      return {};
    }
  }

  function saveLocalSrsTag(enKey, term, rawType) {
    const cat = normalizeSrsCategory(rawType);
    if (!cat && !term) return;
    const map = loadLocalSrsTagMap();
    const payload = { cat: cat || 'chunk', term: String(term || '').trim() };
    if (enKey) map[String(enKey).toLowerCase().trim()] = payload;
    if (term) map['term::' + String(term).toLowerCase().trim()] = payload;
    try { localStorage.setItem('esl_srs_tags_v91', JSON.stringify(map)); } catch (e) {}
  }

  function resolveSrsItemMeta(item) {
    if (!item) return { cat: '', term: '', sentence: '' };
    const rawEn = String(item.en || '').trim();
    let cat = normalizeSrsCategory(item.categoria || item.category || item.type || '');
    let term = String(item.trecho || item.term || '').trim();
    let sentence = rawEn;

    // Se a frase veio no formato "term — frase completa", separa trecho e frase
    const dashSplit = rawEn.split(/\s+—\s+/);
    if (dashSplit.length >= 2) {
      if (!term) term = dashSplit[0].trim();
      sentence = dashSplit.slice(1).join(' — ').trim();
    }

    // Busca complemento no cache local salvo no momento do clique no Cinema
    const tagMap = loadLocalSrsTagMap();
    const hitFull = tagMap[rawEn.toLowerCase()];
    const hitTerm = term ? tagMap['term::' + term.toLowerCase()] : null;
    const hit = hitFull || hitTerm;
    if (hit) {
      if (!cat && hit.cat) cat = hit.cat;
      if (!term && hit.term) term = hit.term;
    }

    return { cat: cat, term: term, sentence: sentence || rawEn };
  }

  function formatSrsSentenceHtml(sentence, term, catKey) {
    const safeSent = escHtml(sentence);
    if (!term) return safeSent;
    const meta = SRS_CAT_META[catKey] || SRS_CAT_META.chunk;
    const re = new RegExp('(' + escRegex(escHtml(term)) + ')', 'i');
    if (!re.test(safeSent)) {
      return '<span class="esl-srs-mark ' + meta.cls + '">' + escHtml(term) + '</span> — ' + safeSent;
    }
    return safeSent.replace(re, '<span class="esl-srs-mark ' + meta.cls + '">$1</span>');
  }

  /* ==========================================================================
   * 1. PROGRESSO LOCAL POR PARTE (ANÉIS CIRCULARES + TRAVA ≥ 85% + FILA B7)
   * ========================================================================== */

  function getPartKey() {
    const a = app();
    const l = a && a.currentLesson ? a.currentLesson() : null;
    const title = (a && a.STATE && a.STATE.videoTitle) || 'vlog';
    return 'esl_prog_' + title.slice(0, 24) + '_' + (l ? l.code : 'P01');
  }

  function loadProgress() {
    try {
      const p = JSON.parse(localStorage.getItem(getPartKey()) || '{"pills":{},"cinema":0,"podcast":0,"b7Topics":{}}');
      if (!p.pills) p.pills = {};
      if (!p.b7Topics) p.b7Topics = {};
      return p;
    } catch (e) {
      return { pills: {}, cinema: 0, podcast: 0, b7Topics: {} };
    }
  }

  function saveProgress(prog) {
    try { localStorage.setItem(getPartKey(), JSON.stringify(prog)); } catch (e) {}
  }

  function markPillScore(modId, pct) {
    const prog = loadProgress();
    const prev = Number(prog.pills[modId] || 0);
    prog.pills[modId] = Math.max(prev, Math.round(pct));
    saveProgress(prog);
  }

  function getTopicKey(topic, idx) {
    if (topic && topic.key) return String(topic.key).trim();
    return 'topic_' + idx;
  }

  function markB7TopicScore(topicKey, pct, totalTopics) {
    const prog = loadProgress();
    const prev = Number(prog.b7Topics[topicKey] || 0);
    prog.b7Topics[topicKey] = Math.max(prev, Math.round(pct));
    if (totalTopics > 0) {
      const doneCount = Object.keys(prog.b7Topics).filter(k => Number(prog.b7Topics[k] || 0) >= 85).length;
      const overall = Math.round((Math.min(doneCount, totalTopics) / totalTopics) * 100);
      prog.pills.b7 = Math.max(Number(prog.pills.b7 || 0), overall);
    }
    saveProgress(prog);
  }

  function isPillUnlocked(idx) {
    if (idx === 0) return true;
    // Pílula 7 (Gramática & Raio-X) sempre desbloqueada para leitura e revisão diária
    if (PILLS_META[idx] && PILLS_META[idx].id === 'b7') return true;
    const prog = loadProgress();
    const prevId = PILLS_META[idx - 1].id;
    return Number(prog.pills[prevId] || 0) >= 85;
  }

  function getExOverallPct() {
    const prog = loadProgress();
    let passed = 0;
    PILLS_META.forEach(m => { if (Number(prog.pills[m.id] || 0) >= 85) passed++; });
    return Math.round((passed / PILLS_META.length) * 100);
  }

  function renderRingHtml(pct) {
    const p = Math.max(0, Math.min(100, Math.round(pct || 0)));
    const done = p >= 100;
    return (
      '<div class="esl-ring' + (done ? ' done' : '') + '" style="--pct:' + p + '">' +
        '<div class="esl-ring-inner">' + (done ? '✓' : (p + '%')) + '</div>' +
      '</div>'
    );
  }

  /* ==========================================================================
   * 2. CONTROLE DE VIEWS OVERLAY & TOPBAR EM 2 NÍVEIS
   * ========================================================================== */

  function stopAllMedia() {
    stopCinema();
    stopPodcast();
    closeHiPopover();
    if (app() && app().stopTutorSpeech) app().stopTutorSpeech();
  }

  function closeAll() {
    stopAllMedia();
    DEEP.activeView = null;
    const r = root();
    if (r) r.innerHTML = '';
  }

  function renderShell(title, bodyHtml, isSubView) {
    const r = root();
    if (!r) return;
    const navBtns = isSubView
      ? '<button class="esl-nav-btn" onclick="ESL_DEEP.openPanel()">← Painel</button>' +
        '<button class="esl-nav-btn" onclick="ESL_DEEP.closeAll()">🏠 Saturação</button>'
      : '<button class="esl-nav-btn" onclick="ESL_DEEP.closeAll()">← Saturação</button>';

    r.innerHTML =
      '<div class="esl-overlay-view active">' +
        '<div class="esl-view-topbar">' +
          '<div class="esl-view-nav-btns">' + navBtns + '</div>' +
          '<div class="esl-view-title">' + escHtml(title) + '</div>' +
          '<div style="width:12px;"></div>' +
        '</div>' +
        '<div class="esl-view-body" id="eslDeepBody">' + bodyHtml + '</div>' +
      '</div>';
  }

  /* ==========================================================================
   * 3. PAINEL DEEP (GRADE 2x3 FULL-SCREEN)
   * ========================================================================== */

  function openPanel() {
    stopAllMedia();
    ensureV9EnhancementStyles();
    DEEP.activeView = 'panel';
    const a = app();
    const l = a.currentLesson();
    const prog = loadProgress();
    const srsSum = (a.STATE && a.STATE.srsGeralSummary) || { dueToday: 0, total: 0 };
    const srsPct = srsSum.total > 0 ? Math.round(((srsSum.total - srsSum.dueToday) / srsSum.total) * 100) : 100;
    const exPct = getExOverallPct();

    const html =
      '<div class="esl-deep-grid">' +
        '<button class="esl-deep-card" onclick="ESL_DEEP.openTutor()">' +
          '<div class="esl-deep-card-top"><span class="esl-deep-icon">🎙️</span>' + renderRingHtml(100) + '</div>' +
          '<div><div class="esl-deep-title">Tutor IA</div><div class="esl-deep-sub">Conversação Nativa (Gemini/Claude) + Diário</div></div>' +
        '</button>' +

        '<button class="esl-deep-card" onclick="ESL_DEEP.openPodcast()">' +
          '<div class="esl-deep-card-top"><span class="esl-deep-icon">🎧</span>' + renderRingHtml(prog.podcast || 0) + '</div>' +
          '<div><div class="esl-deep-title">Podcast & Acervo</div><div class="esl-deep-sub">MP3 real do Drive (3_Lado_B_Midia) + Telemetria</div></div>' +
        '</button>' +

        '<button class="esl-deep-card" onclick="ESL_DEEP.openCinema()">' +
          '<div class="esl-deep-card-top"><span class="esl-deep-icon">🎬</span>' + renderRingHtml(prog.cinema || 0) + '</div>' +
          '<div><div class="esl-deep-title">Cinema</div><div class="esl-deep-sub">IPA no topo + Holofote + YouGlish, Cambridge & Reverso</div></div>' +
        '</button>' +

        '<button class="esl-deep-card" onclick="ESL_DEEP.openExercisesHub()">' +
          '<div class="esl-deep-card-top"><span class="esl-deep-icon">📝</span>' + renderRingHtml(exPct) + '</div>' +
          '<div><div class="esl-deep-title">Exercícios (14 Pílulas)</div><div class="esl-deep-sub">10q por pílula • Gramática Deep, Phrasals e Ditado</div></div>' +
        '</button>' +

        '<button class="esl-deep-card" onclick="ESL_DEEP.openSrsGeral()">' +
          '<div class="esl-deep-card-top"><span class="esl-deep-icon">🧠</span>' + renderRingHtml(srsPct) + '</div>' +
          '<div><div class="esl-deep-title">SRS Geral</div><div class="esl-deep-sub">' + srsSum.dueToday + ' vencida(s) hoje • ' + srsSum.total + ' acumuladas</div></div>' +
        '</button>' +

        '<button class="esl-deep-card" onclick="ESL_DEEP.openBoletim()">' +
          '<div class="esl-deep-card-top"><span class="esl-deep-icon">📊</span>' + renderRingHtml(100) + '</div>' +
          '<div><div class="esl-deep-title">Boletim & Acervo</div><div class="esl-deep-sub">Meta 600h, Termômetro SRS, Diário e Acervo</div></div>' +
        '</button>' +
      '</div>';

    renderShell('⚡ Painel Deep • ' + (l ? l.code : 'Inglês'), html, false);
  }

  function openTutor() {
    closeAll();
    if (app() && app().openTutorView) app().openTutorView();
  }

  /* ==========================================================================
   * 4. MODO CINEMA (IPA NO TOPO + HOLOFOTE SYNC + HIGHLIGHTS AZUIS + TRIO)
   * ========================================================================== */

  function formatEnWithHighlights(text, idx, highlights) {
    let html = escHtml(text);
    const matches = (highlights || []).filter(h => Number(h.phraseIdx) === idx && h.term);
    if (!matches.length) return html;

    matches.sort((a, b) => String(b.term).length - String(a.term).length);

    matches.forEach(h => {
      const termClean = String(h.term).trim();
      if (!termClean) return;
      const saved = Boolean(DEEP.cinemaSavedTerms[termClean.toLowerCase()]);
      const re = new RegExp('(' + escRegex(escHtml(termClean)) + ')', 'i');
      html = html.replace(re, function (m) {
        return (
          '<span class="esl-hi-term' + (saved ? ' is-saved' : '') + '" ' +
            'title="' + escAttr((h.type || 'Expressão') + (h.pt ? ' — ' + h.pt : '') + ' (toque para SRS, YouGlish, Cambridge ou Reverso)') + '" ' +
            'onclick="event.stopPropagation();ESL_DEEP.openHighlightActions(' + idx + ', \'' + escAttr(termClean) + '\', \'' + escAttr(h.type || 'Expressão') + '\', \'' + escAttr(h.pt || '') + '\')">' +
            m + (saved ? ' ✓' : '') +
          '</span>'
        );
      });
    });

    return html;
  }

  function closeHiPopover() {
    const old = document.getElementById('eslHiPopover');
    if (old) old.remove();
  }

  function openHighlightActions(idx, term, type, ptShort) {
    ensureV9EnhancementStyles();
    closeHiPopover();
    const saved = Boolean(DEEP.cinemaSavedTerms[String(term).toLowerCase()]);
    const catKey = normalizeSrsCategory(type);
    const catMeta = SRS_CAT_META[catKey] || SRS_CAT_META.chunk;
    const ygUrl = buildYouglishUrl(term);
    const cbUrl = buildCambridgeUrl(term);
    const rvUrl = buildReversoUrl(term);

    const wrap = document.createElement('div');
    wrap.id = 'eslHiPopover';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,0.55);display:flex;align-items:center;justify-content:center;padding:18px;';
    wrap.onclick = function (e) { if (e.target === wrap) closeHiPopover(); };

    wrap.innerHTML =
      '<div class="esl-dict-card" style="width:100%;max-width:430px;box-shadow:0 20px 50px rgba(0,0,0,0.35);">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">' +
          '<span class="esl-srs-cat-badge ' + catMeta.cls + '">' + catMeta.emoji + ' ' + escHtml(type || catMeta.label) + '</span>' +
          '<button class="esl-nav-btn" onclick="ESL_DEEP.closeHiPopover()">✕</button>' +
        '</div>' +
        '<div style="font-size:19px;font-weight:900;color:var(--esl-primary);margin-bottom:4px;">' + escHtml(term) + '</div>' +
        (ptShort ? '<div style="font-size:14px;color:var(--esl-muted);margin-bottom:14px;">🇧🇷 ' + escHtml(ptShort) + '</div>' : '<div style="margin-bottom:12px;"></div>') +
        '<div style="display:flex;flex-direction:column;gap:9px;">' +
          '<button class="esl-cinema-btn active" style="width:100%;" onclick="ESL_DEEP.mineHighlightTerm(null, ' + idx + ', \'' + escAttr(term) + '\', \'' + escAttr(ptShort || '') + '\', \'' + escAttr(type || catMeta.label) + '\');ESL_DEEP.closeHiPopover();">' +
            (saved ? '✅ Já salvo no SRS (Salvar novamente)' : '➕ Salvar no SRS Geral (' + catMeta.emoji + ' ' + catMeta.label + ')') +
          '</button>' +
          '<div style="font-size:11px;font-weight:700;color:var(--esl-muted);text-align:center;margin-top:2px;">CONSULTAR EM CONTEXTO & PRONÚNCIA (ABRE EM NOVA ABA)</div>' +
          '<div class="esl-lookup-grid">' +
            '<a href="' + escAttr(ygUrl) + '" target="_blank" rel="noopener noreferrer" class="esl-lookup-btn is-yg">' +
              '<span>🎬 YouGlish</span><small>Vídeos reais</small>' +
            '</a>' +
            '<a href="' + escAttr(cbUrl) + '" target="_blank" rel="noopener noreferrer" class="esl-lookup-btn is-fv">' +
              '<span>📘 Cambridge</span><small>Áudio & Def.</small>' +
            '</a>' +
            '<a href="' + escAttr(rvUrl) + '" target="_blank" rel="noopener noreferrer" class="esl-lookup-btn is-rv">' +
              '<span>📖 Reverso</span><small>Frases EN/PT</small>' +
            '</a>' +
          '</div>' +
        '</div>' +
      '</div>';

    document.body.appendChild(wrap);
  }

  function renderCinemaSubsHtml(l) {
    const highlights = DEEP.cinemaHighlightsCache[l.code] || [];
    return l.phrases.map((p, idx) => {
      const blindCls = DEEP.cinemaMode === 'blind' ? ' blind' : '';
      const ipaDisplay = (DEEP.cinemaShowIpa && p.ipa)
        ? '<div class="esl-sub-ipa">' + escHtml(p.ipa) + '</div>'
        : '';
      const ptDisplay = DEEP.cinemaMode === 'en_pt' && p.pt
        ? '<div class="esl-sub-pt">' + escHtml(p.pt) + '</div>'
        : '';
      const enFormatted = formatEnWithHighlights(p.en, idx, highlights);

      return (
        '<div class="esl-sub-line' + (idx === DEEP.cinemaActiveIdx ? ' active' : '') + blindCls + '" id="eslCinSub_' + idx + '" onclick="ESL_DEEP.cinemaSeekLine(' + idx + ')">' +
          '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">' +
            '<div style="flex:1;min-width:0;">' +
              ipaDisplay +
              '<div class="esl-sub-en">' + enFormatted + '</div>' +
            '</div>' +
            '<button class="esl-mine-chip" title="Salvar frase inteira no 9_SRS_Geral_Acumulado" onclick="event.stopPropagation();ESL_DEEP.tapToMine(' + idx + ')">+ SRS</button>' +
          '</div>' +
          ptDisplay +
        '</div>'
      );
    }).join('');
  }

  function fetchCinemaHighlights(l) {
    if (!l || !l.phrases || !l.phrases.length) return;
    if (DEEP.cinemaHighlightsCache[l.code]) return;

    google.script.run
      .withSuccessHandler(res => {
        if (res && res.ok && Array.isArray(res.highlights)) {
          DEEP.cinemaHighlightsCache[l.code] = res.highlights;
          if (DEEP.activeView === 'cinema') {
            const box = document.getElementById('eslCinemaSubs');
            if (box) {
              box.innerHTML = renderCinemaSubsHtml(l);
              highlightCinemaLine(DEEP.cinemaActiveIdx, false);
            }
          }
        }
      })
      .withFailureHandler(() => {})
      .esl_getCinemaHighlights({
        partCode: l.code,
        phrases: l.phrases.map(p => ({ en: p.en }))
      });
  }

  function mineHighlightTerm(el, idx, term, ptShort, rawType) {
    const l = app().currentLesson();
    if (!l || !l.phrases[idx]) return;
    const p = l.phrases[idx];
    const key = String(term).toLowerCase();
    DEEP.cinemaSavedTerms[key] = true;

    const catKey = normalizeSrsCategory(rawType);
    const catMeta = SRS_CAT_META[catKey] || SRS_CAT_META.chunk;
    const enFinal = term + ' — ' + p.en;
    saveLocalSrsTag(enFinal, term, catMeta.label);

    if (el) {
      el.classList.add('is-saved');
      if (el.textContent.indexOf('✓') === -1) el.textContent = el.textContent + ' ✓';
    } else if (DEEP.activeView === 'cinema') {
      const box = document.getElementById('eslCinemaSubs');
      if (box) {
        box.innerHTML = renderCinemaSubsHtml(l);
        highlightCinemaLine(DEEP.cinemaActiveIdx, false);
      }
    }

    const ptFinal = ptShort ? (ptShort + (p.pt ? ' • ' + p.pt : '')) : (p.pt || '');
    app().showToast('⏳ Salvando "' + term + '" (' + catMeta.label + ') no SRS Geral...');

    google.script.run
      .withSuccessHandler(res => {
        if (res && res.srsGeralSummary) app().STATE.srsGeralSummary = res.srsGeralSummary;
        app().showToast('✅ "' + term + '" (' + catMeta.emoji + ' ' + catMeta.label + ') salvo no SRS Geral!');
      })
      .withFailureHandler(err => app().showToast('Erro ao salvar expressão: ' + err.message))
      .esl_tapToMineSrs({
        tema: app().STATE.videoTitle || l.title,
        parte: l.code,
        en: enFinal,
        pt: ptFinal,
        categoria: catMeta.label,
        trecho: term
      });
  }

  function openCinema() {
    stopAllMedia();
    ensureV9EnhancementStyles();
    DEEP.activeView = 'cinema';
    const l = app().currentLesson();
    if (!l || !l.phrases.length) {
      app().showToast('Nenhuma parte carregada para o Cinema.');
      return;
    }

    DEEP.cinemaActiveIdx = 0;
    DEEP.cinemaEcoPaused = false;
    const speedLabel = DEEP.cinemaSpeeds[DEEP.cinemaSpeedIdx] + 'x';
    const subsHtml = renderCinemaSubsHtml(l);

    const html =
      '<div class="esl-cinema-layout">' +
        '<div class="esl-cinema-video-wrap"><div id="eslCinemaYtDiv"></div></div>' +
        '<div class="esl-cinema-controls-card">' +
          '<div class="esl-cinema-btn-row">' +
            '<button class="esl-cinema-btn active" id="eslCinPlayBtn" onclick="ESL_DEEP.cinemaTogglePlay()">▶ Assistir ' + escHtml(l.code) + '</button>' +
            '<button class="esl-cinema-btn" onclick="ESL_DEEP.cinemaJump(-5)">⏪ -5s</button>' +
            '<button class="esl-cinema-btn" onclick="ESL_DEEP.cinemaJump(5)">+5s ⏩</button>' +
            '<button class="esl-cinema-btn" id="eslCinSpdBtn" onclick="ESL_DEEP.cinemaCycleSpeed()">' + speedLabel + '</button>' +
          '</div>' +
          '<div class="esl-cinema-btn-row">' +
            '<button class="esl-cinema-btn' + (DEEP.cinemaMode === 'en_pt' ? ' active' : '') + '" onclick="ESL_DEEP.cinemaSetMode(\'en_pt\')">👁️ EN+PT</button>' +
            '<button class="esl-cinema-btn' + (DEEP.cinemaMode === 'en' ? ' active' : '') + '" onclick="ESL_DEEP.cinemaSetMode(\'en\')">🎯 Só EN</button>' +
            '<button class="esl-cinema-btn' + (DEEP.cinemaMode === 'blind' ? ' active' : '') + '" onclick="ESL_DEEP.cinemaSetMode(\'blind\')">🙈 Blind</button>' +
            '<button class="esl-cinema-btn' + (DEEP.cinemaShowIpa ? ' active' : '') + '" id="eslCinIpaBtn" onclick="ESL_DEEP.cinemaToggleIpa()">🔤 IPA</button>' +
            '<button class="esl-cinema-btn' + (DEEP.cinemaEco ? ' active' : '') + '" id="eslCinEcoBtn" onclick="ESL_DEEP.cinemaToggleEco()">🗣️ Eco</button>' +
          '</div>' +
        '</div>' +
        '<div class="esl-cinema-subs-card" id="eslCinemaSubs">' + subsHtml + '</div>' +
      '</div>';

    renderShell('🎬 Cinema • ' + l.code, html, true);
    initCinemaPlayer(l);
    fetchCinemaHighlights(l);
  }

  function cinemaFindPhraseIdx(l, sec) {
    if (!l || !l.phrases || !l.phrases.length) return 0;
    const tSync = Math.max(0, Number(sec) || 0) - (DEEP.cinemaSyncOffset || 0);
    let fallback = 0;
    for (let i = 0; i < l.phrases.length; i++) {
      const p = l.phrases[i];
      if (tSync >= p.start && tSync < p.end) return i;
      if (tSync >= p.start) fallback = i;
    }
    return fallback;
  }

  function startCinemaMonitor() {
    cancelAnimationFrame(DEEP.cinemaRaf);
    DEEP.cinemaRaf = requestAnimationFrame(monitorCinema);
  }

  function cinemaSeekAndPlay(l, targetSec) {
    const yt = DEEP.cinemaPlayer;
    if (!l || !yt || !DEEP.cinemaReady) return;
    const target = Math.max(0, Number(targetSec) || 0);
    DEEP.cinemaSeekStartedAt = Date.now();
    try { yt.setPlaybackRate(DEEP.cinemaSpeeds[DEEP.cinemaSpeedIdx]); } catch (e) {}
    try {
      const st = yt.getPlayerState ? yt.getPlayerState() : -1;
      if (st === -1 || st === 5 || DEEP.cinemaLoadedVideoId !== l.youtubeId) {
        DEEP.cinemaLoadedVideoId = l.youtubeId;
        yt.loadVideoById({ videoId: l.youtubeId, startSeconds: target });
      } else {
        yt.seekTo(target, true);
        yt.playVideo();
      }
    } catch (e) {
      try { yt.seekTo(target, true); yt.playVideo(); } catch (e2) {}
    }
  }

  function initCinemaPlayer(l) {
    if (!l.youtubeId || typeof YT === 'undefined' || !YT.Player) return;
    DEEP.cinemaReady = false;
    DEEP.cinemaLoadedVideoId = l.youtubeId;
    const partStart = Math.max(0, Number(l.partStart || (l.phrases[0] ? l.phrases[0].start : 0)) || 0);

    DEEP.cinemaPlayer = new YT.Player('eslCinemaYtDiv', {
      videoId: l.youtubeId,
      playerVars: {
        playsinline: 1,
        rel: 0,
        modestbranding: 1,
        controls: 1,
        start: Math.floor(partStart)
      },
      events: {
        onReady: () => {
          DEEP.cinemaReady = true;
          try { DEEP.cinemaPlayer.setPlaybackRate(DEEP.cinemaSpeeds[DEEP.cinemaSpeedIdx]); } catch (e) {}
          if (partStart > 0) {
            try { DEEP.cinemaPlayer.cueVideoById({ videoId: l.youtubeId, startSeconds: partStart }); } catch (e) {}
          }
        },
        onStateChange: (e) => {
          if (DEEP.activeView !== 'cinema' || !DEEP.cinemaPlayer || !DEEP.cinemaReady) return;
          const currL = app().currentLesson();
          if (!currL || !currL.phrases.length) return;
          const btn = document.getElementById('eslCinPlayBtn');
          const pStart = Math.max(0, Number(currL.partStart || currL.phrases[0].start) || 0);

          if (e.data === YT.PlayerState.PLAYING) {
            DEEP.cinemaEcoPaused = false;
            const inGrace = (Date.now() - DEEP.cinemaSeekStartedAt) < 600;
            const curr = DEEP.cinemaPlayer.getCurrentTime ? (DEEP.cinemaPlayer.getCurrentTime() || 0) : pStart;

            if (!inGrace && curr < pStart - 1.5) {
              DEEP.cinemaSeekStartedAt = Date.now();
              try { DEEP.cinemaPlayer.seekTo(pStart, true); } catch (err) {}
            }

            if (!DEEP.cinemaPlaying) {
              DEEP.cinemaPlaying = true;
              app().startSessionRec(false);
              if (btn) btn.textContent = '⏸ Pausar';
            }
            startCinemaMonitor();
          } else if (e.data === YT.PlayerState.PAUSED) {
            if (DEEP.cinemaEcoPaused) return;
            DEEP.cinemaPlaying = false;
            cancelAnimationFrame(DEEP.cinemaRaf);
            if (btn) btn.textContent = '▶ Continuar';
          } else if (e.data === YT.PlayerState.ENDED) {
            const prog = loadProgress();
            prog.cinema = 100;
            saveProgress(prog);
            if (DEEP.cinemaPlaying) {
              DEEP.cinemaActiveIdx = 0;
              highlightCinemaLine(0, true);
              cinemaSeekAndPlay(currL, pStart);
              startCinemaMonitor();
            }
          }
        }
      }
    });
  }

  function stopCinema() {
    DEEP.cinemaPlaying = false;
    DEEP.cinemaEcoPaused = false;
    clearTimeout(DEEP.cinemaEcoTimer);
    cancelAnimationFrame(DEEP.cinemaRaf);
    if (DEEP.cinemaPlayer) {
      try { DEEP.cinemaPlayer.pauseVideo(); DEEP.cinemaPlayer.destroy(); } catch (e) {}
      DEEP.cinemaPlayer = null;
    }
    DEEP.cinemaReady = false;
    DEEP.cinemaLoadedVideoId = '';
  }

  function cinemaTogglePlay() {
    const l = app().currentLesson();
    if (!l || !DEEP.cinemaPlayer || !DEEP.cinemaReady) {
      app().showToast('Aguarde o player do Cinema carregar...');
      return;
    }
    app().startSessionRec(false);
    const btn = document.getElementById('eslCinPlayBtn');
    if (DEEP.cinemaPlaying) {
      DEEP.cinemaPlaying = false;
      DEEP.cinemaEcoPaused = false;
      clearTimeout(DEEP.cinemaEcoTimer);
      cancelAnimationFrame(DEEP.cinemaRaf);
      try { DEEP.cinemaPlayer.pauseVideo(); } catch (e) {}
      if (btn) btn.textContent = '▶ Continuar';
      return;
    }

    const pStart = Math.max(0, Number(l.partStart || l.phrases[0].start) || 0);
    const pEnd = Math.max(pStart + 1, Number(l.partEnd || l.phrases[l.phrases.length - 1].end) || (pStart + 60));
    const curr = DEEP.cinemaPlayer.getCurrentTime ? (DEEP.cinemaPlayer.getCurrentTime() || 0) : pStart;
    const startTarget = (curr < pStart - 0.5 || curr >= pEnd - 0.3) ? pStart : curr;

    DEEP.cinemaEcoPaused = false;
    clearTimeout(DEEP.cinemaEcoTimer);
    DEEP.cinemaPlaying = true;
    DEEP.cinemaActiveIdx = cinemaFindPhraseIdx(l, startTarget);
    highlightCinemaLine(DEEP.cinemaActiveIdx, true);

    if (btn) btn.textContent = '⏸ Pausar';
    cinemaSeekAndPlay(l, startTarget);
    startCinemaMonitor();
  }

  function monitorCinema() {
    if (!DEEP.cinemaPlaying || !DEEP.cinemaPlayer || !DEEP.cinemaReady || DEEP.activeView !== 'cinema') return;
    const l = app().currentLesson();
    if (!l || !l.phrases.length) return;

    const pStart = Math.max(0, Number(l.partStart || l.phrases[0].start) || 0);
    const pEnd = Math.max(pStart + 1, Number(l.partEnd || l.phrases[l.phrases.length - 1].end) || (pStart + 60));
    const curr = DEEP.cinemaPlayer.getCurrentTime ? (DEEP.cinemaPlayer.getCurrentTime() || 0) : pStart;
    const ytState = DEEP.cinemaPlayer.getPlayerState ? DEEP.cinemaPlayer.getPlayerState() : 1;
    const inSeekGrace = (Date.now() - DEEP.cinemaSeekStartedAt) < 600;

    if (!inSeekGrace && ytState === 1 && curr < pStart - 1.5) {
      DEEP.cinemaSeekStartedAt = Date.now();
      try { DEEP.cinemaPlayer.seekTo(pStart, true); } catch (e) {}
      DEEP.cinemaRaf = requestAnimationFrame(monitorCinema);
      return;
    }

    if (!inSeekGrace && ytState === 1 && curr >= pEnd - 0.1) {
      const prog = loadProgress();
      prog.cinema = 100;
      saveProgress(prog);
      DEEP.cinemaActiveIdx = 0;
      highlightCinemaLine(0, true);
      cinemaSeekAndPlay(l, pStart);
      app().showToast('🎬 Parte ' + l.code + ' concluída no Cinema! Reiniciando loop...');
    } else if (!inSeekGrace && ytState === 1) {
      const found = cinemaFindPhraseIdx(l, curr);
      if (found !== DEEP.cinemaActiveIdx) {
        if (DEEP.cinemaEco) {
          DEEP.cinemaActiveIdx = found;
          highlightCinemaLine(found, true);
          DEEP.cinemaEcoPaused = true;
          try { DEEP.cinemaPlayer.pauseVideo(); } catch (e) {}
          clearTimeout(DEEP.cinemaEcoTimer);
          DEEP.cinemaEcoTimer = setTimeout(() => {
            DEEP.cinemaEcoPaused = false;
            if (DEEP.cinemaPlaying && DEEP.cinemaPlayer && DEEP.activeView === 'cinema') {
              try { DEEP.cinemaPlayer.playVideo(); } catch (e) {}
              startCinemaMonitor();
            }
          }, 1800);
          return;
        }
        DEEP.cinemaActiveIdx = found;
        highlightCinemaLine(found, true);
      }
    }

    DEEP.cinemaRaf = requestAnimationFrame(monitorCinema);
  }

  function highlightCinemaLine(idx, shouldScroll) {
    const box = document.getElementById('eslCinemaSubs');
    if (!box) return;
    const lines = box.querySelectorAll('.esl-sub-line');
    let activeEl = null;
    lines.forEach((el, i) => {
      const isAct = i === idx;
      el.classList.toggle('active', isAct);
      if (isAct) activeEl = el;
    });
    if (activeEl && shouldScroll !== false) {
      const boxRect = box.getBoundingClientRect();
      const elRect = activeEl.getBoundingClientRect();
      const offsetInBox = (elRect.top - boxRect.top) + box.scrollTop;
      const targetTop = Math.max(0, offsetInBox - (box.clientHeight * 0.30));
      box.scrollTo({ top: targetTop, behavior: 'smooth' });
    }
  }

  function cinemaSeekLine(idx) {
    const l = app().currentLesson();
    if (!l || !l.phrases[idx]) return;
    if (DEEP.cinemaMode === 'blind') {
      const el = document.getElementById('eslCinSub_' + idx);
      if (el) el.classList.toggle('peek');
    }
    if (DEEP.cinemaPlayer && DEEP.cinemaReady) {
      app().startSessionRec(false);
      clearTimeout(DEEP.cinemaEcoTimer);
      DEEP.cinemaEcoPaused = false;
      DEEP.cinemaActiveIdx = idx;
      DEEP.cinemaPlaying = true;
      const btn = document.getElementById('eslCinPlayBtn');
      if (btn) btn.textContent = '⏸ Pausar';
      highlightCinemaLine(idx, true);
      cinemaSeekAndPlay(l, l.phrases[idx].start);
      startCinemaMonitor();
    }
  }

  function cinemaJump(delta) {
    const l = app().currentLesson();
    if (!l || !DEEP.cinemaPlayer || !DEEP.cinemaReady) return;
    const pStart = Math.max(0, Number(l.partStart || l.phrases[0].start) || 0);
    const pEnd = Math.max(pStart + 1, Number(l.partEnd || l.phrases[l.phrases.length - 1].end) || (pStart + 60));
    const curr = DEEP.cinemaPlayer.getCurrentTime ? (DEEP.cinemaPlayer.getCurrentTime() || pStart) : pStart;
    const target = Math.max(pStart, Math.min(pEnd - 0.5, curr + delta));

    DEEP.cinemaSeekStartedAt = Date.now();
    DEEP.cinemaActiveIdx = cinemaFindPhraseIdx(l, target);
    highlightCinemaLine(DEEP.cinemaActiveIdx, true);
    try { DEEP.cinemaPlayer.seekTo(target, true); } catch (e) {}
  }

  function cinemaCycleSpeed() {
    DEEP.cinemaSpeedIdx = (DEEP.cinemaSpeedIdx + 1) % DEEP.cinemaSpeeds.length;
    const spd = DEEP.cinemaSpeeds[DEEP.cinemaSpeedIdx];
    const btn = document.getElementById('eslCinSpdBtn');
    if (btn) btn.textContent = spd + 'x';
    if (DEEP.cinemaPlayer && DEEP.cinemaReady) {
      try { DEEP.cinemaPlayer.setPlaybackRate(spd); } catch (e) {}
    }
  }

  function cinemaSetMode(mode) {
    DEEP.cinemaMode = mode;
    const l = app().currentLesson();
    if (!l) return;
    const box = document.getElementById('eslCinemaSubs');
    if (box) {
      box.innerHTML = renderCinemaSubsHtml(l);
      highlightCinemaLine(DEEP.cinemaActiveIdx, false);
      const btns = document.querySelectorAll('.esl-cinema-controls-card .esl-cinema-btn');
      btns.forEach(b => {
        const oc = b.getAttribute('onclick') || '';
        if (oc.indexOf('cinemaSetMode') !== -1) {
          b.classList.toggle('active', oc.indexOf("'" + mode + "'") !== -1);
        }
      });
    } else {
      openCinema();
    }
  }

  function cinemaToggleIpa() {
    DEEP.cinemaShowIpa = !DEEP.cinemaShowIpa;
    const btn = document.getElementById('eslCinIpaBtn');
    if (btn) btn.classList.toggle('active', DEEP.cinemaShowIpa);
    const l = app().currentLesson();
    const box = document.getElementById('eslCinemaSubs');
    if (l && box) {
      box.innerHTML = renderCinemaSubsHtml(l);
      highlightCinemaLine(DEEP.cinemaActiveIdx, false);
    }
    app().showToast(DEEP.cinemaShowIpa ? '🔤 IPA Americano visível acima do inglês.' : '🔤 IPA Americano oculto.');
  }

  function cinemaToggleEco() {
    DEEP.cinemaEco = !DEEP.cinemaEco;
    if (!DEEP.cinemaEco) {
      clearTimeout(DEEP.cinemaEcoTimer);
      DEEP.cinemaEcoPaused = false;
    }
    const btn = document.getElementById('eslCinEcoBtn');
    if (btn) btn.classList.toggle('active', DEEP.cinemaEco);
    app().showToast(DEEP.cinemaEco ? '🗣️ Modo Eco ligado: pausa 1,8s a cada fala para Shadowing!' : '🗣️ Modo Eco desligado.');
  }

  function tapToMine(idx) {
    const l = app().currentLesson();
    if (!l || !l.phrases[idx]) return;
    const p = l.phrases[idx];
    saveLocalSrsTag(p.en, '', 'Chunk / Gramática');
    app().showToast('⏳ Salvando em 9_SRS_Geral_Acumulado...');
    google.script.run
      .withSuccessHandler(res => {
        if (res && res.srsGeralSummary) app().STATE.srsGeralSummary = res.srsGeralSummary;
        app().showToast('✅ Frase salva no 9_SRS_Geral_Acumulado!');
      })
      .withFailureHandler(err => app().showToast('Erro Tap-to-Mine: ' + err.message))
      .esl_tapToMineSrs({
        tema: app().STATE.videoTitle || l.title,
        parte: l.code,
        en: p.en,
        pt: p.pt || '',
        categoria: 'Chunk / Gramática',
        trecho: ''
      });
  }

  /* ==========================================================================
   * 5. PODCAST & ACERVO PERMANENTE (MP3 DO DRIVE + TEMPO ACUMULADO COL. J)
   * ========================================================================== */

  function ensurePodcastStyles() {
    if (document.getElementById('eslPodV9Styles')) return;
    const st = document.createElement('style');
    st.id = 'eslPodV9Styles';
    st.textContent =
      '.esl-pod-kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:10px;}' +
      '.esl-pod-kpi{background:var(--esl-card,#fff);border:1px solid var(--esl-border,#e2e8f0);border-radius:12px;padding:10px 12px;}' +
      '.esl-pod-kpi-lbl{font-size:11px;font-weight:700;color:var(--esl-muted,#64748b);text-transform:uppercase;}' +
      '.esl-pod-kpi-val{font-size:18px;font-weight:900;color:var(--esl-text,#0f172a);margin-top:2px;}' +
      '.esl-pod-player{background:var(--esl-card,#fff);border:1.5px solid var(--esl-primary,#4f46e5);border-radius:14px;padding:14px;margin-bottom:12px;}' +
      '.esl-pod-seek{width:100%;accent-color:var(--esl-primary,#4f46e5);cursor:pointer;margin:8px 0 4px;}' +
      '.esl-pod-times{display:flex;justify-content:space-between;font-size:11.5px;color:var(--esl-muted,#64748b);font-variant-numeric:tabular-nums;margin-bottom:10px;}' +
      '.esl-pod-filters{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;align-items:center;}' +
      '.esl-pod-search{flex:1;min-width:140px;padding:7px 10px;border-radius:9px;border:1px solid var(--esl-border,#cbd5e1);background:var(--esl-card,#fff);color:var(--esl-text,#0f172a);font-size:13px;}' +
      '.esl-pod-item{background:var(--esl-card,#fff);border:1px solid var(--esl-border,#e2e8f0);border-radius:12px;padding:11px 12px;margin-bottom:8px;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:10px;}' +
      '.esl-pod-item.is-selected{border-color:var(--esl-primary,#4f46e5);background:var(--esl-card-soft,#f8fafc);}' +
      '.esl-pod-item.is-done{border-left:4px solid var(--esl-success,#10b981);}' +
      '@media(max-width:520px){.esl-pod-kpis{grid-template-columns:1fr;}}';
    document.head.appendChild(st);
  }

  function fmtPodTime(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
  }

  function base64ToBlobUrl(base64, mime) {
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return URL.createObjectURL(new Blob([bytes], { type: mime || 'audio/mpeg' }));
  }

  function openPodcast() {
    stopAllMedia();
    ensurePodcastStyles();
    DEEP.activeView = 'podcast';
    DEEP.podTab = DEEP.podTab || 'current';
    DEEP.podStatusFilter = DEEP.podStatusFilter || 'all';
    DEEP.podSearch = DEEP.podSearch || '';
    DEEP.podSpeeds = [1.0, 1.15, 1.25, 1.5, 0.85];
    if (DEEP.podSpeedIdx === undefined) DEEP.podSpeedIdx = 0;
    if (DEEP.podLoop === undefined) DEEP.podLoop = false;
    DEEP.podAudioCache = DEEP.podAudioCache || {};

    renderShell(
      '🎧 Podcast & Acervo',
      '<div style="text-align:center;padding:34px;color:var(--esl-muted);">Carregando acervo permanente da aba <b>3_Lado_B_Midia</b>...</div>',
      true
    );

    podReload();
  }

  function podReload() {
    google.script.run
      .withSuccessHandler(res => {
        if (!res || !res.ok) {
          app().showToast('Erro ao carregar acervo de podcasts.');
          openPanel();
          return;
        }
        DEEP.podItems = res.items || [];
        DEEP.podCurrentVlog = res.currentVideoTitle || (app().STATE && app().STATE.videoTitle) || '';

        const filteredCurr = getFilteredPodcasts('current');
        if (DEEP.podTab === 'current' && !filteredCurr.length && DEEP.podItems.length) {
          DEEP.podTab = 'all';
        }
        if (!DEEP.podSelectedRow && DEEP.podItems.length) {
          const listNow = getFilteredPodcasts(DEEP.podTab);
          DEEP.podSelectedRow = (listNow[0] || DEEP.podItems[0]).row;
        }
        renderPodcastView();
      })
      .withFailureHandler(err => {
        app().showToast('Erro Podcast: ' + err.message);
        renderShell(
          '🎧 Podcast & Acervo',
          '<div class="esl-dict-card" style="text-align:center;padding:24px;">' +
            '<div style="font-size:26px;margin-bottom:8px;">⚠️</div>' +
            '<div style="font-weight:800;margin-bottom:6px;">Não foi possível ler a aba 3_Lado_B_Midia</div>' +
            '<div style="font-size:13px;color:var(--esl-muted);margin-bottom:14px;">' + escHtml(err.message) + '</div>' +
            '<button class="esl-cinema-btn active" onclick="ESL_DEEP.podReload()">🔄 Tentar Novamente</button>' +
          '</div>',
          true
        );
      })
      .esl_getPodcastLibrary();
  }

  function getFilteredPodcasts(tabOverride) {
    const items = DEEP.podItems || [];
    const tab = tabOverride || DEEP.podTab || 'all';
    const currTitle = String(DEEP.podCurrentVlog || '').toLowerCase().trim();
    const q = String(DEEP.podSearch || '').toLowerCase().trim();
    const stFilter = DEEP.podStatusFilter || 'all';

    return items.filter(it => {
      if (tab === 'current' && currTitle) {
        const v = String(it.vlog || '').toLowerCase();
        if (v.indexOf(currTitle) === -1 && currTitle.indexOf(v) === -1) return false;
      }
      if (stFilter === 'done' && !it.done) return false;
      if (stFilter === 'pending' && it.done) return false;
      if (q) {
        const hay = (it.part + ' ' + it.vlog + ' ' + it.notes).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function getSelectedPodcast() {
    const items = DEEP.podItems || [];
    return items.find(i => i.row === DEEP.podSelectedRow) || items[0] || null;
  }

  function renderPodcastView() {
    if (DEEP.activeView !== 'podcast') return;
    const items = DEEP.podItems || [];
    const totalCount = items.length;
    const doneCount = items.filter(i => i.done).length;
    const totalMin = items.reduce((acc, i) => acc + (Number(i.accMin) || 0), 0);
    const totalHours = (totalMin / 60).toFixed(1);

    if (!totalCount) {
      renderShell(
        '🎧 Podcast & Acervo',
        '<div class="esl-dict-card" style="text-align:center;padding:28px;">' +
          '<div style="font-size:34px;margin-bottom:8px;">🎙️</div>' +
          '<div style="font-size:17px;font-weight:900;margin-bottom:6px;">Seu acervo de podcasts está pronto!</div>' +
          '<div style="font-size:13.5px;color:var(--esl-muted);line-height:1.5;margin-bottom:16px;">' +
            'Abra a aba <b>3_Lado_B_Midia</b> na planilha de exercícios de inglês, preencha <b>Parte (Col. B)</b>, <b>Vlog/Tema (Col. C)</b> e cole o link MP3 do Google Drive na <b>Coluna E</b>.' +
          '</div>' +
          '<button class="esl-cinema-btn active" onclick="ESL_DEEP.podReload()">🔄 Atualizar Acervo</button>' +
        '</div>',
        true
      );
      return;
    }

    const sel = getSelectedPodcast();
    const speedLabel = DEEP.podSpeeds[DEEP.podSpeedIdx] + 'x';
    const isPlaying = Boolean(DEEP.podAudio && !DEEP.podAudio.paused && DEEP.podLoadedRow === (sel && sel.row));
    const currSec = (DEEP.podAudio && DEEP.podLoadedRow === (sel && sel.row)) ? (DEEP.podAudio.currentTime || 0) : 0;
    const durSec = (DEEP.podAudio && DEEP.podLoadedRow === (sel && sel.row) && isFinite(DEEP.podAudio.duration))
      ? DEEP.podAudio.duration
      : ((sel && sel.durationMin) ? sel.durationMin * 60 : 0);

    const kpisHtml =
      '<div class="esl-pod-kpis">' +
        '<div class="esl-pod-kpi"><div class="esl-pod-kpi-lbl">🎙️ Acervo</div><div class="esl-pod-kpi-val">' + totalCount + ' eps</div></div>' +
        '<div class="esl-pod-kpi"><div class="esl-pod-kpi-lbl">✅ Concluídos</div><div class="esl-pod-kpi-val">' + doneCount + ' / ' + totalCount + '</div></div>' +
        '<div class="esl-pod-kpi"><div class="esl-pod-kpi-lbl">⏱️ Exposição</div><div class="esl-pod-kpi-val">' + totalMin.toFixed(1) + 'm <small style="font-size:12px;color:var(--esl-muted);">(' + totalHours + 'h)</small></div></div>' +
      '</div>';

    const playerHtml = sel
      ? '<div class="esl-pod-player">' +
          '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:4px;">' +
            '<div>' +
              '<span class="esl-kpi-pill">' + escHtml(sel.part) + '</span> ' +
              (sel.done ? '<span class="esl-kpi-pill is-green">✓ Concluído</span>' : '<span class="esl-kpi-pill is-amber">Pendente</span>') +
              '<div style="font-size:16px;font-weight:900;margin-top:6px;">' + escHtml(sel.vlog) + '</div>' +
              '<div style="font-size:12px;color:var(--esl-muted);margin-top:2px;">' +
                'Acumulado: <b>' + sel.accMin + ' min</b> • Escutas: <b>' + sel.listens + '×</b>' +
                (sel.lastListen ? (' • Última: ' + escHtml(sel.lastListen)) : '') +
              '</div>' +
            '</div>' +
            '<a href="https://drive.google.com/file/d/' + escAttr(sel.driveId) + '/view" target="_blank" rel="noopener noreferrer" class="esl-nav-btn" style="text-decoration:none;white-space:nowrap;">🔗 Drive</a>' +
          '</div>' +
          '<input type="range" id="eslPodRange" class="esl-pod-seek" min="0" max="' + Math.max(1, Math.floor(durSec || 100)) + '" value="' + Math.floor(currSec) + '" oninput="ESL_DEEP.podSeek(this.value)" />' +
          '<div class="esl-pod-times"><span id="eslPodCurr">' + fmtPodTime(currSec) + '</span><span id="eslPodDur">' + (durSec ? fmtPodTime(durSec) : '--:--') + '</span></div>' +
          '<div class="esl-cinema-btn-row" style="margin-bottom:10px;">' +
            '<button class="esl-cinema-btn" onclick="ESL_DEEP.podJump(-10)">⏪ -10s</button>' +
            '<button class="esl-cinema-btn active" id="eslPodPlayBtn" onclick="ESL_DEEP.podTogglePlay()">' + (isPlaying ? '⏸ Pausar' : '▶ Ouvir MP3') + '</button>' +
            '<button class="esl-cinema-btn" onclick="ESL_DEEP.podJump(10)">+10s ⏩</button>' +
            '<button class="esl-cinema-btn" id="eslPodSpdBtn" onclick="ESL_DEEP.podCycleSpeed()">' + speedLabel + '</button>' +
            '<button class="esl-cinema-btn' + (DEEP.podLoop ? ' active' : '') + '" id="eslPodLoopBtn" onclick="ESL_DEEP.podToggleLoop()">🔁</button>' +
          '</div>' +
          '<button class="esl-cinema-btn active" id="eslPodDoneBtn" style="width:100%;background:var(--esl-success,#10b981);border-color:var(--esl-success,#10b981);color:#fff;" onclick="ESL_DEEP.podComplete()">' +
            (sel.done ? '➕ Registrar +1 Escuta & Tempo' : '✅ Marcar Completo & Registrar Tempo') +
          '</button>' +
        '</div>'
      : '';

    const tabsHtml =
      '<div class="esl-subtabs">' +
        '<button class="esl-subtab-btn' + (DEEP.podTab === 'current' ? ' active' : '') + '" onclick="ESL_DEEP.podSetTab(\'current\')">🎬 Vlog Atual</button>' +
        '<button class="esl-subtab-btn' + (DEEP.podTab === 'all' ? ' active' : '') + '" onclick="ESL_DEEP.podSetTab(\'all\')">📚 Todo o Acervo (' + totalCount + ')</button>' +
      '</div>';

    const filtersHtml =
      '<div class="esl-pod-filters">' +
        '<button class="esl-nav-btn' + (DEEP.podStatusFilter === 'all' ? ' active' : '') + '" onclick="ESL_DEEP.podSetFilter(\'all\')">Todos</button>' +
        '<button class="esl-nav-btn' + (DEEP.podStatusFilter === 'pending' ? ' active' : '') + '" onclick="ESL_DEEP.podSetFilter(\'pending\')">Pendentes</button>' +
        '<button class="esl-nav-btn' + (DEEP.podStatusFilter === 'done' ? ' active' : '') + '" onclick="ESL_DEEP.podSetFilter(\'done\')">Concluídos</button>' +
        '<input class="esl-pod-search" type="search" placeholder="Buscar parte ou tema..." value="' + escAttr(DEEP.podSearch || '') + '" oninput="ESL_DEEP.podSetSearch(this.value)" />' +
        '<button class="esl-nav-btn" title="Atualizar lista" onclick="ESL_DEEP.podReload()">🔄</button>' +
      '</div>';

    const list = getFilteredPodcasts();
    const listHtml = list.length
      ? list.map(it =>
          '<div class="esl-pod-item' + (sel && it.row === sel.row ? ' is-selected' : '') + (it.done ? ' is-done' : '') + '" onclick="ESL_DEEP.podSelect(' + it.row + ')">' +
            '<div style="min-width:0;flex:1;">' +
              '<div style="font-size:14px;font-weight:800;">' + escHtml(it.part) + ' • ' + escHtml(it.vlog) + '</div>' +
              '<div style="font-size:12px;color:var(--esl-muted);margin-top:2px;">' +
                (it.durationMin ? (it.durationMin + 'm • ') : '') +
                'Acumulado: ' + it.accMin + 'm • ' + it.listens + '×' +
              '</div>' +
            '</div>' +
            '<span class="esl-kpi-pill' + (it.done ? ' is-green' : '') + '">' + (it.done ? '✓' : '▶') + '</span>' +
          '</div>'
        ).join('')
      : '<div class="esl-dict-card" style="text-align:center;color:var(--esl-muted);">Nenhum episódio neste filtro.</div>';

    renderShell('🎧 Podcast & Acervo', kpisHtml + playerHtml + tabsHtml + filtersHtml + listHtml, true);
  }

  function stopPodcast() {
    DEEP.podPlaying = false;
    clearInterval(DEEP.podTicker);
    if (DEEP.podAudio) {
      try { DEEP.podAudio.pause(); } catch (e) {}
    }
    const btn = document.getElementById('eslPodPlayBtn');
    if (btn) btn.textContent = '▶ Ouvir MP3';
  }

  function podSelect(row) {
    if (DEEP.podSelectedRow !== row) {
      stopPodcast();
      DEEP.podSelectedRow = row;
      DEEP.podSessionSec = 0;
    }
    renderPodcastView();
  }

  function podSetTab(tab) {
    DEEP.podTab = tab;
    renderPodcastView();
  }

  function podSetFilter(f) {
    DEEP.podStatusFilter = f;
    renderPodcastView();
  }

  function podSetSearch(val) {
    DEEP.podSearch = val;
    renderPodcastView();
  }

  function startPodUiTicker() {
    clearInterval(DEEP.podTicker);
    DEEP.podTicker = setInterval(() => {
      const a = DEEP.podAudio;
      if (!a || a.paused || DEEP.activeView !== 'podcast') return;
      DEEP.podSessionSec = (DEEP.podSessionSec || 0) + 0.5;
      const rng = document.getElementById('eslPodRange');
      const cur = document.getElementById('eslPodCurr');
      const dur = document.getElementById('eslPodDur');
      if (isFinite(a.duration) && a.duration > 0) {
        if (rng) { rng.max = Math.floor(a.duration); rng.value = Math.floor(a.currentTime); }
        if (dur) dur.textContent = fmtPodTime(a.duration);
      }
      if (cur) cur.textContent = fmtPodTime(a.currentTime);
    }, 500);
  }

  function bindAndPlayAudio(srcUrl, sel) {
    if (!DEEP.podAudio) DEEP.podAudio = new Audio();
    const a = DEEP.podAudio;
    a.src = srcUrl;
    a.playbackRate = DEEP.podSpeeds[DEEP.podSpeedIdx];
    a.loop = Boolean(DEEP.podLoop);
    DEEP.podLoadedRow = sel.row;
    DEEP.podStartTimeStr = new Date().toTimeString().slice(0, 5);

    a.onended = () => {
      if (DEEP.podLoop) return;
      stopPodcast();
      app().showToast('🎧 Episódio finalizado! Clique em ✅ Marcar Completo para registrar o tempo.');
    };
    a.onerror = () => {
      stopPodcast();
      app().showToast('⚠️ Não foi possível reproduzir aqui. Use o botão 🔗 Drive.');
    };

    a.play().then(() => {
      DEEP.podPlaying = true;
      const btn = document.getElementById('eslPodPlayBtn');
      if (btn) btn.textContent = '⏸ Pausar';
      startPodUiTicker();
    }).catch(() => {
      app().showToast('Toque novamente em ▶ Ouvir MP3 para iniciar o áudio.');
    });
  }

  function podTogglePlay() {
    const sel = getSelectedPodcast();
    if (!sel || !sel.driveId) {
      app().showToast('Nenhum link MP3 do Drive cadastrado nesta linha.');
      return;
    }

    if (DEEP.podAudio && DEEP.podLoadedRow === sel.row) {
      if (!DEEP.podAudio.paused) {
        stopPodcast();
      } else {
        DEEP.podAudio.playbackRate = DEEP.podSpeeds[DEEP.podSpeedIdx];
        DEEP.podAudio.loop = Boolean(DEEP.podLoop);
        DEEP.podAudio.play().then(() => {
          DEEP.podPlaying = true;
          const btn = document.getElementById('eslPodPlayBtn');
          if (btn) btn.textContent = '⏸ Pausar';
          startPodUiTicker();
        });
      }
      return;
    }

    if (DEEP.podAudioCache[sel.driveId]) {
      bindAndPlayAudio(DEEP.podAudioCache[sel.driveId], sel);
      return;
    }

    const btn = document.getElementById('eslPodPlayBtn');
    if (btn) btn.textContent = '⏳ Baixando MP3...';
    app().showToast('⏳ Carregando MP3 do Google Drive...');

    google.script.run
      .withSuccessHandler(res => {
        if (!res || !res.ok) {
          if (btn) btn.textContent = '▶ Ouvir MP3';
          app().showToast('Erro ao carregar MP3.');
          return;
        }
        const srcUrl = res.mode === 'base64'
          ? base64ToBlobUrl(res.base64, res.mime)
          : res.streamUrl;
        DEEP.podAudioCache[sel.driveId] = srcUrl;
        bindAndPlayAudio(srcUrl, sel);
      })
      .withFailureHandler(err => {
        if (btn) btn.textContent = '▶ Ouvir MP3';
        app().showToast('Erro Drive MP3: ' + err.message);
      })
      .esl_getPodcastAudio(sel.driveId);
  }

  function podJump(delta) {
    if (!DEEP.podAudio || DEEP.podLoadedRow !== DEEP.podSelectedRow) return;
    const dur = isFinite(DEEP.podAudio.duration) ? DEEP.podAudio.duration : 99999;
    DEEP.podAudio.currentTime = Math.max(0, Math.min(dur, (DEEP.podAudio.currentTime || 0) + delta));
  }

  function podSeek(val) {
    if (!DEEP.podAudio || DEEP.podLoadedRow !== DEEP.podSelectedRow) return;
    DEEP.podAudio.currentTime = Number(val) || 0;
  }

  function podCycleSpeed() {
    DEEP.podSpeedIdx = (DEEP.podSpeedIdx + 1) % DEEP.podSpeeds.length;
    const spd = DEEP.podSpeeds[DEEP.podSpeedIdx];
    const btn = document.getElementById('eslPodSpdBtn');
    if (btn) btn.textContent = spd + 'x';
    if (DEEP.podAudio) DEEP.podAudio.playbackRate = spd;
  }

  function podToggleLoop() {
    DEEP.podLoop = !DEEP.podLoop;
    const btn = document.getElementById('eslPodLoopBtn');
    if (btn) btn.classList.toggle('active', DEEP.podLoop);
    if (DEEP.podAudio) DEEP.podAudio.loop = DEEP.podLoop;
  }

  function podComplete() {
    const sel = getSelectedPodcast();
    if (!sel) return;

    const btn = document.getElementById('eslPodDoneBtn');
    if (btn) btn.textContent = '⏳ Registrando tempo...';

    const durFromAudio = (DEEP.podAudio && DEEP.podLoadedRow === sel.row && isFinite(DEEP.podAudio.duration))
      ? Number((DEEP.podAudio.duration / 60).toFixed(1))
      : 0;
    const listenedMin = Number(((DEEP.podSessionSec || 0) / 60).toFixed(1));
    const minutesToLog = listenedMin >= 1 ? listenedMin : (durFromAudio || sel.durationMin || 5);

    google.script.run
      .withSuccessHandler(res => {
        if (!res || !res.ok) {
          app().showToast('Erro ao registrar podcast.');
          renderPodcastView();
          return;
        }
        sel.done = true;
        sel.listens = res.listens;
        sel.accMin = res.accMin;
        sel.lastListen = res.lastListen;
        DEEP.podSessionSec = 0;

        const prog = loadProgress();
        prog.podcast = 100;
        saveProgress(prog);
        launchConfetti();
        app().showToast('✅ +' + res.loggedMin + ' min salvos em 3_Lado_B_Midia (Col. J) e Telemetria!');
        renderPodcastView();
      })
      .withFailureHandler(err => {
        app().showToast('Erro ao salvar conclusão: ' + err.message);
        renderPodcastView();
      })
      .esl_completePodcast({
        row: sel.row,
        part: sel.part,
        vlog: sel.vlog,
        minutes: minutesToLog,
        durationMin: durFromAudio,
        startTimeStr: DEEP.podStartTimeStr || new Date().toTimeString().slice(0, 5)
      });
  }
  /* ==========================================================================
   * 6. HUB DE EXERCÍCIOS (14 PÍLULAS NUMERADAS + TRAVA ≥ 85%)
   * ========================================================================== */

  function openExercisesHub() {
    stopAllMedia();
    DEEP.activeView = 'exercises';
    const l = app().currentLesson();
    const prog = loadProgress();

    const pillsHtml = PILLS_META.map((m, idx) => {
      const score = Number(prog.pills[m.id] || 0);
      const passed = score >= 85;
      const unlocked = isPillUnlocked(idx);
      const cls = 'esl-ex-pill' + (passed ? ' passed' : (!unlocked ? ' locked' : ''));
      const badge = passed ? ('✅ ' + score + '%') : (unlocked ? (score > 0 ? score + '%' : '▶ Abrir') : '🔒 ≥85%');

      return (
        '<button class="' + cls + '" onclick="ESL_DEEP.openExercisePill(\'' + m.id + '\',' + idx + ')">' +
          '<div class="esl-ex-num">' + m.num + '</div>' +
          '<div class="esl-ex-info">' +
            '<div class="esl-ex-name">' + escHtml(m.name) + '</div>' +
            '<div class="esl-ex-meta">' + escHtml(m.sub) + ' • <b>' + badge + '</b></div>' +
          '</div>' +
        '</button>'
      );
    }).join('');

    renderShell('📝 Exercícios (14 Pílulas) • ' + (l ? l.code : 'P01'), '<div class="esl-ex-hub-grid">' + pillsHtml + '</div>', true);
  }

  function openExercisePill(modId, idx, forceRefresh) {
    if (!isPillUnlocked(idx)) {
      app().showToast('🔒 Conclua a Pílula ' + idx + ' com pelo menos 85% para desbloquear esta!');
      return;
    }
    const l = app().currentLesson();
    if (!l || !l.phrases.length) return;
    DEEP.exActiveMod = modId;
    const meta = PILLS_META[idx];
    const cacheKey = l.code + '_' + modId;

    if (!forceRefresh && DEEP.exCache[cacheKey]) {
      renderExerciseContent(meta, DEEP.exCache[cacheKey]);
      return;
    }

    renderShell(
      meta.num + ' · ' + meta.name,
      '<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:30px;">' +
        '<div class="esl-loading-wrap" style="width:220px;">' +
          '<span class="esl-loading-text">GERANDO PÍLULA ' + meta.num + '...</span>' +
          '<div class="esl-loading-track"><div class="esl-loading-fill" style="width:65%;"></div></div>' +
        '</div>' +
        '<div style="font-size:12.5px;color:var(--esl-muted);text-align:center;">Lendo cache da planilha ou gerando sob demanda via Gemini...</div>' +
      '</div>',
      true
    );

    google.script.run
      .withSuccessHandler(res => {
        if (!res || !res.ok || !res.data) {
          app().showToast('Erro ao carregar pílula.');
          openExercisesHub();
          return;
        }
        DEEP.exCache[cacheKey] = res.data;
        renderExerciseContent(meta, res.data);
      })
      .withFailureHandler(err => {
        app().showToast('Erro IA: ' + err.message);
        openExercisesHub();
      })
      .esl_getExerciseModule({
        partCode: l.code,
        moduleId: modId,
        forceRefresh: Boolean(forceRefresh),
        phrases: l.phrases.map(p => ({ en: p.en, pt: p.pt || '' }))
      });
  }

  function renderExerciseContent(meta, data) {
    if (meta.id === 'b6') return renderReadingModule(meta, data);
    if (meta.id === 'b7') return renderGrammarModule(meta, data, 'explain');
    if (meta.id === 'b11' || meta.id === 'b12' || meta.id === 'b13') return renderExhaustiveModule(meta, data);
    if (meta.id === 'b14') return renderP14Module(meta, data, 'linking');
    return renderStandardQuiz(meta, data.questions || [], meta.id);
  }

  /* --- PÍLULA 6: LEITURA EXPANDIDA + HOLOFOTE DUPLO + LOOPING --- */
  function renderReadingModule(meta, data) {
    const pairs = (data && data.pairs) || [];
    DEEP.readIdx = 0;

    const enHtml = pairs.map((p, i) =>
      '<span class="esl-read-sent' + (i === 0 ? ' spotlight' : '') + '" id="eslReadEn_' + i + '" onclick="ESL_DEEP.readSelect(' + i + ')">' + escHtml(p.en) + ' </span>'
    ).join('');

    const ptHtml = pairs.map((p, i) =>
      '<span class="esl-read-sent' + (i === 0 ? ' spotlight' : '') + '" id="eslReadPt_' + i + '" onclick="ESL_DEEP.readSelect(' + i + ')">' + escHtml(p.pt) + ' </span>'
    ).join('');

    const html =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">' +
        '<button class="esl-nav-btn" onclick="ESL_DEEP.openExercisesHub()">← 14 Pílulas</button>' +
        '<div style="display:flex;gap:6px;">' +
          '<button class="esl-nav-btn" id="eslReadLoopBtn" onclick="ESL_DEEP.toggleReadLoop()">🔁 Loop</button>' +
          '<button class="esl-nav-btn" onclick="ESL_DEEP.completeReading()">✅ Concluir (100%)</button>' +
        '</div>' +
      '</div>' +
      '<div class="esl-reading-stack">' +
        '<div class="esl-reading-card">' +
          '<div style="font-size:12px;font-weight:800;color:var(--esl-primary);">🇺🇸 INGLÊS — Toque na frase para ouvir</div>' +
          '<div class="esl-reading-scroll">' + enHtml + '</div>' +
        '</div>' +
        '<div class="esl-reading-card">' +
          '<div style="font-size:12px;font-weight:800;color:var(--esl-success);">🇧🇷 PORTUGUÊS — Holofote sincronizado</div>' +
          '<div class="esl-reading-scroll">' + ptHtml + '</div>' +
        '</div>' +
      '</div>';

    renderShell('6 · ' + (data.title || 'Leitura Expandida'), html, true);
    DEEP._readPairs = pairs;
  }

  function readSelect(idx) {
    const pairs = DEEP._readPairs || [];
    if (!pairs[idx]) return;
    DEEP.readIdx = idx;
    pairs.forEach((_, i) => {
      const e = document.getElementById('eslReadEn_' + i);
      const p = document.getElementById('eslReadPt_' + i);
      if (e) e.classList.toggle('spotlight', i === idx);
      if (p) p.classList.toggle('spotlight', i === idx);
    });
    const u = new SpeechSynthesisUtterance(pairs[idx].en);
    u.lang = 'en-US';
    u.rate = 0.95;
    u.onend = () => {
      if (DEEP.readLooping && DEEP.activeView === 'exercises') readSelect(idx);
    };
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  }

  function toggleReadLoop() {
    DEEP.readLooping = !DEEP.readLooping;
    const b = document.getElementById('eslReadLoopBtn');
    if (b) b.style.borderColor = DEEP.readLooping ? 'var(--esl-primary)' : '';
    app().showToast(DEEP.readLooping ? '🔁 Looping da frase ligado!' : '🔁 Looping desligado.');
  }

  function completeReading() {
    markPillScore('b6', 100);
    app().showToast('✅ Leitura concluída (100%)!');
    openExercisesHub();
  }

  /* --- PÍLULA 7: GRAMÁTICA & RAIO-X (CARDS CLICÁVEIS + APROFUNDAMENTO + FILA 10Q) --- */

  function getNextPendingGrammarIdx(topics) {
    const prog = loadProgress();
    for (let i = 0; i < topics.length; i++) {
      const k = getTopicKey(topics[i], i);
      if (Number(prog.b7Topics[k] || 0) < 85) return i;
    }
    return 0;
  }

  function renderGrammarModule(meta, data, tab) {
    const topics = (data && data.topics) || [];
    const prog = loadProgress();
    const doneCount = topics.filter((t, i) => Number(prog.b7Topics[getTopicKey(t, i)] || 0) >= 85).length;

    const tabsHtml =
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">' +
        '<button class="esl-nav-btn" onclick="ESL_DEEP.openExercisesHub()">← 14 Pílulas</button>' +
        '<span style="font-size:12px;font-weight:800;color:var(--esl-primary);">Concluídos: ' + doneCount + '/' + topics.length + '</span>' +
      '</div>' +
      '<div class="esl-subtabs">' +
        '<button class="esl-subtab-btn' + (tab === 'explain' ? ' active' : '') + '" onclick="ESL_DEEP.switchGrammarTab(\'explain\')">📖 Explicação (' + topics.length + ')</button>' +
        '<button class="esl-subtab-btn' + (tab === 'praticar' ? ' active' : '') + '" onclick="ESL_DEEP.switchGrammarTab(\'praticar\')">🎯 Praticar (10q)</button>' +
      '</div>';

    DEEP._grammarData = data;
    DEEP._grammarMeta = meta;
    DEEP._grammarTabsHtml = tabsHtml;

    if (tab === 'praticar') {
      if (!topics.length) {
        const fallbackQs = ((data && data.praticar) || []).map(q => ({
          prompt: q.question,
          options: q.options || [],
          answerIndex: q.answerIndex || 0,
          explanation: q.tip || ''
        }));
        renderStandardQuiz(meta, fallbackQs, 'b7', tabsHtml);
        return;
      }
      const nextIdx = getNextPendingGrammarIdx(topics);
      openGrammarTopicPractice(nextIdx);
      return;
    }

    const cards = topics.map((t, idx) => {
      const tKey = getTopicKey(t, idx);
      const score = Number(prog.b7Topics[tKey] || 0);
      const isDone = score >= 85;
      const badgeHtml = isDone
        ? '<span class="esl-kpi-pill is-green">✓ ' + score + '%</span>'
        : '<span class="esl-kpi-pill">Tópico ' + (idx + 1) + ' • Abrir ▶</span>';

      const ytBtn = t.videoUrl
        ? '<a href="' + escAttr(t.videoUrl) + '" target="_blank" rel="noopener noreferrer" class="esl-nav-btn" style="text-decoration:none;display:inline-flex;align-items:center;gap:4px;margin-top:8px;" onclick="event.stopPropagation();">' +
            '▶ Aula no YouTube' + (t.videoCanal ? ' (' + escHtml(t.videoCanal) + ')' : '') + ' ↗' +
          '</a>'
        : '';

      return (
        '<div class="esl-dict-card" style="margin-bottom:10px;cursor:pointer;' + (isDone ? 'border-color:var(--esl-success);' : '') + '" onclick="ESL_DEEP.openGrammarDeepDive(' + idx + ')">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">' +
            '<div style="font-size:15px;font-weight:800;color:var(--esl-primary);">' + (idx + 1) + '. ' + escHtml(t.title) + '</div>' +
            badgeHtml +
          '</div>' +
          '<div style="font-size:13.5px;line-height:1.5;margin-bottom:8px;">' + escHtml(t.explanation) + '</div>' +
          '<div style="padding:8px 10px;border-radius:8px;background:var(--esl-card-soft);font-size:13px;">' +
            '<b>🇺🇸</b> ' + escHtml(t.exampleEn) + '<br><span style="color:var(--esl-muted);">🇧🇷 ' + escHtml(t.examplePt) + '</span>' +
          '</div>' +
          ytBtn +
        '</div>'
      );
    }).join('');

    renderShell('7 · Gramática & Raio-X', tabsHtml + cards, true);
  }

  function openGrammarDeepDive(idx) {
    const data = DEEP._grammarData;
    const topics = (data && data.topics) || [];
    const t = topics[idx];
    if (!t) return;

    const prog = loadProgress();
    const tKey = getTopicKey(t, idx);
    const score = Number(prog.b7Topics[tKey] || 0);
    const isDone = score >= 85;
    const extras = Array.isArray(t.extraExamples) ? t.extraExamples : [];

    const extrasHtml = extras.length
      ? '<div style="margin-top:14px;">' +
          '<div style="font-size:12.5px;font-weight:800;color:var(--esl-primary);margin-bottom:6px;">💡 MAIS EXEMPLOS NATIVOS (EN-US)</div>' +
          extras.map(ex =>
            '<div style="padding:9px 11px;border-radius:8px;background:var(--esl-card-soft);font-size:13.5px;margin-bottom:6px;">' +
              '<b>🇺🇸</b> ' + escHtml(ex.en) + '<br><span style="color:var(--esl-muted);">🇧🇷 ' + escHtml(ex.pt) + '</span>' +
            '</div>'
          ).join('') +
        '</div>'
      : '';

    const ytBtn = t.videoUrl
      ? '<a href="' + escAttr(t.videoUrl) + '" target="_blank" rel="noopener noreferrer" class="esl-cinema-btn" style="width:100%;text-align:center;text-decoration:none;display:block;box-sizing:border-box;margin-bottom:8px;">' +
          '▶ Assistir Aula no YouTube' + (t.videoCanal ? ' — ' + escHtml(t.videoCanal) : '') + ' ↗' +
        '</a>'
      : '';

    const html =
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">' +
        '<button class="esl-nav-btn" onclick="ESL_DEEP.switchGrammarTab(\'explain\')">← Voltar aos Tópicos</button>' +
        (isDone ? '<span class="esl-kpi-pill is-green">✓ Concluído (' + score + '%)</span>' : '<span class="esl-kpi-pill">Tópico ' + (idx + 1) + '/' + topics.length + '</span>') +
      '</div>' +
      '<div class="esl-dict-card">' +
        '<div style="font-size:18px;font-weight:900;color:var(--esl-primary);margin-bottom:10px;">' + escHtml(t.title) + '</div>' +
        '<div style="font-size:14.5px;line-height:1.65;white-space:pre-line;margin-bottom:14px;">' + escHtml(t.deepDive || t.explanation) + '</div>' +
        '<div style="padding:10px 12px;border-radius:10px;background:var(--esl-card-soft);border-left:3px solid var(--esl-primary);font-size:13.5px;">' +
          '<div style="font-size:11.5px;font-weight:800;color:var(--esl-primary);margin-bottom:4px;">🎬 EXEMPLO DO VLOG</div>' +
          '<b>🇺🇸</b> ' + escHtml(t.exampleEn) + '<br><span style="color:var(--esl-muted);">🇧🇷 ' + escHtml(t.examplePt) + '</span>' +
        '</div>' +
        extrasHtml +
        '<div style="margin-top:16px;">' +
          ytBtn +
          '<button class="esl-cinema-btn active" style="width:100%;" onclick="ESL_DEEP.openGrammarTopicPractice(' + idx + ')">🎯 Praticar 10 Exercícios deste Tópico</button>' +
        '</div>' +
      '</div>';

    renderShell('7 · Aprofundamento', html, true);
  }

  function openGrammarTopicPractice(idx, forceRefresh) {
    const l = app().currentLesson();
    const data = DEEP._grammarData;
    const topics = (data && data.topics) || [];
    const t = topics[idx];
    if (!l || !t) return;

    const tKey = getTopicKey(t, idx);
    const cacheKey = l.code + '_b7_prac_' + tKey;

    const headerHtml =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">' +
        '<button class="esl-nav-btn" onclick="ESL_DEEP.switchGrammarTab(\'explain\')">← Tópicos</button>' +
        '<span class="esl-kpi-pill">Foco ' + (idx + 1) + '/' + topics.length + ': ' + escHtml(t.title) + '</span>' +
      '</div>';

    function launchPractice(practiceData) {
      const qs = ((practiceData && practiceData.questions) || []).map(q => ({
        badge: t.title,
        prompt: q.question || q.prompt,
        options: q.options || [],
        answerIndex: q.answerIndex || 0,
        explanation: q.tip || q.explanation || ''
      }));
      renderStandardQuiz(DEEP._grammarMeta, qs, 'b7', headerHtml, {
        b7TopicIdx: idx,
        b7TopicKey: tKey,
        b7TopicTitle: t.title,
        b7TotalTopics: topics.length
      });
    }

    if (!forceRefresh && DEEP.exCache[cacheKey]) {
      launchPractice(DEEP.exCache[cacheKey]);
      return;
    }

    renderShell(
      '7 · Praticar (' + (idx + 1) + '/' + topics.length + ')',
      headerHtml +
      '<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:30px;">' +
        '<div class="esl-loading-wrap" style="width:240px;">' +
          '<span class="esl-loading-text">GERANDO 10 EXERCÍCIOS...</span>' +
          '<div class="esl-loading-track"><div class="esl-loading-fill" style="width:65%;"></div></div>' +
        '</div>' +
        '<div style="font-size:13px;color:var(--esl-muted);text-align:center;">Foco exclusivo: <b>' + escHtml(t.title) + '</b></div>' +
      '</div>',
      true
    );

    google.script.run
      .withSuccessHandler(res => {
        if (!res || !res.ok || !res.data || !Array.isArray(res.data.questions)) {
          app().showToast('Erro ao gerar prática do tópico.');
          switchGrammarTab('explain');
          return;
        }
        DEEP.exCache[cacheKey] = res.data;
        launchPractice(res.data);
      })
      .withFailureHandler(err => {
        app().showToast('Erro IA: ' + err.message);
        switchGrammarTab('explain');
      })
      .esl_getGrammarTopicPractice({
        partCode: l.code,
        topicKey: tKey,
        topicTitle: t.title,
        explanation: t.explanation || '',
        forceRefresh: Boolean(forceRefresh),
        phrases: l.phrases.map(p => ({ en: p.en }))
      });
  }

  function switchGrammarTab(tab) {
    renderGrammarModule(DEEP._grammarMeta, DEEP._grammarData, tab);
  }

  /* --- PÍLULAS 11, 12, 13: PHRASAL VERBS / COLLOCATIONS / IDIOMS (10x POR ITEM) --- */
  function renderExhaustiveModule(meta, data) {
    const items = (data && data.items) || [];
    if (!items.length) {
      markPillScore(meta.id, 100);
      renderShell(
        meta.num + ' · ' + meta.name,
        '<div class="esl-dict-card" style="text-align:center;padding:28px;">' +
          '<div style="font-size:28px;margin-bottom:8px;">🔍</div>' +
          '<div style="font-size:16px;font-weight:800;">Nenhum item encontrado nesta fatia</div>' +
          '<div style="font-size:13px;color:var(--esl-muted);margin:8px 0 16px;">A varredura fiel não identificou ocorrências reais aqui. Pílula liberada automaticamente (100%).</div>' +
          '<button class="esl-cinema-btn active" onclick="ESL_DEEP.openExercisesHub()">← Voltar às 14 Pílulas</button>' +
        '</div>',
        true
      );
      return;
    }

    const flatQuestions = [];
    items.forEach(item => {
      (item.exercises || []).forEach(ex => {
        flatQuestions.push({
          badge: item.term + ' (' + item.meaningPt + ')',
          prompt: ex.prompt,
          options: ex.options || [],
          answerIndex: ex.answerIndex || 0,
          explanation: ex.explanation || ''
        });
      });
    });

    const headerNote =
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">' +
        '<button class="esl-nav-btn" onclick="ESL_DEEP.openExercisesHub()">← 14 Pílulas</button>' +
        '<span style="font-size:12px;font-weight:700;color:var(--esl-primary);">' + items.length + ' item(ns) × 10 = ' + flatQuestions.length + ' exercícios</span>' +
      '</div>';

    renderStandardQuiz(meta, flatQuestions, meta.id, headerNote);
  }

  /* --- PÍLULA 14: CONNECTED SPEECH (5x) + DITADO DE OUTPUT ESCRITO (10 FRASES) --- */
  function renderP14Module(meta, data, tab) {
    DEEP._p14Meta = meta;
    DEEP._p14Data = data;
    const linking = (data && data.linking) || [];
    const dictation = (data && data.dictation) || [];

    const tabsHtml =
      '<div style="display:flex;justify-content:space-between;margin-bottom:8px;">' +
        '<button class="esl-nav-btn" onclick="ESL_DEEP.openExercisesHub()">← 14 Pílulas</button>' +
      '</div>' +
      '<div class="esl-subtabs">' +
        '<button class="esl-subtab-btn' + (tab === 'linking' ? ' active' : '') + '" onclick="ESL_DEEP.switchP14Tab(\'linking\')">🔗 Linking & Pronúncia (5×)</button>' +
        '<button class="esl-subtab-btn' + (tab === 'dictation' ? ' active' : '') + '" onclick="ESL_DEEP.switchP14Tab(\'dictation\')">✍️ Ditado (' + dictation.length + ')</button>' +
      '</div>';

    if (tab === 'dictation') {
      DEEP._dictIdx = 0;
      DEEP._dictHits = 0;
      renderDictationStep(tabsHtml);
      return;
    }

    const qs = [];
    linking.forEach(item => {
      (item.exercises || []).forEach(ex => {
        qs.push({
          badge: item.pattern + ' (' + item.spokenForm + ' → ' + item.standardForm + ')',
          prompt: ex.prompt,
          options: ex.options || [],
          answerIndex: ex.answerIndex || 0,
          explanation: ex.explanation || item.tipPt || ''
        });
      });
    });

    if (!qs.length) {
      renderShell('14 · Connected Speech & Ditado', tabsHtml + '<div class="esl-dict-card">Nenhum caso de linking detectado. Clique em <b>✍️ Ditado</b> acima!</div>', true);
      return;
    }
    renderStandardQuiz(meta, qs, 'b14', tabsHtml);
  }

  function switchP14Tab(tab) {
    renderP14Module(DEEP._p14Meta, DEEP._p14Data, tab);
  }

  function renderDictationStep(tabsHtml) {
    const list = (DEEP._p14Data && DEEP._p14Data.dictation) || [];
    const idx = DEEP._dictIdx || 0;

    if (idx >= list.length) {
      const pct = list.length ? Math.round((DEEP._dictHits / list.length) * 100) : 100;
      markPillScore('b14', pct);
      launchConfetti();
      renderShell(
        '14 · Ditado Concluído',
        tabsHtml +
          '<div class="esl-dict-card" style="text-align:center;padding:24px;">' +
            '<div style="font-size:32px;">🏆</div>' +
            '<div style="font-size:18px;font-weight:900;margin:8px 0;">Ditado Finalizado: ' + pct + '%</div>' +
            '<div style="font-size:13px;color:var(--esl-muted);margin-bottom:16px;">Você completou todas as ' + list.length + ' sentenças de output escrito!</div>' +
            '<button class="esl-cinema-btn active" onclick="ESL_DEEP.openExercisesHub()">← Voltar às 14 Pílulas</button>' +
          '</div>',
        true
      );
      return;
    }

    const item = list[idx];
    const words = String(item.en || '').trim().split(/\s+/).filter(Boolean);
    DEEP._dictCurrentWords = words;
    DEEP._dictTabsHtml = tabsHtml;

    const slotsHtml = words.map((w, i) => {
      const cleanLen = Math.max(4, w.replace(/[^a-zA-Z']/g, '').length);
      return '<input class="esl-dict-input" id="eslDictIn_' + i + '" data-idx="' + i + '" style="width:' + (cleanLen * 11 + 26) + 'px;" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" onkeydown="if(event.key===\'Enter\')ESL_DEEP.checkDictation()" />';
    }).join('');

    const card =
      '<div class="esl-dict-card">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">' +
          '<span style="font-size:12px;font-weight:800;color:var(--esl-primary);">SENTENÇA ' + (idx + 1) + ' / ' + list.length + '</span>' +
          '<span style="font-size:12px;color:var(--esl-muted);">Escreva na gramática padrão</span>' +
        '</div>' +
        '<div class="esl-cinema-btn-row" style="margin-bottom:10px;">' +
          '<button class="esl-cinema-btn active" onclick="ESL_DEEP.speakDictation(1.12)">🔊 Rápido (Nativo)</button>' +
          '<button class="esl-cinema-btn" onclick="ESL_DEEP.speakDictation(0.78)">🐢 Lento (0.8x)</button>' +
          '<button class="esl-cinema-btn" onclick="ESL_DEEP.toggleDictHint()">💡 Dica</button>' +
        '</div>' +
        '<div id="eslDictHintBox" style="display:none;padding:8px 10px;border-radius:8px;background:var(--esl-warn-soft);font-size:12.5px;margin-bottom:8px;">' +
          '<b>Fonética:</b> ' + escHtml(item.phoneticHint || 'Ouça as junções e escreva a forma padrão.') + '<br>' +
          '<b>PT:</b> ' + escHtml(item.pt || '') +
        '</div>' +
        '<div class="esl-dict-slots">' + slotsHtml + '</div>' +
        '<button class="esl-cinema-btn active" style="width:100%;" onclick="ESL_DEEP.checkDictation()">✓ Verificar Ditado</button>' +
      '</div>';

    renderShell('14 · Connected Speech & Ditado', tabsHtml + card, true);
    setTimeout(() => {
      const first = document.getElementById('eslDictIn_0');
      if (first) first.focus();
      speakDictation(1.05);
    }, 150);
  }

  function speakDictation(rate) {
    const list = (DEEP._p14Data && DEEP._p14Data.dictation) || [];
    const item = list[DEEP._dictIdx || 0];
    if (!item) return;
    app().speakEnglish(item.en, rate);
  }

  function toggleDictHint() {
    const el = document.getElementById('eslDictHintBox');
    if (el) el.style.display = el.style.display === 'none' ? 'block' : 'none';
  }

  function normWord(w) {
    return String(w || '').toLowerCase().replace(/[^a-z0-9']/g, '').trim();
  }

  function checkDictation() {
    const words = DEEP._dictCurrentWords || [];
    let allOk = true;
    words.forEach((w, i) => {
      const inp = document.getElementById('eslDictIn_' + i);
      if (!inp) return;
      const ok = normWord(inp.value) === normWord(w);
      inp.classList.toggle('ok', ok);
      inp.classList.toggle('err', !ok);
      if (!ok) allOk = false;
    });

    if (allOk) {
      DEEP._dictHits++;
      launchConfetti();
      app().showToast('🎉 Perfeito! Avançando para a próxima sentença...');
      setTimeout(() => {
        DEEP._dictIdx++;
        renderDictationStep(DEEP._dictTabsHtml);
      }, 1100);
    } else {
      app().showToast('Ajuste as palavras em vermelho e tente novamente!');
    }
  }

  /* --- MOTOR PADRÃO DE QUIZ (PÍLULAS 1-5, 7-TÓPICO, 8-13, 14-LINKING) --- */
  function renderStandardQuiz(meta, questions, scoreModId, extraTopHtml, extraCtx) {
    DEEP.exQuizState = {
      meta: meta,
      modId: scoreModId,
      questions: questions,
      idx: 0,
      hits: 0,
      answered: false,
      extraTopHtml: extraTopHtml || '<div style="margin-bottom:10px;"><button class="esl-nav-btn" onclick="ESL_DEEP.openExercisesHub()">← 14 Pílulas</button></div>',
      extraCtx: extraCtx || null
    };
    renderQuizStep();
  }

  function renderQuizStep() {
    const st = DEEP.exQuizState;
    if (!st) return;

    if (st.idx >= st.questions.length) {
      const pct = st.questions.length ? Math.round((st.hits / st.questions.length) * 100) : 100;
      const passed = pct >= 85;
      if (passed) launchConfetti();

      // Fluxo especial da Pílula 7 (conclusão por tópico + fila automática)
      if (st.extraCtx && st.extraCtx.b7TopicKey) {
        markB7TopicScore(st.extraCtx.b7TopicKey, pct, st.extraCtx.b7TotalTopics);
        const topics = (DEEP._grammarData && DEEP._grammarData.topics) || [];
        const nextPending = getNextPendingGrammarIdx(topics);
        const allDone = topics.every((t, i) => Number(loadProgress().b7Topics[getTopicKey(t, i)] || 0) >= 85);

        renderShell(
          '7 · Tópico Finalizado',
          st.extraTopHtml +
            '<div class="esl-dict-card" style="text-align:center;padding:26px;">' +
              '<div style="font-size:34px;">' + (passed ? '🏆' : '🎯') + '</div>' +
              '<div style="font-size:20px;font-weight:900;margin:8px 0;">' + pct + '% (' + st.hits + '/' + st.questions.length + ')</div>' +
              '<div style="font-size:13px;color:var(--esl-muted);margin-bottom:16px;">' +
                (passed
                  ? (allDone ? 'Todos os tópicos de Gramática desta parte foram concluídos!' : 'Tópico "' + escHtml(st.extraCtx.b7TopicTitle) + '" concluído (✓)!')
                  : 'Faça pelo menos 85% para marcar este tópico como concluído.') +
              '</div>' +
              '<div class="esl-cinema-btn-row">' +
                '<button class="esl-cinema-btn" onclick="ESL_DEEP.retryQuiz()">🔄 Refazer</button>' +
                (!allDone && passed
                  ? '<button class="esl-cinema-btn active" onclick="ESL_DEEP.openGrammarDeepDive(' + nextPending + ')">Próximo Tópico ▶</button>'
                  : '<button class="esl-cinema-btn active" onclick="ESL_DEEP.switchGrammarTab(\'explain\')">← Ver Tópicos</button>') +
              '</div>' +
            '</div>',
          true
        );
        return;
      }

      markPillScore(st.modId, pct);
      renderShell(
        st.meta.num + ' · Resultado',
        st.extraTopHtml +
          '<div class="esl-dict-card" style="text-align:center;padding:26px;">' +
            '<div style="font-size:34px;">' + (passed ? '🏆' : '🎯') + '</div>' +
            '<div style="font-size:20px;font-weight:900;margin:8px 0;">' + pct + '% (' + st.hits + '/' + st.questions.length + ')</div>' +
            '<div style="font-size:13px;color:var(--esl-muted);margin-bottom:16px;">' +
              (passed ? 'Aprovado (≥ 85%)! Próxima pílula desbloqueada.' : 'Você precisa de pelo menos 85% para desbloquear a próxima pílula.') +
            '</div>' +
            '<div class="esl-cinema-btn-row">' +
              '<button class="esl-cinema-btn" onclick="ESL_DEEP.retryQuiz()">🔄 Refazer</button>' +
              '<button class="esl-cinema-btn active" onclick="ESL_DEEP.openExercisesHub()">← 14 Pílulas</button>' +
            '</div>' +
          '</div>',
        true
      );
      return;
    }

    const q = st.questions[st.idx];
    const optsHtml = (q.options || []).map((opt, i) =>
      '<button class="esl-cinema-btn" id="eslQOpt_' + i + '" style="width:100%;text-align:left;margin-bottom:8px;" onclick="ESL_DEEP.answerQuiz(' + i + ')">' +
        '<b>' + String.fromCharCode(65 + i) + ')</b> ' + escHtml(opt) +
      '</button>'
    ).join('');

    const html =
      st.extraTopHtml +
      '<div class="esl-dict-card">' +
        '<div style="display:flex;justify-content:space-between;font-size:12px;font-weight:800;color:var(--esl-primary);margin-bottom:8px;">' +
          '<span>QUESTÃO ' + (st.idx + 1) + ' / ' + st.questions.length + '</span>' +
          '<span>Acertos: ' + st.hits + '</span>' +
        '</div>' +
        (q.badge ? '<div class="esl-flashcard-meta">' + escHtml(q.badge) + '</div>' : '') +
        '<div style="font-size:15.5px;font-weight:700;line-height:1.45;margin-bottom:14px;">' + escHtml(q.prompt) + '</div>' +
        '<div>' + optsHtml + '</div>' +
        '<div id="eslQFeedback" style="display:none;margin-top:10px;padding:10px;border-radius:10px;background:var(--esl-card-soft);font-size:13px;"></div>' +
      '</div>';

    renderShell(st.meta.num + ' · ' + st.meta.name, html, true);
  }

  function answerQuiz(choiceIdx) {
    const st = DEEP.exQuizState;
    if (!st || st.answered) return;
    st.answered = true;
    const q = st.questions[st.idx];
    const ok = choiceIdx === Number(q.answerIndex);
    if (ok) st.hits++;

    (q.options || []).forEach((_, i) => {
      const b = document.getElementById('eslQOpt_' + i);
      if (!b) return;
      if (i === Number(q.answerIndex)) {
        b.style.background = 'var(--esl-success-soft)';
        b.style.borderColor = 'var(--esl-success)';
      } else if (i === choiceIdx && !ok) {
        b.style.background = 'var(--esl-danger-soft)';
        b.style.borderColor = 'var(--esl-danger)';
      }
    });

    const fb = document.getElementById('eslQFeedback');
    if (fb) {
      fb.style.display = 'block';
      fb.innerHTML =
        '<b>' + (ok ? '✅ Correto!' : '❌ Quase lá!') + '</b> ' + escHtml(q.explanation || '') +
        '<div style="margin-top:10px;"><button class="esl-cinema-btn active" style="width:100%;" onclick="ESL_DEEP.nextQuizStep()">Próxima ▶</button></div>';
    }
  }

  function nextQuizStep() {
    if (!DEEP.exQuizState) return;
    DEEP.exQuizState.idx++;
    DEEP.exQuizState.answered = false;
    renderQuizStep();
  }

  function retryQuiz() {
    if (!DEEP.exQuizState) return;
    DEEP.exQuizState.idx = 0;
    DEEP.exQuizState.hits = 0;
    DEEP.exQuizState.answered = false;
    renderQuizStep();
  }

  /* ==========================================================================
   * 7. SRS GERAL ACUMULADO (SELOS COLORIDOS + GRIFO + CONTADOR PHRASAL VERBS)
   * ========================================================================== */

  function openSrsGeral(filterMode, catMode) {
    stopAllMedia();
    ensureV9EnhancementStyles();
    DEEP.activeView = 'srs';
    if (filterMode) DEEP.srsFilter = filterMode;
    if (catMode) DEEP.srsCatFilter = catMode;

    renderShell('🧠 SRS Geral Acumulado', '<div style="text-align:center;padding:30px;color:var(--esl-muted);">Carregando baralho permanente...</div>', true);

    google.script.run
      .withSuccessHandler(res => {
        DEEP.srsItems = (res && res.items) || [];
        DEEP.srsIdx = 0;
        DEEP.srsRevealed = false;
        if (res && res.summary) app().STATE.srsGeralSummary = res.summary;
        renderSrsFlashcard();
      })
      .withFailureHandler(err => {
        app().showToast('Erro SRS Geral: ' + err.message);
        openPanel();
      })
      .esl_getSrsGeral(DEEP.srsFilter);
  }

  function getFilteredSrsItems() {
    const all = DEEP.srsItems || [];
    if (!DEEP.srsCatFilter || DEEP.srsCatFilter === 'all') return all;
    return all.filter(it => resolveSrsItemMeta(it).cat === DEEP.srsCatFilter);
  }

  function setSrsCatFilter(cat) {
    DEEP.srsCatFilter = cat || 'all';
    DEEP.srsIdx = 0;
    DEEP.srsRevealed = false;
    renderSrsFlashcard();
  }

  function toggleSrsViewMode() {
    DEEP.srsViewMode = DEEP.srsViewMode === 'list' ? 'cards' : 'list';
    renderSrsFlashcard();
  }

  function speakSrsText(text) {
    if (text) app().speakEnglish(text);
  }

  function renderSrsFlashcard() {
    ensureV9EnhancementStyles();
    const sum = (app().STATE && app().STATE.srsGeralSummary) || { dueToday: 0, weak1to3: 0, total: 0 };
    const allItems = DEEP.srsItems || [];

    // Contagem por categoria no recorte atual
    const counts = { phrasal: 0, collocation: 0, idiom: 0, chunk: 0 };
    allItems.forEach(it => {
      const m = resolveSrsItemMeta(it);
      if (m.cat && counts[m.cat] !== undefined) counts[m.cat]++;
    });

    const tabs =
      '<div class="esl-subtabs">' +
        '<button class="esl-subtab-btn' + (DEEP.srsFilter === 'due' ? ' active' : '') + '" onclick="ESL_DEEP.openSrsGeral(\'due\')">🔥 Hoje (' + sum.dueToday + ')</button>' +
        '<button class="esl-subtab-btn' + (DEEP.srsFilter === 'weak' ? ' active' : '') + '" onclick="ESL_DEEP.openSrsGeral(\'weak\')">⚡ Notas 1–3 (' + sum.weak1to3 + ')</button>' +
        '<button class="esl-subtab-btn' + (DEEP.srsFilter === 'all' ? ' active' : '') + '" onclick="ESL_DEEP.openSrsGeral(\'all\')">📚 Todas (' + sum.total + ')</button>' +
      '</div>';

    const catBar =
      '<div class="esl-cat-bar">' +
        '<button class="esl-cat-chip' + (DEEP.srsCatFilter === 'all' ? ' active' : '') + '" onclick="ESL_DEEP.setSrsCatFilter(\'all\')">Todos (' + allItems.length + ')</button>' +
        '<button class="esl-cat-chip cat-phrasal' + (DEEP.srsCatFilter === 'phrasal' ? ' active' : '') + '" onclick="ESL_DEEP.setSrsCatFilter(\'phrasal\')">🟢 Phrasal Verbs (' + counts.phrasal + ')</button>' +
        '<button class="esl-cat-chip cat-collocation' + (DEEP.srsCatFilter === 'collocation' ? ' active' : '') + '" onclick="ESL_DEEP.setSrsCatFilter(\'collocation\')">🔵 Collocations (' + counts.collocation + ')</button>' +
        '<button class="esl-cat-chip cat-idiom' + (DEEP.srsCatFilter === 'idiom' ? ' active' : '') + '" onclick="ESL_DEEP.setSrsCatFilter(\'idiom\')">🟠 Idioms (' + counts.idiom + ')</button>' +
        '<button class="esl-cat-chip cat-chunk' + (DEEP.srsCatFilter === 'chunk' ? ' active' : '') + '" onclick="ESL_DEEP.setSrsCatFilter(\'chunk\')">🟣 Chunks (' + counts.chunk + ')</button>' +
        '<button class="esl-nav-btn" style="margin-left:auto;" onclick="ESL_DEEP.toggleSrsViewMode()">' + (DEEP.srsViewMode === 'list' ? '🃏 Cartões' : '📋 Lista') + '</button>' +
      '</div>';

    const filtered = getFilteredSrsItems();

    if (!filtered.length) {
      renderShell(
        '🧠 SRS Geral Acumulado',
        tabs + catBar +
          '<div class="esl-flashcard">' +
            '<div style="font-size:32px;margin-bottom:8px;">✅</div>' +
            '<div class="esl-flashcard-en">Nenhum item neste filtro!</div>' +
            '<div class="esl-flashcard-pt">' +
              (DEEP.srsCatFilter !== 'all'
                ? 'Toque em "Todos" ou clique em "📚 Todas" acima para ver o acervo completo.'
                : 'Fila em dia! Nenhuma carta pendente.') +
            '</div>' +
          '</div>',
        true
      );
      return;
    }

    // Modo Lista Limpa (ótimo para consultar todos os Phrasal Verbs ou Collocations)
    if (DEEP.srsViewMode === 'list') {
      const listHtml = filtered.map(it => {
        const meta = resolveSrsItemMeta(it);
        const cInfo = SRS_CAT_META[meta.cat];
        const badge = cInfo
          ? '<span class="esl-srs-cat-badge ' + cInfo.cls + '" style="margin-bottom:5px;">' + cInfo.emoji + ' ' + cInfo.label + '</span>'
          : '';
        return (
          '<div class="esl-srs-list-item">' +
            '<div style="min-width:0;flex:1;">' +
              badge +
              '<div style="font-size:14.5px;font-weight:700;line-height:1.4;">' + formatSrsSentenceHtml(meta.sentence, meta.term, meta.cat) + '</div>' +
              (it.pt ? '<div style="font-size:12.5px;color:var(--esl-muted);margin-top:3px;">🇧🇷 ' + escHtml(it.pt) + '</div>' : '') +
              '<div style="font-size:11px;color:var(--esl-muted);margin-top:4px;">' + escHtml(it.tema) + ' • ' + escHtml(it.parte) + '</div>' +
            '</div>' +
            '<button class="esl-nav-btn" onclick="ESL_DEEP.speakSrsText(\'' + escAttr(meta.sentence) + '\')">🔊</button>' +
          '</div>'
        );
      }).join('');

      renderShell('🧠 SRS Geral • Lista (' + filtered.length + ')', tabs + catBar + listHtml, true);
      return;
    }

    if (DEEP.srsIdx >= filtered.length) {
      renderShell(
        '🧠 SRS Geral Acumulado',
        tabs + catBar +
          '<div class="esl-flashcard">' +
            '<div style="font-size:32px;margin-bottom:8px;">🏆</div>' +
            '<div class="esl-flashcard-en">Fila concluída!</div>' +
            '<div class="esl-flashcard-pt">Você revisou todas as ' + filtered.length + ' cartas deste filtro.</div>' +
          '</div>',
        true
      );
      return;
    }

    const item = filtered[DEEP.srsIdx];
    const meta = resolveSrsItemMeta(item);
    const cInfo = SRS_CAT_META[meta.cat];
    const badgeHtml = cInfo
      ? '<div class="esl-srs-badge-row"><span class="esl-srs-cat-badge ' + cInfo.cls + '">' + cInfo.emoji + ' ' + cInfo.label + (meta.term ? (' • ' + escHtml(meta.term)) : '') + '</span></div>'
      : '';

    const html =
      tabs + catBar +
      '<div class="esl-flashcard">' +
        badgeHtml +
        '<div class="esl-flashcard-meta">' + escHtml(item.tema) + ' • ' + escHtml(item.parte) + ' (' + (DEEP.srsIdx + 1) + '/' + filtered.length + ')</div>' +
        '<div class="esl-flashcard-en">' + formatSrsSentenceHtml(meta.sentence, meta.term, meta.cat) + '</div>' +
        '<div style="margin-top:12px;">' +
          '<button class="esl-nav-btn" onclick="ESL_DEEP.speakSrsCurrent()">🔊 Ouvir Áudio</button> ' +
          '<button class="esl-nav-btn" onclick="ESL_DEEP.revealSrs()">👁️ Ver Tradução</button>' +
        '</div>' +
        (DEEP.srsRevealed ? '<div class="esl-flashcard-pt">🇧🇷 ' + escHtml(item.pt || 'Sem tradução salva') + '</div>' : '') +
      '</div>' +
      '<div class="esl-srs-grade-row">' +
        '<button class="esl-srs-grade-btn" onclick="ESL_DEEP.gradeSrsGeral(1)">1<br><small>Hoje</small></button>' +
        '<button class="esl-srs-grade-btn" onclick="ESL_DEEP.gradeSrsGeral(2)">2<br><small>1d</small></button>' +
        '<button class="esl-srs-grade-btn" onclick="ESL_DEEP.gradeSrsGeral(3)">3<br><small>3d</small></button>' +
        '<button class="esl-srs-grade-btn" onclick="ESL_DEEP.gradeSrsGeral(4)">4<br><small>7d+</small></button>' +
        '<button class="esl-srs-grade-btn" onclick="ESL_DEEP.gradeSrsGeral(5)">5<br><small>15d+</small></button>' +
      '</div>';

    renderShell('🧠 SRS Geral Acumulado', html, true);
  }

  function speakSrsCurrent() {
    const filtered = getFilteredSrsItems();
    const item = filtered[DEEP.srsIdx];
    if (!item) return;
    const meta = resolveSrsItemMeta(item);
    app().speakEnglish(meta.sentence || item.en);
  }

  function revealSrs() {
    DEEP.srsRevealed = true;
    renderSrsFlashcard();
  }

  function gradeSrsGeral(grade) {
    const filtered = getFilteredSrsItems();
    const item = filtered[DEEP.srsIdx];
    if (!item) return;
    DEEP.srsIdx++;
    DEEP.srsRevealed = false;
    renderSrsFlashcard();

    google.script.run
      .withSuccessHandler(res => {
        if (res && res.summary) app().STATE.srsGeralSummary = res.summary;
        app().showToast('✅ Nota ' + grade + ' salva (próx. revisão: ' + (res.proximaRevisao || 'hoje') + ')');
      })
      .withFailureHandler(err => app().showToast('Erro ao salvar SRS Geral: ' + err.message))
      .esl_saveSrsGeralGrade(item.id || item.row, grade);
  }

  /* ==========================================================================
   * 8. BOLETIM & ACERVO (PADRÃO VISUAL RICO DO ALEMÃO — B1 → C1)
   * ========================================================================== */

  function openBoletim() {
    stopAllMedia();
    DEEP.activeView = 'boletim';
    renderShell('📊 Boletim & Acervo', '<div style="text-align:center;padding:30px;color:var(--esl-muted);">Carregando telemetria, termômetro SRS e acervo...</div>', true);

    google.script.run
      .withSuccessHandler(data => {
        DEEP.boletimData = data;
        renderBoletimContent(data);
      })
      .withFailureHandler(err => {
        app().showToast('Erro Boletim: ' + err.message);
        openPanel();
      })
      .esl_getBoletimData();
  }

  function renderBoletimContent(d) {
    const totalH = Number(d.totalHours || 0);
    const targetH = Number(d.targetHours || 600);
    const pct600 = Math.min(100, Math.round((totalH / targetH) * 100));
    const srs = d.srsSummary || { total: 0, dueToday: 0, dominadas: 0, fixacao: 0, alerta: 0 };
    const th = d.srsThermometer || { dominadasPct: 0, fixacaoPct: 0, alertaPct: 0 };
    const activeLesson = app().currentLesson();
    const activeCode = activeLesson ? activeLesson.code : '';
    const diarioAvg = Number(d.diarioAvg10 || 0);
    const diarioPct = Math.min(100, Math.round(diarioAvg * 10));
    const acervoLen = (d.acervo && d.acervo.length) || 0;

    const bannerHtml =
      '<div class="esl-bol-section">' +
        '<div class="esl-bol-banner-head">' +
          '<div>' +
            '<div class="esl-bol-kicker">TRAVESSIA DE IMERSÃO • INGLÊS (B1 → C1)</div>' +
            '<h3 class="esl-bol-heading">' + totalH + 'h de ' + targetH + 'h de Exposição Real</h3>' +
          '</div>' +
          '<div class="esl-bol-bigpct">' + pct600 + '%</div>' +
        '</div>' +
        '<div class="esl-progress-track"><div class="esl-progress-fill" style="width:' + pct600 + '%;"></div></div>' +
        '<div class="esl-bol-milestones">' +
          '<span>0h (B1)</span><span>150h</span><span>300h (B2)</span><span>450h</span><span class="is-goal">600h (C1)</span>' +
        '</div>' +
      '</div>';

    const kpisHtml =
      '<div class="esl-boletim-kpis">' +
        '<div class="esl-kpi-box">' +
          '<div class="esl-kpi-top"><span class="esl-kpi-lbl">⏱️ Exposição Total</span><span class="esl-kpi-pill">' + pct600 + '%</span></div>' +
          '<div class="esl-kpi-val">' + totalH + 'h <span>/ ' + targetH + 'h</span></div>' +
          '<div class="esl-kpi-bar"><div class="esl-kpi-bar-fill" style="width:' + pct600 + '%;"></div></div>' +
          '<div class="esl-kpi-sub">Meta de escuta ativa</div>' +
        '</div>' +

        '<div class="esl-kpi-box">' +
          '<div class="esl-kpi-top"><span class="esl-kpi-lbl">📅 Dias Efetivos</span><span class="esl-kpi-pill is-green">Ativo</span></div>' +
          '<div class="esl-kpi-val">' + (d.effectiveDays || 0) + ' <span>dias</span></div>' +
          '<div class="esl-kpi-bar"><div class="esl-kpi-bar-fill is-green" style="width:' + Math.min(100, (d.effectiveDays || 0) * 2) + '%;"></div></div>' +
          '<div class="esl-kpi-sub">Consistência na telemetria</div>' +
        '</div>' +

        '<div class="esl-kpi-box">' +
          '<div class="esl-kpi-top"><span class="esl-kpi-lbl">🧠 SRS Acumulado</span><span class="esl-kpi-pill is-amber">' + srs.dueToday + ' hoje</span></div>' +
          '<div class="esl-kpi-val">' + srs.total + ' <span>frases</span></div>' +
          '<div class="esl-kpi-bar"><div class="esl-kpi-bar-fill is-amber" style="width:' + Math.min(100, srs.total ? 100 : 0) + '%;"></div></div>' +
          '<div class="esl-kpi-sub">Memória permanente (Aba 9)</div>' +
        '</div>' +

        '<div class="esl-kpi-box">' +
          '<div class="esl-kpi-top"><span class="esl-kpi-lbl">🏆 Domínio SRS</span><span class="esl-kpi-pill is-green">' + th.dominadasPct + '%</span></div>' +
          '<div class="esl-kpi-val">' + srs.dominadas + ' <span>notas 4–5</span></div>' +
          '<div class="esl-kpi-bar"><div class="esl-kpi-bar-fill is-green" style="width:' + th.dominadasPct + '%;"></div></div>' +
          '<div class="esl-kpi-sub">Retenção consolidada</div>' +
        '</div>' +

        '<div class="esl-kpi-box">' +
          '<div class="esl-kpi-top"><span class="esl-kpi-lbl">🎙️ Diário Tutor IA</span><span class="esl-kpi-pill">' + (d.diarioCount || 0) + ' sess.</span></div>' +
          '<div class="esl-kpi-val">' + diarioAvg + ' <span>/ 10</span></div>' +
          '<div class="esl-kpi-bar"><div class="esl-kpi-bar-fill" style="width:' + diarioPct + '%;"></div></div>' +
          '<div class="esl-kpi-sub">Engajamento + Assertividade</div>' +
        '</div>' +

        '<div class="esl-kpi-box">' +
          '<div class="esl-kpi-top"><span class="esl-kpi-lbl">🎬 Vídeos Concluídos</span><span class="esl-kpi-pill is-green">Acervo</span></div>' +
          '<div class="esl-kpi-val">' + acervoLen + ' <span>vlogs</span></div>' +
          '<div class="esl-kpi-bar"><div class="esl-kpi-bar-fill is-green" style="width:' + Math.min(100, acervoLen * 10) + '%;"></div></div>' +
          '<div class="esl-kpi-sub">Histórico em 7_Acervo_Videos</div>' +
        '</div>' +
      '</div>';

    const thermoHtml =
      '<div class="esl-bol-section">' +
        '<div class="esl-thermo-head">' +
          '<div style="font-size:14px;font-weight:800;">🌡️ Termômetro da Memória (SRS Geral)</div>' +
          '<button class="esl-nav-btn" onclick="ESL_DEEP.openSrsGeral(\'due\')">Revisar Hoje (' + srs.dueToday + ') ▶</button>' +
        '</div>' +
        '<div class="esl-thermo-bar">' +
          '<div class="esl-thermo-seg is-dom" style="width:' + th.dominadasPct + '%;"></div>' +
          '<div class="esl-thermo-seg is-fix" style="width:' + th.fixacaoPct + '%;"></div>' +
          '<div class="esl-thermo-seg is-ale" style="width:' + th.alertaPct + '%;"></div>' +
        '</div>' +
        '<div class="esl-thermo-legend">' +
          '<span><span class="esl-dot is-dom"></span>Dominadas (4–5): ' + th.dominadasPct + '% (' + srs.dominadas + ')</span>' +
          '<span><span class="esl-dot is-fix"></span>Fixação (3): ' + th.fixacaoPct + '% (' + srs.fixacao + ')</span>' +
          '<span><span class="esl-dot is-ale"></span>Alerta (1–2): ' + th.alertaPct + '% (' + srs.alerta + ')</span>' +
        '</div>' +
      '</div>';

    const parts = d.activeParts || [];
    const partsHtml = parts.length
      ? '<div class="esl-bol-section">' +
          '<div style="font-size:14px;font-weight:800;">🗺️ Mapa das Partes do Vídeo Atual</div>' +
          '<div class="esl-parts-map">' +
            parts.map(pt =>
              '<div class="esl-part-tile' + (pt.code === activeCode ? ' is-active' : '') + '">' +
                '<div class="esl-part-tile-code">' + escHtml(pt.code) + '</div>' +
                '<div class="esl-part-tile-meta">' + pt.total + ' falas</div>' +
              '</div>'
            ).join('') +
          '</div>' +
        '</div>'
      : '';

    const diarioList = d.diario || [];
    const diarioHtml = diarioList.length
      ? '<div class="esl-bol-section">' +
          '<div style="font-size:14px;font-weight:800;margin-bottom:8px;">🎙️ Diário de Conversação (8_Diario_Conversacao)</div>' +
          diarioList.slice(0, 6).map(item =>
            '<div class="esl-acervo-item">' +
              '<div><b>' + escHtml(item.parte) + ' • ' + escHtml(item.tema) + '</b> <small style="color:var(--esl-muted);">(' + escHtml(item.data) + ')</small>' +
              '<div style="font-size:12.5px;color:var(--esl-muted);margin-top:3px;">' + escHtml(item.dica) + '</div></div>' +
              '<span class="esl-kpi-pill">' + (item.engajamento + item.assertividade) + '/10</span>' +
            '</div>'
          ).join('') +
        '</div>'
      : '';

    const acervoHtml = acervoLen
      ? d.acervo.map(v =>
          '<div class="esl-acervo-item">' +
            '<div><b>' + escHtml(v.titulo) + '</b><br><small style="color:var(--esl-muted);">' + escHtml(v.data) + ' • ' + escHtml(v.partes) + ' • ' + v.falas + ' falas • Diário ' + v.mediaDiario + '</small></div>' +
            (v.url ? '<a href="' + escHtml(v.url) + '" target="_blank" class="esl-nav-btn" style="text-decoration:none;">▶ YT</a>' : '') +
          '</div>'
        ).join('')
      : '<div style="font-size:13px;color:var(--esl-muted);padding:4px 0;">Nenhum vídeo arquivado ainda em 7_Acervo_Videos.</div>';

    const rotativaHtml =
      '<div class="esl-bol-section">' +
        '<div style="font-size:14px;font-weight:800;margin-bottom:6px;">📦 Arquitetura Rotativa</div>' +
        '<div style="font-size:12.5px;color:var(--esl-muted);margin-bottom:10px;">Ao concluir todas as partes deste vlog, arquive-o em <b>7_Acervo_Videos</b> e limpe a arena rotativa preservando 100% do seu SRS Geral e Telemetria.</div>' +
        '<button class="esl-cinema-btn active" style="width:100%;" onclick="ESL_DEEP.archiveCurrentVideo()">📦 Arquivar Vídeo Atual & Preparar Novo</button>' +
      '</div>' +
      '<div class="esl-bol-section">' +
        '<div style="font-size:14px;font-weight:800;margin-bottom:8px;">🎬 Acervo de Vídeos Concluídos (7_Acervo_Videos)</div>' +
        acervoHtml +
      '</div>';

    renderShell('📊 Boletim & Acervo', bannerHtml + kpisHtml + thermoHtml + partsHtml + diarioHtml + rotativaHtml, true);
  }

  function archiveCurrentVideo() {
    if (!confirm('Arquivar o vídeo atual em 7_Acervo_Videos e limpar a Arena Rotativa?\n\n1_Dashboard_Telemetria, 8_Diario_Conversacao e 9_SRS_Geral_Acumulado serão 100% preservados.')) {
      return;
    }
    app().showToast('⏳ Arquivando vídeo atual...');
    google.script.run
      .withSuccessHandler(res => {
        app().showToast('✅ Vídeo arquivado! ' + (res.summary || ''));
        closeAll();
        app().loadFromSheet();
      })
      .withFailureHandler(err => app().showToast('Erro ao arquivar: ' + err.message))
      .esl_archiveVideoWeb();
  }

  /* ==========================================================================
   * 9. CONFETES (DITADO & APROVAÇÃO ≥ 85%)
   * ========================================================================== */

  function launchConfetti() {
    const canvas = document.getElementById('esl-confetti-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const colors = ['#4f46e5', '#10b981', '#f59e0b', '#ec4899', '#38bdf8'];
    const parts = Array.from({ length: 70 }, () => ({
      x: Math.random() * canvas.width,
      y: -10 - Math.random() * 80,
      vx: (Math.random() - 0.5) * 5,
      vy: 3 + Math.random() * 4,
      size: 5 + Math.random() * 5,
      c: colors[Math.floor(Math.random() * colors.length)]
    }));
    let frames = 0;
    function step() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      parts.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        ctx.fillStyle = p.c;
        ctx.fillRect(p.x, p.y, p.size, p.size * 0.6);
      });
      if (++frames < 75) requestAnimationFrame(step);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    step();
  }

  /* ==========================================================================
   * EXPORTAÇÃO GLOBAL
   * ========================================================================== */

  window.ESL_DEEP = {
    openPanel,
    closeAll,
    openTutor,
    openCinema,
    cinemaTogglePlay,
    cinemaSeekLine,
    cinemaJump,
    cinemaCycleSpeed,
    cinemaSetMode,
    cinemaToggleIpa,
    cinemaToggleEco,
    tapToMine,
    mineHighlightTerm,
    openHighlightActions,
    closeHiPopover,
    openPodcast,
    stopPodcast,
    podReload,
    podSelect,
    podSetTab,
    podSetFilter,
    podSetSearch,
    podTogglePlay,
    podJump,
    podSeek,
    podCycleSpeed,
    podToggleLoop,
    podComplete,
    openExercisesHub,
    openExercisePill,
    readSelect,
    toggleReadLoop,
    completeReading,
    switchGrammarTab,
    openGrammarDeepDive,
    openGrammarTopicPractice,
    switchP14Tab,
    speakDictation,
    toggleDictHint,
    checkDictation,
    answerQuiz,
    nextQuizStep,
    retryQuiz,
    openSrsGeral,
    setSrsCatFilter,
    toggleSrsViewMode,
    speakSrsCurrent,
    speakSrsText,
    revealSrs,
    gradeSrsGeral,
    openBoletim,
    archiveCurrentVideo
  };
})();
// === FIM DO COCKPIT_MODULOS.JS V9.4 ===
