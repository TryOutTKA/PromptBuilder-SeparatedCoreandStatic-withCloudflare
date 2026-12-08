/* ==========================================================================
   QUIZ ENGINE STATIC JS (Vanilla IIFE • Zero Dependencies)
   Membaca window.QUIZ_CONFIG & window.QUESTIONS dari HTML ringan.
   Mendukung Mode Latihan, Mode Simulasi Real Ujian, Model TKA Asli PUSMENDIK,
   Analitik Waktu per Nomor, Image Zoom Modal, Obfuscation UTF-8, & send.js.
   ========================================================================== */
(function () {
  "use strict";

  const rawConfig = window.QUIZ_CONFIG || {};
  const config = Object.assign(
    {
      title: document.title || "Latihan Soal Interaktif",
      mapel: "Mata Pelajaran",
      kelas: "Kelas 8 SMP",
      peruntukan: "ASAS",
      mode: "latihan", // "latihan" | "real_exam"
      postSubmitMode: "score_and_explanation", // "score_and_explanation" | "announcement_only" | "score_and_announcement"
      announcementHtml: "",
      identityFormEnabled: false,
      identityCategory: "education", // "education" | "non_education"
      strictLock: true,
      layout: "scroll", // "scroll" | "slide" | "toggle_scroll" | "tka_split"
      headerMode: "auto_hide", // "auto_hide" | "minimal" | "informative" | "tka_asli"
      themeDefault: "warm-paper",
      showThemeSwitcher: true,
      fontMode: "jakarta", // "jakarta" | "atkinson" | "system" | "serif-mix"
      fontSizeMode: "large", // "large" | "standard" | "compact"
      showFontControl: true,
      durationMinutes: 60,
      showCekPerSoal: true,
      pembahasanSemuaOpsi: true,
      shopeeUrl: "",
      googleAiSoal: true,
      googleAiOpsi: true,
      customQueryAudiens: true,
      googleForceUdm50: false,
      disclaimerMode: "top", // "top" | "bottom" | "both" | "compact_bar" | "none"
      disclaimerText:
        "Catatan: Soal latihan ini dibuat dengan bantuan AI dan mungkin mengandung kesalahan. Jika menemukan kekeliruan, boleh hubungi Pak @proyek (08986886061).",
      footerText: "",
      printWatermarkHeader: "",
      printWatermarkHeaderAlign: "center",
      printWatermarkFooter: "",
      printWatermarkFooterAlign: "center",
      enableAnalytics: true,
      enableZoomModal: true,
      obfuscationKey: ""
    },
    rawConfig
  );

  const THEMES = [
    { key: "tka-asli", label: "Model TKA Asli (PUSMENDIK)" },
    { key: "warm-paper", label: "1. Warm Paper & Slate Blue" },
    { key: "classic-white", label: "2. White & Black Classic" },
    { key: "mono-dark", label: "3. Monochrome Dark" },
    { key: "dark-green", label: "4. Dark Green Papan Tulis" },
    { key: "dark-navy", label: "5. Dark Navy Glow" },
    { key: "sepia-olive", label: "6. Soft Cream Sepia" },
    { key: "sky-blue", label: "7. Calm Sky Blue" },
    { key: "sage-mint", label: "8. Sage Mint" },
    { key: "lavender", label: "9. Warm Lavender" },
    { key: "charcoal-amber", label: "10. Charcoal & Amber" }
  ];

  const isRealExam = config.mode === "real_exam";
  const isTkaLayout = config.layout === "tka_split" || config.headerMode === "tka_asli";
  const root = document.getElementById("quizAppRoot") || document.body;

  // Helper UTF-8 Safe Decoder (tanpa eval/atob mentah)
  function decodeUtf8Payload(encoded, xorKey) {
    if (typeof encoded !== "string" || !encoded) return encoded;
    try {
      const bin = window.atob(encoded);
      const bytes = new Uint8Array(bin.length);
      const k = String(xorKey || config.obfuscationKey || "");
      for (let i = 0; i < bin.length; i++) {
        bytes[i] = k ? bin.charCodeAt(i) ^ k.charCodeAt(i % k.length) : bin.charCodeAt(i);
      }
      return new TextDecoder("utf-8").decode(bytes);
    } catch (e) {
      return encoded;
    }
  }

  function decodeMaybeJson(val, xorKey) {
    if (typeof val === "string" && val.startsWith("OBF:")) {
      const raw = decodeUtf8Payload(val.slice(4), xorKey);
      try {
        return JSON.parse(raw);
      } catch (e) {
        return raw;
      }
    }
    return val;
  }

  function normalizeQuestions(rawList) {
    const list = Array.isArray(rawList) ? rawList : [];
    return list.map((item, idx) => {
      const q = Object.assign({}, item);
      q.id = q.id != null ? q.id : idx + 1;
      q.kisiNo = q.kisiNo != null ? Number(q.kisiNo) : Number(q.id);
      q.displayNo = idx + 1;
      q.type = String(q.type || "PG").toUpperCase();
      q.topic = String(q.topic || "Umum").trim();
      q.tags = Array.isArray(q.tags) ? q.tags : [];
      q.stimulus = decodeMaybeJson(q.stimulus);
      q.stem = decodeMaybeJson(q.stem);
      q.answer = decodeMaybeJson(q.answer);
      q.explanation = decodeMaybeJson(q.explanation);
      q.wrongReasons = decodeMaybeJson(q.wrongReasons);
      if (Array.isArray(q.statements)) {
        q.statements = q.statements.map((st) =>
          Object.assign({}, st, { answer: decodeMaybeJson(st.answer) })
        );
      }
      if (typeof q.pairs === "string") {
        q.pairs = decodeMaybeJson(q.pairs);
      }
      return q;
    });
  }

  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function buildShuffledExamQuestions(sourceList) {
    const shuffled = shuffleArray(sourceList);
    return shuffled.map((orig, idx) => {
      const q = JSON.parse(JSON.stringify(orig));
      q.displayNo = idx + 1;
      if ((q.type === "PG" || q.type === "PGK") && q.options && typeof q.options === "object") {
        const origEntries = Object.entries(q.options);
        const origKeys = origEntries.map((e) => e[0]);
        const permValues = shuffleArray(origEntries);
        const newOptions = {};
        const oldToNewKey = {};
        origKeys.forEach((newKey, i) => {
          const [oldKey, optText] = permValues[i];
          newOptions[newKey] = optText;
          oldToNewKey[oldKey] = newKey;
        });
        q.options = newOptions;
        if (q.type === "PG" && typeof q.answer === "string") {
          q.answer = oldToNewKey[q.answer] || q.answer;
        } else if (q.type === "PGK" && Array.isArray(q.answer)) {
          q.answer = q.answer.map((k) => oldToNewKey[k] || k).sort();
        }
        if (q.wrongReasons && typeof q.wrongReasons === "object") {
          const newWR = {};
          Object.entries(q.wrongReasons).forEach(([ok, reason]) => {
            newWR[oldToNewKey[ok] || ok] = reason;
          });
          q.wrongReasons = newWR;
        }
      } else if (q.type === "BS" && Array.isArray(q.statements)) {
        q.statements = shuffleArray(q.statements);
      } else if (q.type === "MATCH" || q.type === "MENJODOHKAN") {
        if (Array.isArray(q.pairs)) {
          q._shuffledRightOptions = shuffleArray(q.pairs.map((p) => p.right));
        }
      }
      return q;
    });
  }

  const baseQuestions = normalizeQuestions(window.QUESTIONS);
  const workingQuestions = isRealExam ? buildShuffledExamQuestions(baseQuestions) : baseQuestions;

  // State Aplikasi Kuis
  let viewMode =
    isRealExam || isTkaLayout || config.layout === "slide"
      ? "slide"
      : "scroll";
  let currentSlideIdx = 0;
  let examSubmitted = false;
  let examStage = isRealExam && config.identityFormEnabled && config.strictLock ? 1 : isRealExam && config.strictLock ? 2 : 3;
  const userAnswers = {}; // key: q.id
  const checkedQuestions = {}; // key: q.id -> boolean
  const raguState = {}; // key: q.id -> boolean

  // Timer & Duration Tracking
  const INITIAL_DURATION_SECONDS = Math.max(60, (Number(config.durationMinutes) || 60) * 60);
  let remainingSeconds = INITIAL_DURATION_SECONDS;
  let timerStarted = false;
  let timerPaused = false;
  let timerDisabled = false;
  let timerIntervalId = null;
  const shownTimeWarnings = {};
  const questionDurationsMs = {};
  let activeQuestionNo = workingQuestions[0] ? workingQuestions[0].kisiNo : null;
  let activeQuestionStartMs = performance.now();
  let pageHiddenAtMs = null;

  // Shopee afclick isolation per halaman
  const SHOPEE_AFFILIATE_URL = isRealExam ? "" : String(config.shopeeUrl || "").trim();
  const AF_PAGE_KEY = "afclick_" + encodeURIComponent(location.pathname + location.search);
  let afclick = 1;
  try {
    afclick = SHOPEE_AFFILIATE_URL ? (localStorage.getItem(AF_PAGE_KEY) === "1" ? 1 : 0) : 1;
  } catch (e) {
    afclick = 1;
  }

  function triggerShopeeAffiliateOnce(triggerSource, skipWindowOpen) {
    if (isRealExam || !SHOPEE_AFFILIATE_URL || afclick === 1) return false;
    try {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({
        event: "shopee_affiliate_click",
        trigger_source: triggerSource,
        affiliate_url: SHOPEE_AFFILIATE_URL,
        page_host: location.hostname,
        page_path: location.pathname,
        page_url: location.origin + location.pathname
      });
    } catch (e) {}
    if (!skipWindowOpen) {
      try {
        window.open(SHOPEE_AFFILIATE_URL, "_blank", "noopener,noreferrer");
      } catch (e) {}
    }
    afclick = 1;
    try {
      localStorage.setItem(AF_PAGE_KEY, "1");
    } catch (e) {}
    syncAllCekButtonsState();
    return true;
  }

  // Phone Normalization for SQLite TEXT
  function normalizePhoneForSqlite(raw) {
    let cleaned = String(raw || "").replace(/[\s\-().]/g, "");
    if (cleaned.startsWith("+62")) cleaned = "62" + cleaned.slice(3);
    return cleaned;
  }

  function buildSqliteSubmissionPayload() {
    let participant = window.EXAM_PARTICIPANT_PAYLOAD || null;
    if (!participant) {
      try {
        const stored = localStorage.getItem("EXAM_PARTICIPANT_PAYLOAD");
        if (stored) participant = JSON.parse(stored);
      } catch (e) {}
    }
    const analytics = buildPostExamAnalyticsReport();
    return {
      participant: participant,
      quiz_title: config.title,
      mapel: config.mapel,
      kelas: config.kelas,
      peruntukan: config.peruntukan,
      submitted_at_iso: new Date().toISOString(),
      score_percent: analytics.scorePercent,
      correct_count: analytics.correctNos.length,
      total_questions: workingQuestions.length,
      analytics: analytics,
      sqlite_schema_sql:
        "CREATE TABLE IF NOT EXISTS exam_submissions (id INTEGER PRIMARY KEY AUTOINCREMENT, hp TEXT NOT NULL, payload_json TEXT NOT NULL, created_at TEXT NOT NULL);"
    };
  }
  window.normalizePhoneForSqlite = normalizePhoneForSqlite;
  window.buildSqliteSubmissionPayload = buildSqliteSubmissionPayload;

  // Format Durasi & Analytics
  function formatDurationMinSec(ms) {
    const totalSec = Math.max(0, Math.round(ms / 1000));
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}d`;
  }

  function formatTimerClock(sec) {
    const s = Math.max(0, sec);
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = s % 60;
    if (hrs > 0 || isTkaLayout) {
      return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    }
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function flushActiveQuestionDuration() {
    if (activeQuestionNo == null) return;
    const now = performance.now();
    const elapsed = Math.max(0, now - activeQuestionStartMs);
    questionDurationsMs[activeQuestionNo] = (questionDurationsMs[activeQuestionNo] || 0) + elapsed;
    activeQuestionStartMs = now;
  }

  function switchActiveQuestionTracking(newNo) {
    flushActiveQuestionDuration();
    activeQuestionNo = newNo;
    activeQuestionStartMs = performance.now();
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      flushActiveQuestionDuration();
      pageHiddenAtMs = performance.now();
    } else if (document.visibilityState === "visible") {
      activeQuestionStartMs = performance.now();
      pageHiddenAtMs = null;
    }
  });

  // Google Search SVG + Custom Query Builder
  function buildGoogleQueryUrl(rawTopicText) {
    const cleanText = String(rawTopicText || "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 140);
    let qStr = cleanText;
    if (config.customQueryAudiens) {
      const kLower = String(config.kelas || "").toLowerCase();
      if (/\b(sd|mi)\b/.test(kLower)) {
        qStr = `jelaskan untuk anak ${config.kelas} ${config.mapel} ${cleanText}`;
      } else if (/\b(sma|ma|smk)\b/.test(kLower)) {
        qStr = `analisis ${cleanText} untuk ${config.mapel} ${config.kelas}`;
      } else {
        qStr = `materi ${config.mapel} ${config.kelas} ${cleanText}`;
      }
    }
    const udm = config.googleForceUdm50 ? "udm=50&" : "";
    return `https://www.google.com/search?${udm}q=${encodeURIComponent(qStr)}`;
  }

  function createGoogleIconAnchor(queryText, titleText) {
    const a = document.createElement("a");
    a.className = "google-g-btn";
    a.href = buildGoogleQueryUrl(queryText);
    a.target = "_blank";
    a.rel = "nofollow noopener noreferrer";
    a.title = titleText || `Cari penjelasan di Google untuk ${config.kelas}`;
    a.innerHTML =
      '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">' +
      '<path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45c-.28 1.48-1.12 2.74-2.38 3.58v2.97h3.85c2.25-2.07 3.57-5.12 3.57-8.58z"/>' +
      '<path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.85-2.97c-1.07.72-2.44 1.15-4.08 1.15-3.14 0-5.8-2.12-6.75-4.97H1.28v3.06C3.25 21.28 7.31 24 12 24z"/>' +
      '<path fill="#FBBC05" d="M5.25 14.31c-.24-.72-.38-1.49-.38-2.31s.14-1.59.38-2.31V6.63H1.28C.47 8.24 0 10.07 0 12s.47 3.76 1.28 5.37l3.97-3.06z"/>' +
      '<path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0 7.31 0 3.25 2.72 1.28 6.63l3.97 3.06C6.2 6.87 8.86 4.75 12 4.75z"/>' +
      "</svg>";
    a.addEventListener("click", (ev) => {
      ev.stopPropagation();
    });
    return a;
  }

  // Evaluasi Jawaban
  function isQuestionAnswered(q) {
    const ans = userAnswers[q.id];
    if (q.type === "PG") return typeof ans === "string" && ans.length > 0;
    if (q.type === "PGK") return Array.isArray(ans) && ans.length > 0;
    if (q.type === "BS") {
      const stmts = Array.isArray(q.statements) ? q.statements : [];
      return ans && stmts.length > 0 && stmts.every((s) => ans[s.id] === "B" || ans[s.id] === "S");
    }
    if (q.type === "MATCH" || q.type === "MENJODOHKAN") {
      const pairs = Array.isArray(q.pairs) ? q.pairs : [];
      return ans && pairs.length > 0 && pairs.every((_, i) => Boolean(ans[i]));
    }
    if (q.type === "ISIAN") return typeof ans === "string" && ans.trim().length > 0;
    return false;
  }

  function evaluateQuestion(q) {
    const ans = userAnswers[q.id];
    if (!isQuestionAnswered(q)) return "unanswered";
    if (q.type === "PG") {
      return ans === q.answer ? "correct" : "wrong";
    }
    if (q.type === "PGK") {
      const keySet = new Set(Array.isArray(q.answer) ? q.answer : []);
      const userSet = new Set(Array.isArray(ans) ? ans : []);
      if (keySet.size === userSet.size && [...keySet].every((x) => userSet.has(x))) return "correct";
      const hit = [...userSet].filter((x) => keySet.has(x)).length;
      return hit > 0 ? "partial" : "wrong";
    }
    if (q.type === "BS") {
      const stmts = Array.isArray(q.statements) ? q.statements : [];
      let hits = 0;
      stmts.forEach((s) => {
        if (ans && ans[s.id] === s.answer) hits++;
      });
      if (hits === stmts.length) return "correct";
      return hits > 0 ? "partial" : "wrong";
    }
    if (q.type === "MATCH" || q.type === "MENJODOHKAN") {
      const pairs = Array.isArray(q.pairs) ? q.pairs : [];
      let hits = 0;
      pairs.forEach((p, idx) => {
        if (ans && ans[idx] === p.right) hits++;
      });
      if (hits === pairs.length) return "correct";
      return hits > 0 ? "partial" : "wrong";
    }
    if (q.type === "ISIAN") {
      const normUser = String(ans || "").trim().toLowerCase();
      const accepted = Array.isArray(q.answer) ? q.answer : [q.answer];
      return accepted.some((k) => String(k || "").trim().toLowerCase() === normUser) ? "correct" : "wrong";
    }
    return "wrong";
  }

  // Bangun Struktur Kerangka Aplikasi di DOM
  function applyInitialBodyAppearance() {
    let savedTheme = config.themeDefault || "warm-paper";
    try {
      const t = localStorage.getItem("qe_theme");
      if (t && !isRealExam) savedTheme = t;
    } catch (e) {}
    document.documentElement.setAttribute("data-theme", savedTheme);
    document.body.setAttribute("data-font-mode", config.fontMode || "jakarta");
    document.body.setAttribute("data-size-mode", config.fontSizeMode || "large");
    if (isTkaLayout) document.body.classList.add("is-tka-layout");
  }
  applyInitialBodyAppearance();

  const firstNo = workingQuestions[0] ? workingQuestions[0].displayNo : 1;
  const lastNo = workingQuestions.length || 1;
  const mapBtnLabel = isTkaLayout ? "Daftar Soal ⊞" : `Peta (${firstNo}–${lastNo})`;

  root.innerHTML = "";

  // Watermark Print Elements
  if (config.printWatermarkHeader) {
    const ph = document.createElement("div");
    ph.className = "print-watermark-header";
    ph.style.textAlign = config.printWatermarkHeaderAlign || "center";
    ph.textContent = config.printWatermarkHeader;
    document.body.appendChild(ph);
  }
  if (config.printWatermarkFooter) {
    const pf = document.createElement("div");
    pf.className = "print-watermark-footer";
    pf.style.textAlign = config.printWatermarkFooterAlign || "center";
    pf.textContent = config.printWatermarkFooter;
    document.body.appendChild(pf);
  }

  // Header UI
  let headerEl = null;
  let tkaShellCard = null;
  let tkaHeaderNumEl = null;
  let tkaTimeCapsuleEl = null;
  let progressBtnEl = null;
  let mapToggleBtnEl = null;
  let viewToggleBtnEl = null;
  let gradeAllBtnEl = null;
  let resetAllBtnEl = null;
  let themeSelectEl = null;
  let fontDownBtn = null;
  let fontResetBtn = null;
  let fontUpBtn = null;

  if (isTkaLayout) {
    const banner = document.createElement("div");
    banner.className = "tka-banner";
    banner.innerHTML = `
      <div class="tka-banner-inner">
        <div>
          <h1 class="tka-brand-title">${escapeHtml(config.title)}</h1>
          <div class="tka-brand-sub">${escapeHtml(config.mapel)} • ${escapeHtml(config.kelas)} • ${escapeHtml(config.peruntukan)}</div>
        </div>
        <div class="tka-user-pill" id="tkaUserBadge">Peserta Ujian</div>
      </div>
    `;
    root.appendChild(banner);
  } else {
    headerEl = document.createElement("header");
    headerEl.className = "qe-header";
    headerEl.innerHTML = `
      <div class="qe-header-inner">
        <div class="qe-header-top">
          <h1 class="qe-title">${escapeHtml(config.title)}</h1>
          <div class="qe-toolbar">
            <button type="button" class="qe-btn" id="qeProgressBtn" data-position="atas_tombol_progress">0/${workingQuestions.length}</button>
            <button type="button" class="qe-btn qe-btn-success" id="gradeAllBtn">${isRealExam ? "Selesai & Submit Ujian" : "Selesai & Koreksi Semua"}</button>
            <button type="button" class="qe-btn" id="resetAllBtn" data-position="atas_tombol_reset">Reset</button>
          </div>
        </div>
        <div class="qe-toolbar">
          <button type="button" class="qe-btn qe-btn-primary" id="qeMapToggleBtn">${mapBtnLabel}</button>
          ${!isRealExam ? '<button type="button" class="qe-btn" id="qeViewToggleBtn">Tampilan: Semua Soal</button>' : ""}
          <div class="qe-toolbar qe-toolbar-extra">
            ${config.showFontControl ? '<button type="button" class="qe-btn" id="qeFontDown">A-</button><button type="button" class="qe-btn" id="qeFontReset">A</button><button type="button" class="qe-btn" id="qeFontUp">A+</button>' : ""}
            ${config.showThemeSwitcher ? '<select class="qe-select" id="qeThemeSelect" aria-label="Pilih Tema"></select>' : ""}
          </div>
        </div>
      </div>
    `;
    root.appendChild(headerEl);
  }

  const mainEl = document.createElement("main");
  mainEl.className = "qe-main";
  root.appendChild(mainEl);

  let contentHost = mainEl;
  if (isTkaLayout) {
    tkaShellCard = document.createElement("div");
    tkaShellCard.className = "tka-shell-card";
    tkaShellCard.innerHTML = `
      <div class="tka-topbar">
        <div class="tka-topbar-left">
          <h2 class="tka-q-heading" id="tkaQuestionHeading">Soal nomor 1</h2>
          ${
            config.showFontControl
              ? `<div class="tka-font-group">
                  <span>Ukuran font soal:</span>
                  <button type="button" class="tka-font-btn" id="qeFontDown" style="font-size:11px">A</button>
                  <button type="button" class="tka-font-btn" id="qeFontReset" style="font-size:14px">A</button>
                  <button type="button" class="tka-font-btn" id="qeFontUp" style="font-size:17px">A</button>
                 </div>`
              : ""
          }
        </div>
        <div class="tka-topbar-right">
          <button type="button" class="qe-btn qe-btn-primary" id="tkaInfoBtn">INFORMASI SOAL</button>
          <div class="tka-time-capsule">Sisa Waktu : <span id="tkaTimeText">${formatTimerClock(remainingSeconds)}</span></div>
          <button type="button" class="qe-btn qe-btn-primary" id="qeMapToggleBtn">${mapBtnLabel}</button>
          <button type="button" class="qe-btn qe-btn-success" id="gradeAllBtn" style="display:none">${isRealExam ? "Selesai & Submit Tes" : "Selesai & Koreksi"}</button>
        </div>
      </div>
    `;
    mainEl.appendChild(tkaShellCard);
    contentHost = tkaShellCard;
    tkaHeaderNumEl = document.getElementById("tkaQuestionHeading");
    tkaTimeCapsuleEl = document.getElementById("tkaTimeText");
  }

  progressBtnEl = document.getElementById("qeProgressBtn");
  mapToggleBtnEl = document.getElementById("qeMapToggleBtn");
  viewToggleBtnEl = document.getElementById("qeViewToggleBtn");
  gradeAllBtnEl = document.getElementById("gradeAllBtn");
  resetAllBtnEl = document.getElementById("resetAllBtn");
  themeSelectEl = document.getElementById("qeThemeSelect");
  fontDownBtn = document.getElementById("qeFontDown");
  fontResetBtn = document.getElementById("qeFontReset");
  fontUpBtn = document.getElementById("qeFontUp");

  if (themeSelectEl) {
    THEMES.forEach((t) => {
      const opt = document.createElement("option");
      opt.value = t.key;
      opt.textContent = t.label;
      themeSelectEl.appendChild(opt);
    });
    themeSelectEl.value = document.documentElement.getAttribute("data-theme") || "warm-paper";
    themeSelectEl.addEventListener("change", () => {
      document.documentElement.setAttribute("data-theme", themeSelectEl.value);
      try {
        localStorage.setItem("qe_theme", themeSelectEl.value);
      } catch (e) {}
    });
  }

  // Font Scale Control
  let fsScale = 1;
  function applyFsScale(next) {
    fsScale = Math.max(0.85, Math.min(1.45, +next.toFixed(2)));
    document.documentElement.style.setProperty("--q-fs-scale", String(fsScale));
  }
  if (fontDownBtn) fontDownBtn.addEventListener("click", () => applyFsScale(fsScale - 0.1));
  if (fontResetBtn) fontResetBtn.addEventListener("click", () => applyFsScale(1));
  if (fontUpBtn) fontUpBtn.addEventListener("click", () => applyFsScale(fsScale + 0.1));

  // Auto-Hide Header Saat Scroll Down
  if (headerEl && config.headerMode === "auto_hide") {
    window.addEventListener(
      "scroll",
      () => {
        if (window.scrollY > 60) {
          headerEl.classList.add("is-auto-hidden");
        } else if (window.scrollY <= 30) {
          headerEl.classList.remove("is-auto-hidden");
        }
      },
      { passive: true }
    );
  }

  // Disclaimer Atas
  if ((config.disclaimerMode === "top" || config.disclaimerMode === "both" || config.disclaimerMode === "compact_bar") && config.disclaimerText) {
    const discTop = document.createElement("div");
    discTop.className = "qe-disclaimer";
    discTop.textContent = config.disclaimerText;
    contentHost.appendChild(discTop);
  }

  // Panel Peta Soal
  const mapPanel = document.createElement("div");
  mapPanel.className = "map-panel qe-hidden";
  mapPanel.innerHTML = `
    <div class="map-panel-head">
      <strong>${isTkaLayout ? "Daftar Soal" : "Peta Nomor Soal"}</strong>
      <button type="button" class="qe-btn qe-btn-danger" id="qeCloseMapBtn" style="min-height:32px;padding:3px 10px;">✕</button>
    </div>
    <div class="map-grid" id="qeMapGrid"></div>
    <div class="map-legend">
      <span>⬜ Belum dijawab</span>
      <span>🟦 Terjawab</span>
      <span>🟨 Ragu-ragu</span>
      ${!isRealExam ? "<span>🟩 Benar • 🟥 Salah</span>" : ""}
    </div>
  `;
  contentHost.appendChild(mapPanel);
  const mapGridEl = document.getElementById("qeMapGrid");
  let mapAutoCloseTimer = null;

  function closeMapPanel() {
    if (mapAutoCloseTimer) {
      clearTimeout(mapAutoCloseTimer);
      mapAutoCloseTimer = null;
    }
    mapPanel.classList.add("qe-hidden");
  }

  function openMapPanel() {
    if (mapAutoCloseTimer) clearTimeout(mapAutoCloseTimer);
    mapPanel.classList.remove("qe-hidden");
    if (headerEl) headerEl.classList.remove("is-auto-hidden");
    mapAutoCloseTimer = setTimeout(closeMapPanel, 6000);
  }

  if (mapToggleBtnEl) {
    mapToggleBtnEl.addEventListener("click", () => {
      if (mapPanel.classList.contains("qe-hidden")) openMapPanel();
      else closeMapPanel();
    });
  }
  document.getElementById("qeCloseMapBtn").addEventListener("click", closeMapPanel);

  // Wrapper Soal + Print Spacer Table
  const qListEl = document.createElement("div");
  qListEl.className = "q-list";
  contentHost.appendChild(qListEl);

  // Slide Navigation Bar
  const slideNavBar = document.createElement("div");
  slideNavBar.className = "slide-nav-bar quiz-nav qe-hidden";
  slideNavBar.innerHTML = isTkaLayout
    ? `
      <button type="button" class="qe-btn qe-btn-danger nav-prev-btn" id="qePrevBtn">◀ Soal sebelumnya</button>
      <button type="button" class="btn-ragu" id="qeSlideRaguBtn" data-ragu-btn aria-pressed="false">☐ Ragu-ragu</button>
      <button type="button" class="qe-btn qe-btn-primary nav-next-btn" id="qeNextBtn">Soal berikutnya ▶</button>
    `
    : `
      <button type="button" class="qe-btn qe-btn-primary nav-prev-btn" id="qePrevBtn">◀ Sebelumnya</button>
      <button type="button" class="qe-btn qe-btn-primary nav-next-btn" id="qeNextBtn">Selanjutnya ▶</button>
    `;
  contentHost.appendChild(slideNavBar);

  const prevBtnEl = document.getElementById("qePrevBtn");
  const nextBtnEl = document.getElementById("qeNextBtn");
  const slideRaguBtnEl = document.getElementById("qeSlideRaguBtn");

  // Summary / Analytics / Announcement Container
  const summaryHost = document.createElement("div");
  summaryHost.id = "qeSummaryHost";
  contentHost.appendChild(summaryHost);

  // Disclaimer Bawah & Footer
  if ((config.disclaimerMode === "bottom" || config.disclaimerMode === "both") && config.disclaimerText) {
    const discBot = document.createElement("div");
    discBot.className = "qe-disclaimer";
    discBot.style.marginTop = "16px";
    discBot.textContent = config.disclaimerText;
    contentHost.appendChild(discBot);
  }

  if (config.footerText) {
    const footerEl = document.createElement("footer");
    footerEl.className = "page-bottom-footer";
    footerEl.textContent = config.footerText;
    contentHost.appendChild(footerEl);
  }

  // Floating Draggable Bottom-Center Timer
  let floatingTimerEl = null;
  let floatingClockEl = null;
  if (!isTkaLayout) {
    floatingTimerEl = document.createElement("div");
    floatingTimerEl.className = "qe-floating-timer";
    floatingTimerEl.innerHTML = `
      <span class="qe-timer-drag-handle" id="qeTimerLabel" data-position="atas_label_waktu">WAKTU</span>
      <span id="qeFloatingClock">${formatTimerClock(remainingSeconds)}</span>
      ${
        !isRealExam
          ? '<button type="button" class="qe-timer-mini-btn" id="qeTimerPauseBtn">Jeda</button><button type="button" class="qe-timer-mini-btn" id="qeTimerOffBtn">Off</button>'
          : ""
      }
    `;
    document.body.appendChild(floatingTimerEl);
    floatingClockEl = document.getElementById("qeFloatingClock");

    const timerLabelEl = document.getElementById("qeTimerLabel");
    if (timerLabelEl) {
      timerLabelEl.addEventListener("click", () => {
        if (!isRealExam && afclick !== 1) triggerShopeeAffiliateOnce("label_waktu");
      });
    }
    const pauseBtn = document.getElementById("qeTimerPauseBtn");
    const offBtn = document.getElementById("qeTimerOffBtn");
    if (pauseBtn) {
      pauseBtn.addEventListener("click", () => {
        timerPaused = !timerPaused;
        pauseBtn.textContent = timerPaused ? "Lanjut" : "Jeda";
      });
    }
    if (offBtn) {
      offBtn.addEventListener("click", () => {
        timerDisabled = true;
        if (timerIntervalId) clearInterval(timerIntervalId);
        floatingTimerEl.classList.add("qe-hidden");
      });
    }

    // Drag gesture for floating timer
    let dragActive = false;
    let dragOffX = 0;
    let dragOffY = 0;
    floatingTimerEl.addEventListener("pointerdown", (e) => {
      if (e.target.tagName === "BUTTON") return;
      dragActive = true;
      const rect = floatingTimerEl.getBoundingClientRect();
      dragOffX = e.clientX - rect.left;
      dragOffY = e.clientY - rect.top;
      floatingTimerEl.style.transform = "none";
      floatingTimerEl.style.left = rect.left + "px";
      floatingTimerEl.style.top = rect.top + "px";
      floatingTimerEl.style.bottom = "auto";
    });
    window.addEventListener("pointermove", (e) => {
      if (!dragActive) return;
      const nx = Math.max(8, Math.min(window.innerWidth - floatingTimerEl.offsetWidth - 8, e.clientX - dragOffX));
      const ny = Math.max(8, Math.min(window.innerHeight - floatingTimerEl.offsetHeight - 8, e.clientY - dragOffY));
      floatingTimerEl.style.left = nx + "px";
      floatingTimerEl.style.top = ny + "px";
    });
    window.addEventListener("pointerup", () => {
      dragActive = false;
    });
  }

  // Modal Form Identitas / Konfirmasi Tes (#examIdentityOverlay)
  let identityOverlayEl = null;
  if (isRealExam && (config.identityFormEnabled || isTkaLayout)) {
    identityOverlayEl = document.createElement("div");
    identityOverlayEl.id = "examIdentityOverlay";
    identityOverlayEl.className = "identity-overlay";
    identityOverlayEl.setAttribute("data-exam-identity-overlay", "true");

    if (config.identityFormEnabled) {
      const isNonEdu = config.identityCategory === "non_education";
      const fieldsHtml = isNonEdu
        ? `
          <div class="identity-field-group"><label for="exam_hp">Nomor Handphone</label><input type="tel" name="hp" id="exam_hp" data-profile-field="phone" inputmode="numeric" autocomplete="tel" placeholder="08xxxxxxxxxx" required /></div>
          <div class="identity-field-group"><label for="exam_nama_peserta">Nama Peserta</label><input type="text" name="nama_peserta" id="exam_nama_peserta" data-profile-field="username" required /></div>
          <div class="identity-field-group"><label for="exam_instansi">Instansi</label><input type="text" name="instansi" id="exam_instansi" data-profile-field="institution_name" required /></div>
          <div class="identity-field-group"><label for="exam_jabatan">Jabatan</label><input type="text" name="jabatan" id="exam_jabatan" data-profile-field="position_or_role" required /></div>
          <div class="identity-field-group"><label for="exam_pendidikan">Pendidikan</label><input type="text" name="pendidikan" id="exam_pendidikan" data-profile-field="grade_or_class" required /></div>
          <div class="identity-field-group"><label for="exam_alamat">Alamat</label><input type="text" name="alamat" id="exam_alamat" data-profile-field="city" required /></div>
        `
        : `
          <div class="identity-field-group"><label for="exam_hp">Nomor Handphone</label><input type="tel" name="hp" id="exam_hp" data-profile-field="phone" inputmode="numeric" autocomplete="tel" placeholder="08xxxxxxxxxx" required /></div>
          <div class="identity-field-group"><label for="exam_nama_peserta">Nama Siswa / Mahasiswa</label><input type="text" name="nama_peserta" id="exam_nama_peserta" data-profile-field="username" required /></div>
          <div class="identity-field-group"><label for="exam_jenjang">Jenjang</label><select name="jenjang" id="exam_jenjang" data-profile-field="grade_or_class" required><option value="SD">SD</option><option value="SMP" selected>SMP</option><option value="SMA">SMA</option><option value="SMK">SMK</option><option value="Kuliah">Kuliah</option></select></div>
          <div class="identity-field-group"><label for="exam_institusi" id="lblExamInstitusi">Sekolah / Kampus</label><input type="text" name="institusi" id="exam_institusi" data-profile-field="school_name" required /></div>
          <div class="identity-field-group"><label for="exam_kelas">Kelas</label><input type="text" name="kelas" id="exam_kelas" data-profile-field="grade_or_class" placeholder="Misal: 8A" required /></div>
        `;
      identityOverlayEl.innerHTML = `
        <div class="identity-modal-card">
          <h2 style="margin:0 0 6px;">${isTkaLayout ? "Konfirmasi Tes & Identitas Peserta" : "Identitas Peserta Ujian"}</h2>
          <p style="margin:0 0 14px;font-size:14px;color:#475569;">${escapeHtml(config.title)} • Waktu ${config.durationMinutes} menit</p>
          <form id="exam_identity_form">
            ${fieldsHtml}
            <div id="examIdentityError" style="color:#dc2626;font-size:13.5px;font-weight:700;margin-bottom:10px;"></div>
            <button type="submit" id="exam_submit_identity" class="qe-btn qe-btn-primary" style="width:100%;min-height:46px;">Mulai Ujian</button>
          </form>
        </div>
      `;
    } else {
      identityOverlayEl.innerHTML = `
        <div class="identity-modal-card">
          <h2 style="margin:0 0 12px;">Konfirmasi Tes</h2>
          <div class="tka-confirm-row"><span>Nama Tes</span><strong>${escapeHtml(config.title)}</strong></div>
          <div class="tka-confirm-row"><span>Status Tes</span><strong>Tes Baru</strong></div>
          <div class="tka-confirm-row"><span>Mata Pelajaran</span><strong>${escapeHtml(config.mapel)} (${escapeHtml(config.kelas)})</strong></div>
          <div class="tka-confirm-row" style="margin-bottom:16px;"><span>Alokasi Waktu Tes</span><strong>${config.durationMinutes} Menit</strong></div>
          <button type="button" id="exam_submit_identity" class="qe-btn qe-btn-primary" style="width:100%;min-height:46px;">Mulai</button>
        </div>
      `;
    }
    document.body.appendChild(identityOverlayEl);

    const jenjangSel = document.getElementById("exam_jenjang");
    if (jenjangSel) {
      jenjangSel.addEventListener("change", () => {
        const lbl = document.getElementById("lblExamInstitusi");
        if (lbl) lbl.textContent = jenjangSel.value === "Kuliah" ? "Nama Kampus" : "Sekolah / Kampus";
      });
    }

    const startHandler = (ev) => {
      if (ev) ev.preventDefault();
      if (config.identityFormEnabled) {
        const hpEl = document.getElementById("exam_hp");
        const normHp = normalizePhoneForSqlite(hpEl.value);
        if (!/^(?:0|62)8[1-9][0-9]{7,11}$/.test(normHp)) {
          document.getElementById("examIdentityError").textContent = "Nomor HP harus valid (mis. 08xxxxxxxxxx / 628xxxxxxxxxx).";
          return;
        }
        const payload =
          config.identityCategory === "non_education"
            ? {
                hp: normHp,
                nama_peserta: document.getElementById("exam_nama_peserta").value.trim(),
                instansi: document.getElementById("exam_instansi").value.trim(),
                jabatan: document.getElementById("exam_jabatan").value.trim(),
                pendidikan: document.getElementById("exam_pendidikan").value.trim(),
                alamat: document.getElementById("exam_alamat").value.trim(),
                profile_context: "non_education",
                submitted_at_iso: new Date().toISOString()
              }
            : {
                hp: normHp,
                nama_peserta: document.getElementById("exam_nama_peserta").value.trim(),
                jenjang: document.getElementById("exam_jenjang").value,
                institusi: document.getElementById("exam_institusi").value.trim(),
                kelas: document.getElementById("exam_kelas").value.trim(),
                profile_context: "education",
                submitted_at_iso: new Date().toISOString()
              };
        window.EXAM_PARTICIPANT_PAYLOAD = payload;
        try {
          localStorage.setItem("EXAM_PARTICIPANT_PAYLOAD", JSON.stringify(payload));
        } catch (e) {}
        const tkaBadge = document.getElementById("tkaUserBadge");
        if (tkaBadge && payload.nama_peserta) {
          tkaBadge.textContent = `${payload.nama_peserta} (${payload.kelas || payload.instansi || ""})`;
        }
      }
      identityOverlayEl.classList.add("hidden");
      identityOverlayEl.classList.add("qe-hidden");
      identityOverlayEl.style.display = "none";
      examStage = config.strictLock ? 2 : 3;
      activeQuestionStartMs = performance.now();
      applyExamButtonLocks();
    };

    const formEl = document.getElementById("exam_identity_form");
    if (formEl) formEl.addEventListener("submit", startHandler);
    else document.getElementById("exam_submit_identity").addEventListener("click", startHandler);
  }

  // Modal Konfirmasi Submit & Info TKA
  const submitModalEl = document.createElement("div");
  submitModalEl.className = "identity-overlay qe-hidden";
  submitModalEl.innerHTML = `
    <div class="identity-modal-card">
      <h2 style="margin:0 0 10px;">Konfirmasi Submit Jawaban</h2>
      <p id="qeConfirmBody" style="margin:0 0 14px;font-size:15px;"></p>
      <div id="qeConfirmActions" style="display:flex;flex-wrap:wrap;gap:10px;justify-content:flex-end;"></div>
    </div>
  `;
  document.body.appendChild(submitModalEl);

  function openConfirmSubmitDialog() {
    const raguNos = workingQuestions.filter((q) => raguState[q.id]).map((q) => q.displayNo);
    const answeredCount = workingQuestions.filter((q) => isQuestionAnswered(q)).length;
    const bodyEl = document.getElementById("qeConfirmBody");
    const actEl = document.getElementById("qeConfirmActions");
    actEl.innerHTML = "";

    if (raguNos.length > 0) {
      bodyEl.innerHTML = `<strong>Perhatian:</strong> Soal nomor <strong>[${raguNos.join(", ")}]</strong> masih dilabeli <em>Ragu-ragu</em> (${answeredCount}/${workingQuestions.length} soal terjawab). Apakah Anda yakin akan tetap submit jawaban sekarang, atau ingin mengecek ulang?`;
      const btnCheckRagu = document.createElement("button");
      btnCheckRagu.type = "button";
      btnCheckRagu.className = "qe-btn qe-btn-warning";
      btnCheckRagu.textContent = "Cek Ulang Soal Ragu-ragu";
      btnCheckRagu.addEventListener("click", () => {
        submitModalEl.classList.add("qe-hidden");
        const firstRaguIdx = workingQuestions.findIndex((q) => raguState[q.id]);
        if (firstRaguIdx >= 0) jumpToQuestionIndex(firstRaguIdx);
        openMapPanel();
      });
      actEl.appendChild(btnCheckRagu);
    } else {
      bodyEl.textContent = `Apakah Anda yakin akan submit jawaban sekarang? (${answeredCount} dari ${workingQuestions.length} soal terjawab). Setelah submit, Anda tidak dapat lagi mengubah jawaban.`;
    }

    const btnBack = document.createElement("button");
    btnBack.type = "button";
    btnBack.className = "qe-btn";
    btnBack.style.color = "#0f172a";
    btnBack.style.borderColor = "#94a3b8";
    btnBack.textContent = "Kembali Mengerjakan";
    btnBack.addEventListener("click", () => submitModalEl.classList.add("qe-hidden"));
    actEl.appendChild(btnBack);

    const btnConfirm = document.createElement("button");
    btnConfirm.type = "button";
    btnConfirm.id = "confirmSubmitNowBtn";
    btnConfirm.className = "qe-btn qe-btn-success";
    btnConfirm.textContent = "Ya, Tetap Submit Sekarang";
    btnConfirm.addEventListener("click", () => {
      submitModalEl.classList.add("qe-hidden");
      gradeAllQuestions();
    });
    actEl.appendChild(btnConfirm);

    submitModalEl.classList.remove("qe-hidden");
  }

  const tkaInfoBtn = document.getElementById("tkaInfoBtn");
  if (tkaInfoBtn) {
    tkaInfoBtn.addEventListener("click", () => {
      const bodyEl = document.getElementById("qeConfirmBody");
      const actEl = document.getElementById("qeConfirmActions");
      bodyEl.innerHTML = `<strong>${escapeHtml(config.title)}</strong><br>Mapel: ${escapeHtml(config.mapel)} (${escapeHtml(config.kelas)})<br>Jumlah Soal: ${workingQuestions.length} butir<br>Alokasi Waktu: ${config.durationMinutes} menit.`;
      actEl.innerHTML = "";
      const closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.className = "qe-btn qe-btn-primary";
      closeBtn.textContent = "Tutup";
      closeBtn.addEventListener("click", () => submitModalEl.classList.add("qe-hidden"));
      actEl.appendChild(closeBtn);
      submitModalEl.classList.remove("qe-hidden");
    });
  }

  // Non-blocking Time Alerts
  function showTimeAlertBanner(msg) {
    const old = document.querySelector(".qe-time-banner");
    if (old) old.remove();
    const b = document.createElement("div");
    b.className = "qe-time-banner";
    b.innerHTML = `<span>⏳ ${escapeHtml(msg)}</span><button type="button" style="border:none;background:#92400e;color:#fff;border-radius:6px;padding:3px 9px;cursor:pointer;font-weight:800;">✕</button>`;
    b.querySelector("button").addEventListener("click", () => b.remove());
    document.body.appendChild(b);
    setTimeout(() => {
      if (b.parentNode) b.remove();
    }, 8000);
  }

  function startCountdownIfNeeded() {
    if (timerStarted || timerDisabled || examSubmitted) return;
    timerStarted = true;
    timerIntervalId = setInterval(() => {
      if (timerPaused || timerDisabled || examSubmitted) return;
      remainingSeconds = Math.max(0, remainingSeconds - 1);
      const formatted = formatTimerClock(remainingSeconds);
      if (floatingClockEl) floatingClockEl.textContent = formatted;
      if (tkaTimeCapsuleEl) tkaTimeCapsuleEl.textContent = formatted;

      if (isRealExam) {
        [15, 10, 5, 2].forEach((minMark) => {
          if (remainingSeconds === minMark * 60 && !shownTimeWarnings[minMark]) {
            shownTimeWarnings[minMark] = true;
            showTimeAlertBanner(`Perhatian: Sisa waktu ujian tinggal ${minMark} menit!`);
          }
        });
      }

      if (remainingSeconds === 0) {
        clearInterval(timerIntervalId);
        showTimeAlertBanner("Waktu pengerjaan habis");
        gradeAllQuestions();
      }
    }, 1000);
  }

  // State Machine Penguncian Tombol (Strict Lock 3 Tahap)
  function applyExamButtonLocks() {
    if (!isRealExam || !config.strictLock) return;
    const cards = Array.from(qListEl.querySelectorAll(".q-card"));
    cards.forEach((card, idx) => {
      const inputs = card.querySelectorAll(".option-card, .bs-btn, select, input, .btn-ragu, .btn-cek");
      inputs.forEach((el) => {
        if (examSubmitted) {
          el.disabled = true;
          el.setAttribute("aria-disabled", "true");
          return;
        }
        if (examStage === 1) {
          el.disabled = true;
          el.setAttribute("aria-disabled", "true");
        } else if (examStage === 2) {
          const isFirstCardOpt = idx === 0 && !el.classList.contains("btn-ragu") && !el.classList.contains("btn-cek");
          el.disabled = !isFirstCardOpt;
          if (!isFirstCardOpt) el.setAttribute("aria-disabled", "true");
          else el.removeAttribute("aria-disabled");
        } else {
          const isForbidden = el.classList.contains("btn-cek");
          el.disabled = isForbidden;
          if (isForbidden) el.setAttribute("aria-disabled", "true");
          else el.removeAttribute("aria-disabled");
        }
      });
    });

    const stage3Only = [mapToggleBtnEl, prevBtnEl, nextBtnEl, slideRaguBtnEl, gradeAllBtnEl];
    stage3Only.forEach((btn) => {
      if (!btn) return;
      const shouldDisable = examSubmitted || examStage < 3;
      btn.disabled = shouldDisable;
      if (shouldDisable) btn.setAttribute("aria-disabled", "true");
      else btn.removeAttribute("aria-disabled");
    });

    [fontDownBtn, fontResetBtn, fontUpBtn, themeSelectEl, resetAllBtnEl].forEach((btn) => {
      if (!btn) return;
      btn.disabled = true;
      btn.setAttribute("aria-disabled", "true");
    });
  }

  function syncAllCekButtonsState() {
    if (isRealExam) return;
    workingQuestions.forEach((q) => {
      const btn = document.getElementById(`cek-btn-${q.id}`);
      if (!btn) return;
      if (checkedQuestions[q.id] && afclick === 1) {
        btn.disabled = true;
        btn.setAttribute("aria-disabled", "true");
        btn.style.pointerEvents = "none";
        btn.removeAttribute("href");
      }
    });
  }

  // Render Pertanyaan (Kontrak DOM doku.tracker.html)
  function renderQuestions() {
    qListEl.innerHTML = "";
    mapGridEl.innerHTML = "";

    workingQuestions.forEach((q, qIdx) => {
      // Map Button
      const mapBtn = document.createElement("button");
      mapBtn.type = "button";
      mapBtn.className = "map-num-btn";
      mapBtn.textContent = String(q.displayNo);
      mapBtn.dataset.navQuestion = String(q.kisiNo != null ? q.kisiNo : q.displayNo);
      mapBtn.addEventListener("click", () => {
        jumpToQuestionIndex(qIdx);
        closeMapPanel();
      });
      mapGridEl.appendChild(mapBtn);

      // Question Card (<article class="q-card">)
      const article = document.createElement("article");
      article.className = "q-card" + (q.stimulus ? " has-stimulus" : "");
      article.id = `soal-${q.displayNo}`;
      article.dataset.qIndex = String(qIdx);
      article.dataset.questionNumber = String(q.kisiNo != null ? q.kisiNo : q.displayNo);
      article.dataset.questionTopic = q.topic || "";

      const header = document.createElement("div");
      header.className = "q-card-header";
      const tagsHtml = q.tags.map((t) => `<span class="q-tag-pill">${escapeHtml(t)}</span>`).join("");
      header.innerHTML = `
        <span class="q-num-badge">Soal ${q.displayNo}</span>
        <div class="q-tags">
          <span class="q-tag-pill">${escapeHtml(q.type)}</span>
          <span class="q-tag-pill">${escapeHtml(q.topic)}</span>
          ${tagsHtml}
        </div>
      `;
      article.appendChild(header);

      const splitWrap = document.createElement("div");
      splitWrap.className = "q-layout-split";

      if (q.stimulus) {
        const stimEl = document.createElement("div");
        stimEl.className = "q-stimulus";
        stimEl.innerHTML = q.stimulus;
        splitWrap.appendChild(stimEl);
      }

      const rightPane = document.createElement("div");
      rightPane.className = "q-question-pane";

      // Stem + Google G icon
      const stemWrap = document.createElement("div");
      stemWrap.className = "q-stem-wrap q-line-with-g";
      const stemText = document.createElement("div");
      stemText.className = "q-line-text";
      stemText.innerHTML = q.stem || "";
      stemWrap.appendChild(stemText);

      if (config.googleAiSoal && (!isRealExam || config.postSubmitMode !== "announcement_only")) {
        const gBtn = createGoogleIconAnchor(q.stem, `Cari penjelasan soal ${q.displayNo} di Google`);
        if (isRealExam) gBtn.classList.add("qe-hidden", "qe-post-submit-g");
        stemWrap.appendChild(gBtn);
      }
      rightPane.appendChild(stemWrap);

      // Options per tipe
      if (q.type === "PG" || q.type === "PGK") {
        const optList = document.createElement("div");
        optList.className = "options-list" + (q.type === "PGK" ? " opt-checkbox-mark" : "");
        Object.entries(q.options || {}).forEach(([optKey, optText]) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "option-card";
          btn.dataset.optKey = optKey;
          btn.setAttribute("aria-pressed", "false");

          const pill = document.createElement("span");
          pill.className = "opt-key-pill";
          pill.textContent = optKey;
          btn.appendChild(pill);

          const lineWrap = document.createElement("div");
          lineWrap.className = "q-line-with-g";
          lineWrap.style.flex = "1";
          const txtSpan = document.createElement("span");
          txtSpan.className = "q-line-text";
          txtSpan.innerHTML = optText;
          lineWrap.appendChild(txtSpan);

          if (config.googleAiOpsi && (!isRealExam || config.postSubmitMode !== "announcement_only")) {
            const gOpt = createGoogleIconAnchor(optText, `Cari penjelasan opsi ${optKey}`);
            if (isRealExam) gOpt.classList.add("qe-hidden", "qe-post-submit-g");
            lineWrap.appendChild(gOpt);
          }

          btn.appendChild(lineWrap);
          btn.addEventListener("click", () => {
            if (examSubmitted) return;
            startCountdownIfNeeded();
            if (examStage === 2 && qIdx === 0) {
              examStage = 3;
              applyExamButtonLocks();
            }
            if (q.type === "PG") {
              userAnswers[q.id] = optKey;
              optList.querySelectorAll(".option-card").forEach((b) => {
                const active = b.dataset.optKey === optKey;
                b.classList.toggle("selected", active);
                b.setAttribute("aria-pressed", active ? "true" : "false");
              });
            } else {
              const prev = Array.isArray(userAnswers[q.id]) ? userAnswers[q.id].slice() : [];
              const pos = prev.indexOf(optKey);
              if (pos >= 0) prev.splice(pos, 1);
              else prev.push(optKey);
              userAnswers[q.id] = prev;
              const isSel = prev.includes(optKey);
              btn.classList.toggle("selected", isSel);
              btn.setAttribute("aria-pressed", isSel ? "true" : "false");
            }
            updateProgressAndMap();
          });
          optList.appendChild(btn);
        });
        rightPane.appendChild(optList);
      } else if (q.type === "BS") {
        const tblWrap = document.createElement("div");
        tblWrap.className = "bs-table-wrap";
        const tbl = document.createElement("table");
        tbl.className = "bs-table";
        tbl.innerHTML = "<thead><tr><th>Pernyataan</th><th>Benar / Salah</th></tr></thead><tbody></tbody>";
        const tbody = tbl.querySelector("tbody");
        (q.statements || []).forEach((st) => {
          const tr = document.createElement("tr");
          tr.className = "bs-row";
          tr.dataset.stmtId = st.id;
          const tdText = document.createElement("td");
          tdText.innerHTML = st.text;
          const tdCtrl = document.createElement("td");
          const grp = document.createElement("div");
          grp.className = "bs-btn-group";
          ["B", "S"].forEach((val) => {
            const bBtn = document.createElement("button");
            bBtn.type = "button";
            bBtn.className = "bs-btn";
            bBtn.textContent = val;
            bBtn.addEventListener("click", () => {
              if (examSubmitted) return;
              startCountdownIfNeeded();
              if (examStage === 2 && qIdx === 0) {
                examStage = 3;
                applyExamButtonLocks();
              }
              userAnswers[q.id] = userAnswers[q.id] || {};
              userAnswers[q.id][st.id] = val;
              grp.querySelectorAll(".bs-btn").forEach((b) => b.classList.toggle("selected", b.textContent === val));
              updateProgressAndMap();
            });
            grp.appendChild(bBtn);
          });
          tdCtrl.appendChild(grp);
          tr.appendChild(tdText);
          tr.appendChild(tdCtrl);
          tbody.appendChild(tr);
        });
        tblWrap.appendChild(tbl);
        rightPane.appendChild(tblWrap);
      } else if (q.type === "MATCH" || q.type === "MENJODOHKAN") {
        const matchWrap = document.createElement("div");
        matchWrap.className = "match-list";
        const rightPool = q._shuffledRightOptions || shuffleArray((q.pairs || []).map((p) => p.right));
        (q.pairs || []).forEach((pair, pIdx) => {
          const row = document.createElement("div");
          row.className = "match-row";
          const leftLbl = document.createElement("div");
          leftLbl.innerHTML = pair.left;
          const sel = document.createElement("select");
          sel.className = "match-select";
          sel.innerHTML = '<option value="">-- Pilih Pasangan --</option>';
          rightPool.forEach((rVal) => {
            const o = document.createElement("option");
            o.value = rVal;
            o.textContent = rVal;
            sel.appendChild(o);
          });
          sel.addEventListener("change", () => {
            if (examSubmitted) return;
            startCountdownIfNeeded();
            if (examStage === 2 && qIdx === 0) {
              examStage = 3;
              applyExamButtonLocks();
            }
            userAnswers[q.id] = userAnswers[q.id] || {};
            userAnswers[q.id][pIdx] = sel.value;
            updateProgressAndMap();
          });
          row.appendChild(leftLbl);
          row.appendChild(sel);
          matchWrap.appendChild(row);
        });
        rightPane.appendChild(matchWrap);
      } else if (q.type === "ISIAN") {
        const inp = document.createElement("input");
        inp.type = "text";
        inp.className = "isian-input";
        inp.placeholder = "Ketik jawaban Anda di sini...";
        inp.addEventListener("input", () => {
          if (examSubmitted) return;
          startCountdownIfNeeded();
          if (examStage === 2 && qIdx === 0) {
            examStage = 3;
            applyExamButtonLocks();
          }
          userAnswers[q.id] = inp.value;
          updateProgressAndMap();
        });
        rightPane.appendChild(inp);
      }

      // Action Row (.btn-ragu & .btn-cek)
      const actRow = document.createElement("div");
      actRow.className = "q-actions";

      if (!isTkaLayout) {
        const raguBtn = document.createElement("button");
        raguBtn.type = "button";
        raguBtn.className = "btn-ragu";
        raguBtn.setAttribute("data-ragu-btn", "true");
        raguBtn.setAttribute("aria-pressed", "false");
        raguBtn.textContent = "Ragu-ragu";
        raguBtn.addEventListener("click", () => toggleRaguQuestion(q.id));
        actRow.appendChild(raguBtn);
      }

      if (!isRealExam && config.showCekPerSoal) {
        const cekBtn = document.createElement("button");
        cekBtn.type = "button";
        cekBtn.className = "btn-cek";
        cekBtn.id = `cek-btn-${q.id}`;
        cekBtn.dataset.position = "tengah_tombol_cek";
        cekBtn.textContent = "CEK";
        cekBtn.addEventListener("click", () => checkSingleQuestion(q.id));
        actRow.appendChild(cekBtn);
      }

      if (actRow.children.length > 0) rightPane.appendChild(actRow);

      // Warning & Explanation Box
      const warnEl = document.createElement("div");
      warnEl.className = "q-cek-warn qe-hidden";
      warnEl.id = `cek-warn-${q.id}`;
      rightPane.appendChild(warnEl);

      const expEl = document.createElement("div");
      expEl.className = "exp-box";
      expEl.id = `exp-box-${q.id}`;
      expEl.dataset.position = "tengah_kotak_pembahasan";
      expEl.addEventListener("click", () => {
        if (!isRealExam && checkedQuestions[q.id] && afclick !== 1) {
          triggerShopeeAffiliateOnce("kotak_pembahasan");
        }
      });
      rightPane.appendChild(expEl);

      splitWrap.appendChild(rightPane);
      article.appendChild(splitWrap);
      qListEl.appendChild(article);
    });

    applyViewModeVisibility();
    updateProgressAndMap();
    applyExamButtonLocks();
  }

  function toggleRaguQuestion(qId) {
    if (examSubmitted || checkedQuestions[qId]) return;
    raguState[qId] = !raguState[qId];
    const qIdx = workingQuestions.findIndex((item) => item.id === qId);
    const card = qListEl.children[qIdx];
    if (card) {
      card.classList.toggle("is-ragu", raguState[qId]);
      if (raguState[qId]) card.setAttribute("data-ragu", "true");
      else card.removeAttribute("data-ragu");
      const btn = card.querySelector(".btn-ragu");
      if (btn) {
        btn.classList.toggle("is-ragu", raguState[qId]);
        btn.setAttribute("aria-pressed", raguState[qId] ? "true" : "false");
      }
    }
    if (slideRaguBtnEl && workingQuestions[currentSlideIdx] && workingQuestions[currentSlideIdx].id === qId) {
      slideRaguBtnEl.classList.toggle("is-ragu", raguState[qId]);
      slideRaguBtnEl.setAttribute("aria-pressed", raguState[qId] ? "true" : "false");
    }
    updateProgressAndMap();
  }

  function renderExplanationIntoCard(q, card, status) {
    const expEl = document.getElementById(`exp-box-${q.id}`);
    if (!expEl) return;
    const statusLabel =
      status === "correct" ? "Benar" : status === "partial" ? "Sebagian Benar" : status === "wrong" ? "Kurang Tepat" : "Tidak Dijawab";
    const statusClass = status === "correct" ? "ok" : status === "partial" ? "partial" : "bad";

    let keyText = "";
    if (q.type === "PG") keyText = q.answer;
    else if (q.type === "PGK") keyText = (q.answer || []).join(", ");
    else if (q.type === "BS") keyText = (q.statements || []).map((s, i) => `P${i + 1}:${s.answer}`).join(" | ");
    else if (q.type === "MATCH" || q.type === "MENJODOHKAN") keyText = (q.pairs || []).map((p) => `${p.left} → ${p.right}`).join("; ");
    else keyText = Array.isArray(q.answer) ? q.answer.join(" / ") : q.answer;

    card.dataset.answerStatus = status;
    card.dataset.correctAnswer = String(keyText);

    // Tandai opsi visual
    if (q.type === "PG" || q.type === "PGK") {
      const correctKeys = q.type === "PG" ? [q.answer] : q.answer || [];
      const userKeys = q.type === "PG" ? [userAnswers[q.id]] : userAnswers[q.id] || [];
      card.querySelectorAll(".option-card").forEach((btn) => {
        const k = btn.dataset.optKey;
        if (correctKeys.includes(k)) btn.classList.add("correct-opt");
        else if (userKeys.includes(k)) btn.classList.add("wrong-opt");
      });
    } else if (q.type === "BS") {
      const ans = userAnswers[q.id] || {};
      (q.statements || []).forEach((s) => {
        const row = card.querySelector(`.bs-row[data-stmt-id="${s.id}"]`);
        if (row && ans[s.id]) {
          row.classList.add(ans[s.id] === s.answer ? "bs-row-ok" : "bs-row-bad");
        }
      });
    }

    let wrongHtml = "";
    if (config.pembahasanSemuaOpsi && q.wrongReasons && typeof q.wrongReasons === "object") {
      const items = Object.entries(q.wrongReasons)
        .map(([k, r]) => `<li><strong>Opsi ${escapeHtml(k)}:</strong> ${r}</li>`)
        .join("");
      if (items) wrongHtml = `<ul class="exp-wrong-list">${items}</ul>`;
    }

    expEl.innerHTML = `
      <span class="exp-status ${statusClass}">${statusLabel}</span>
      <div><strong>Kunci Jawaban:</strong> ${escapeHtml(keyText)}</div>
      <div style="margin-top:6px;">${q.explanation || ""}</div>
      ${wrongHtml}
    `;
    expEl.classList.add("visible");
  }

  function checkSingleQuestion(qId) {
    if (isRealExam) return;
    const qIdx = workingQuestions.findIndex((item) => item.id === qId);
    const q = workingQuestions[qIdx];
    if (!q) return;
    const card = qListEl.children[qIdx];
    const warnEl = document.getElementById(`cek-warn-${q.id}`);
    const btn = document.getElementById(`cek-btn-${q.id}`);

    if (!isQuestionAnswered(q)) {
      if (warnEl) {
        warnEl.textContent = `Silakan pilih atau lengkapi jawaban Soal ${q.displayNo} terlebih dahulu.`;
        warnEl.classList.remove("qe-hidden");
        warnEl.style.animation = "none";
        void warnEl.offsetWidth;
        warnEl.style.animation = "";
      }
      if (afclick !== 1) triggerShopeeAffiliateOnce("cek_belum_jawab");
      return;
    }

    if (warnEl) warnEl.classList.add("qe-hidden");
    if (checkedQuestions[q.id]) return;

    checkedQuestions[q.id] = true;
    raguState[q.id] = false;
    if (card) {
      card.classList.remove("is-ragu");
      const raguBtn = card.querySelector(".btn-ragu");
      if (raguBtn) raguBtn.disabled = true;
    }

    const status = evaluateQuestion(q);
    renderExplanationIntoCard(q, card, status);
    updateProgressAndMap();

    if (btn && afclick !== 1 && SHOPEE_AFFILIATE_URL) {
      const linkBtn = document.createElement("a");
      linkBtn.className = "btn-cek";
      linkBtn.id = btn.id;
      linkBtn.href = SHOPEE_AFFILIATE_URL;
      linkBtn.target = "_blank";
      linkBtn.rel = "noopener noreferrer";
      linkBtn.dataset.position = "tengah_tombol_cek";
      linkBtn.textContent = "CEK";
      linkBtn.addEventListener("click", () => {
        triggerShopeeAffiliateOnce("cek_tautan_setelah_bahas", true);
      });
      btn.replaceWith(linkBtn);
    } else if (btn) {
      btn.disabled = true;
      btn.setAttribute("aria-disabled", "true");
    }
  }

  function updateProgressAndMap() {
    let answered = 0;
    const mapBtns = mapGridEl.querySelectorAll(".map-num-btn");
    workingQuestions.forEach((q, idx) => {
      const hasAns = isQuestionAnswered(q);
      if (hasAns) answered++;
      const mBtn = mapBtns[idx];
      if (!mBtn) return;
      mBtn.classList.toggle("is-current", viewMode === "slide" && idx === currentSlideIdx);
      mBtn.classList.toggle("is-answered", hasAns);
      mBtn.classList.toggle("is-ragu", Boolean(raguState[q.id]));
      if (checkedQuestions[q.id] || (examSubmitted && config.postSubmitMode !== "announcement_only")) {
        const st = evaluateQuestion(q);
        mBtn.classList.toggle("is-correct", st === "correct");
        mBtn.classList.toggle("is-wrong", st === "wrong" || st === "partial" || st === "unanswered");
      } else {
        mBtn.classList.remove("is-correct", "is-wrong");
      }
    });
    if (progressBtnEl) progressBtnEl.textContent = `${answered}/${workingQuestions.length}`;
  }

  function applyViewModeVisibility() {
    const cards = Array.from(qListEl.querySelectorAll(".q-card"));
    if (viewMode === "slide") {
      cards.forEach((c, idx) => {
        c.classList.toggle("qe-hidden", idx !== currentSlideIdx);
      });
      slideNavBar.classList.remove("qe-hidden");
      if (prevBtnEl) prevBtnEl.disabled = currentSlideIdx === 0 || (isRealExam && config.strictLock && examStage < 3);
      if (nextBtnEl) {
        const isLast = currentSlideIdx >= workingQuestions.length - 1;
        nextBtnEl.textContent = isLast ? (isRealExam ? "Selesai & Submit Tes" : "Selesai & Koreksi") : isTkaLayout ? "Soal berikutnya ▶" : "Selanjutnya ▶";
      }
      if (tkaHeaderNumEl && workingQuestions[currentSlideIdx]) {
        tkaHeaderNumEl.textContent = `Soal nomor ${workingQuestions[currentSlideIdx].displayNo}`;
      }
      if (slideRaguBtnEl && workingQuestions[currentSlideIdx]) {
        const isR = Boolean(raguState[workingQuestions[currentSlideIdx].id]);
        slideRaguBtnEl.classList.toggle("is-ragu", isR);
        slideRaguBtnEl.setAttribute("aria-pressed", isR ? "true" : "false");
      }
    } else {
      cards.forEach((c) => c.classList.remove("qe-hidden"));
      slideNavBar.classList.add("qe-hidden");
    }
    if (viewToggleBtnEl) {
      viewToggleBtnEl.textContent = viewMode === "slide" ? "Tampilan: 1 Soal/Layar" : "Tampilan: Semua Soal";
    }
  }

  function jumpToQuestionIndex(idx) {
    const safeIdx = Math.max(0, Math.min(workingQuestions.length - 1, idx));
    const targetQ = workingQuestions[safeIdx];
    if (targetQ) switchActiveQuestionTracking(targetQ.kisiNo);
    if (viewMode === "slide") {
      currentSlideIdx = safeIdx;
      applyViewModeVisibility();
      updateProgressAndMap();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      const card = qListEl.children[safeIdx];
      if (card) card.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  if (prevBtnEl) {
    prevBtnEl.addEventListener("click", () => {
      if (currentSlideIdx > 0) jumpToQuestionIndex(currentSlideIdx - 1);
    });
  }
  if (nextBtnEl) {
    nextBtnEl.addEventListener("click", () => {
      if (currentSlideIdx < workingQuestions.length - 1) {
        jumpToQuestionIndex(currentSlideIdx + 1);
      } else {
        if (isRealExam) openConfirmSubmitDialog();
        else gradeAllQuestions();
      }
    });
  }
  if (slideRaguBtnEl) {
    slideRaguBtnEl.addEventListener("click", () => {
      const q = workingQuestions[currentSlideIdx];
      if (q) toggleRaguQuestion(q.id);
    });
  }
  if (viewToggleBtnEl) {
    viewToggleBtnEl.addEventListener("click", () => {
      viewMode = viewMode === "scroll" ? "slide" : "scroll";
      applyViewModeVisibility();
      updateProgressAndMap();
    });
  }
  if (progressBtnEl) {
    progressBtnEl.addEventListener("click", () => {
      if (!isRealExam && afclick !== 1) triggerShopeeAffiliateOnce("tombol_progress");
    });
  }
  if (gradeAllBtnEl) {
    gradeAllBtnEl.addEventListener("click", () => {
      if (isRealExam) openConfirmSubmitDialog();
      else gradeAllQuestions();
    });
  }

  document.addEventListener("keydown", (e) => {
    if (viewMode !== "slide" || examSubmitted) return;
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "SELECT" || e.target.tagName === "TEXTAREA")) return;
    if (e.key === "ArrowLeft" && currentSlideIdx > 0) jumpToQuestionIndex(currentSlideIdx - 1);
    if (e.key === "ArrowRight" && currentSlideIdx < workingQuestions.length - 1) jumpToQuestionIndex(currentSlideIdx + 1);
  });

  // Analitik Pasca-Ujian
  function buildPostExamAnalyticsReport() {
    flushActiveQuestionDuration();
    const correctNos = [];
    const wrongNos = [];
    const unansweredNos = [];
    const topicMap = {};
    let totalMs = 0;
    let longest = { no: null, ms: -1 };

    workingQuestions.forEach((q) => {
      const st = evaluateQuestion(q);
      const qNo = q.displayNo;
      const ms = questionDurationsMs[q.kisiNo] || 0;
      totalMs += ms;
      if (ms > longest.ms) longest = { no: qNo, ms };

      if (st === "correct") correctNos.push(qNo);
      else if (st === "unanswered") unansweredNos.push(qNo);
      else wrongNos.push(qNo);

      const tKey = q.topic || "Umum";
      if (!topicMap[tKey]) topicMap[tKey] = { topic: tKey, total: 0, correct: 0, wrongOrSkip: 0, ms: 0 };
      topicMap[tKey].total += 1;
      topicMap[tKey].ms += ms;
      if (st === "correct") topicMap[tKey].correct += 1;
      else topicMap[tKey].wrongOrSkip += 1;
    });

    const topicsSorted = Object.values(topicMap)
      .map((t) => ({
        topic: t.topic,
        total: t.total,
        correct: t.correct,
        accuracy: t.total ? Math.round((t.correct / t.total) * 100) : 0,
        avgMs: t.total ? t.ms / t.total : 0,
        totalMs: t.ms
      }))
      .sort((a, b) => a.accuracy - b.accuracy || b.totalMs - a.totalMs);

    const scorePercent = workingQuestions.length ? Math.round((correctNos.length / workingQuestions.length) * 100) : 0;
    return {
      scorePercent,
      correctNos,
      wrongNos,
      unansweredNos,
      totalMs,
      longest,
      topicsSorted
    };
  }

  function renderHtmlWithScripts(container, rawHtml) {
    container.innerHTML = rawHtml;
    const scripts = Array.from(container.querySelectorAll("script"));
    scripts.forEach((oldSc) => {
      const newSc = document.createElement("script");
      if (oldSc.src) newSc.src = oldSc.src;
      else newSc.textContent = oldSc.textContent;
      oldSc.parentNode.replaceChild(newSc, oldSc);
    });
  }

  function gradeAllQuestions() {
    examSubmitted = true;
    if (timerIntervalId) clearInterval(timerIntervalId);
    flushActiveQuestionDuration();

    const hideScore = isRealExam && config.postSubmitMode === "announcement_only";
    const report = buildPostExamAnalyticsReport();
    window.LAST_EXAM_SQLITE_PAYLOAD = buildSqliteSubmissionPayload();

    if (!hideScore) {
      viewMode = "scroll";
      applyViewModeVisibility();
      slideNavBar.classList.add("qe-hidden");

      workingQuestions.forEach((q, idx) => {
        const card = qListEl.children[idx];
        const st = evaluateQuestion(q);
        renderExplanationIntoCard(q, card, st);
      });

      document.querySelectorAll(".qe-post-submit-g").forEach((el) => el.classList.remove("qe-hidden"));
    } else {
      qListEl.classList.add("qe-hidden");
      slideNavBar.classList.add("qe-hidden");
    }

    summaryHost.innerHTML = "";

    if (!hideScore) {
      const sumCard = document.createElement("section");
      sumCard.className = "qe-summary-card";
      sumCard.dataset.position = "bawah_kotak_rekapitulasi";
      const participant = window.EXAM_PARTICIPANT_PAYLOAD;
      const participantLine = participant
        ? `<p style="margin:6px 0;font-size:14px;">Peserta: <strong>${escapeHtml(participant.nama_peserta)}</strong> (${escapeHtml(participant.hp)})</p>`
        : "";

      let analyticsHtml = "";
      if (config.enableAnalytics) {
        const topicRecs = report.topicsSorted
          .map(
            (t) =>
              `<li><strong>${escapeHtml(t.topic)}</strong>: Ketepatan ${t.accuracy}% (${t.correct}/${t.total}) • Durasi ${formatDurationMinSec(t.totalMs)}</li>`
          )
          .join("");
        analyticsHtml = `
          <div class="qe-analytics-grid">
            <div class="qe-analytics-box">
              <strong>Status Per Nomor & Waktu</strong>
              <p style="margin:6px 0 4px;">Total Durasi: <strong>${formatDurationMinSec(report.totalMs)}</strong></p>
              <p style="margin:0 0 4px;">Benar (${report.correctNos.length}): ${report.correctNos.join(", ") || "-"}</p>
              <p style="margin:0 0 4px;">Salah (${report.wrongNos.length}): ${report.wrongNos.join(", ") || "-"}</p>
              <p style="margin:0;">Dilewati/Kosong (${report.unansweredNos.length}): ${report.unansweredNos.join(", ") || "-"}</p>
              ${report.longest.no ? `<p style="margin:6px 0 0;">⏱ Nomor Terlama: <strong>No. ${report.longest.no}</strong> (${formatDurationMinSec(report.longest.ms)})</p>` : ""}
            </div>
            <div class="qe-analytics-box">
              <strong>Kesimpulan Topik Perbaikan</strong>
              <ul style="margin:6px 0 0;padding-left:18px;">${topicRecs}</ul>
            </div>
          </div>
        `;
      }

      sumCard.innerHTML = `
        <h2 style="margin:0 0 8px;">Rekapitulasi Hasil ${isRealExam ? "Ujian" : "Latihan"}</h2>
        ${participantLine}
        <div class="score-big" id="statScore" data-exam-score>${report.scorePercent}</div>
        <p style="margin:4px 0 0;">Benar: <strong>${report.correctNos.length}</strong> dari <strong>${workingQuestions.length}</strong> soal</p>
        ${analyticsHtml}
      `;
      sumCard.addEventListener("click", () => {
        if (!isRealExam && afclick !== 1) triggerShopeeAffiliateOnce("kotak_rekapitulasi");
      });
      summaryHost.appendChild(sumCard);
    }

    if (isRealExam && (config.postSubmitMode === "announcement_only" || config.postSubmitMode === "score_and_announcement") && config.announcementHtml) {
      const annCard = document.createElement("section");
      annCard.className = "qe-announcement-card";
      renderHtmlWithScripts(annCard, config.announcementHtml);
      summaryHost.appendChild(annCard);
    }

    applyExamButtonLocks();
    updateProgressAndMap();
    summaryHost.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function resetAllAnswers() {
    if (isRealExam) return;
    if (remainingSeconds === INITIAL_DURATION_SECONDS && afclick !== 1) {
      triggerShopeeAffiliateOnce("reset_timer_utuh");
    }
    examSubmitted = false;
    Object.keys(userAnswers).forEach((k) => delete userAnswers[k]);
    Object.keys(checkedQuestions).forEach((k) => delete checkedQuestions[k]);
    Object.keys(raguState).forEach((k) => delete raguState[k]);
    Object.keys(questionDurationsMs).forEach((k) => delete questionDurationsMs[k]);
    summaryHost.innerHTML = "";
    remainingSeconds = INITIAL_DURATION_SECONDS;
    timerStarted = false;
    timerPaused = false;
    if (timerIntervalId) clearInterval(timerIntervalId);
    if (floatingClockEl) floatingClockEl.textContent = formatTimerClock(remainingSeconds);
    if (tkaTimeCapsuleEl) tkaTimeCapsuleEl.textContent = formatTimerClock(remainingSeconds);
    renderQuestions();
  }

  if (resetAllBtnEl) resetAllBtnEl.addEventListener("click", resetAllAnswers);

  // Modal Zoom Gambar Interaktif (#imgZoomModal)
  function initImageZoomModal() {
    if (!config.enableZoomModal) return;
    const modal = document.createElement("div");
    modal.id = "imgZoomModal";
    modal.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;width:100%;max-width:960px;margin-bottom:8px;color:#fff;font-family:sans-serif;font-size:13px;gap:8px;flex-wrap:wrap;">
        <span id="zoomLevelBadge" style="background:rgba(255,255,255,.14);padding:5px 10px;border-radius:999px;">Zoom: 100%</span>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" id="zoomOutBtn" style="border:none;background:#1e293b;color:#fff;padding:7px 12px;border-radius:8px;cursor:pointer;font-weight:700;">－</button>
          <button type="button" id="zoomResetBtn" style="border:none;background:#1e293b;color:#fff;padding:7px 12px;border-radius:8px;cursor:pointer;font-weight:700;">100%</button>
          <button type="button" id="zoomInBtn" style="border:none;background:#1e293b;color:#fff;padding:7px 12px;border-radius:8px;cursor:pointer;font-weight:700;">＋</button>
          <button type="button" id="closeZoomBtn" style="border:none;background:#dc2626;color:#fff;padding:7px 14px;border-radius:8px;cursor:pointer;font-weight:700;">✕ Tutup</button>
        </div>
      </div>
      <div id="zoomViewport" style="position:relative;width:100%;max-width:960px;height:78vh;overflow:hidden;border-radius:14px;background:rgba(255,255,255,.04);display:flex;align-items:center;justify-content:center;touch-action:none;">
        <img id="zoomedImg" src="" alt="Zoom gambar soal" style="max-width:95%;max-height:75vh;object-fit:contain;transform-origin:center center;transition:transform .08s ease-out;user-select:none;border-radius:8px;background:#fff;">
      </div>
      <div style="margin-top:8px;color:#cbd5e1;font-size:12px;font-family:sans-serif;text-align:center;">Cubit 2 jari untuk zoom • Geser 1 jari untuk menggeser • Ketuk luar gambar untuk menutup</div>
    `;
    document.body.appendChild(modal);

    const viewport = document.getElementById("zoomViewport");
    const zoomedImg = document.getElementById("zoomedImg");
    const badge = document.getElementById("zoomLevelBadge");
    let scale = 1, tx = 0, ty = 0, startDist = 0, startScale = 1, dragging = false, startX = 0, startY = 0, lastTap = 0;

    function applyTransform() {
      zoomedImg.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
      badge.textContent = `Zoom: ${Math.round(scale * 100)}%`;
    }
    function resetZoom() {
      scale = 1; tx = 0; ty = 0; applyTransform();
    }
    function openZoom(src, alt) {
      zoomedImg.src = src;
      zoomedImg.alt = alt || "Gambar soal";
      resetZoom();
      modal.style.display = "flex";
      document.body.style.overflow = "hidden";
    }
    function closeZoom() {
      modal.style.display = "none";
      document.body.style.overflow = "";
    }
    function isZoomableImg(img) {
      if (!img || img.tagName !== "IMG") return false;
      if (img.closest && img.closest("#imgZoomModal")) return false;
      if (img.dataset && img.dataset.zoomable === "true") return true;
      return img.offsetWidth >= 60 || img.naturalWidth >= 60;
    }
    function decorateQuestionImages() {
      document.querySelectorAll("img").forEach((img) => {
        if (!isZoomableImg(img)) return;
        if (!img.complete) img.addEventListener("load", decorateQuestionImages, { once: true });
        img.style.cursor = "zoom-in";
        img.setAttribute("data-zoomable", "true");
        if (!img.nextElementSibling || !img.nextElementSibling.classList.contains("img-zoom-hint")) {
          const hint = document.createElement("div");
          hint.className = "img-zoom-hint";
          hint.textContent = "🔍 Ketuk gambarnya : perbesar";
          hint.addEventListener("click", (ev) => {
            ev.stopPropagation();
            openZoom(img.src, img.alt);
          });
          img.parentNode.insertBefore(hint, img.nextSibling);
        }
      });
    }

    document.addEventListener("click", (e) => {
      const img = e.target.closest ? e.target.closest("img") : null;
      if (isZoomableImg(img)) {
        e.preventDefault();
        e.stopPropagation();
        openZoom(img.src, img.alt);
      }
    });
    document.getElementById("zoomInBtn").onclick = () => { scale = Math.min(4, +(scale + 0.5).toFixed(2)); applyTransform(); };
    document.getElementById("zoomOutBtn").onclick = () => { scale = Math.max(1, +(scale - 0.5).toFixed(2)); if (scale === 1) { tx = 0; ty = 0; } applyTransform(); };
    document.getElementById("zoomResetBtn").onclick = resetZoom;
    document.getElementById("closeZoomBtn").onclick = closeZoom;
    modal.addEventListener("click", (e) => { if (e.target === modal || e.target === viewport) closeZoom(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && modal.style.display === "flex") closeZoom(); });
    viewport.addEventListener("wheel", (e) => {
      e.preventDefault();
      scale = Math.min(4, Math.max(1, +(scale + (e.deltaY < 0 ? 0.25 : -0.25)).toFixed(2)));
      if (scale === 1) { tx = 0; ty = 0; }
      applyTransform();
    }, { passive: false });
    viewport.addEventListener("touchstart", (e) => {
      if (e.touches.length === 2) {
        startDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        startScale = scale;
      } else if (e.touches.length === 1) {
        const now = Date.now();
        if (now - lastTap < 280) {
          if (scale > 1) resetZoom();
          else { scale = 2.2; applyTransform(); }
        }
        lastTap = now;
        if (scale > 1) { dragging = true; startX = e.touches[0].clientX - tx; startY = e.touches[0].clientY - ty; }
      }
    }, { passive: true });
    viewport.addEventListener("touchmove", (e) => {
      if (e.touches.length === 2 && startDist > 0) {
        e.preventDefault();
        const dist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        scale = Math.min(4, Math.max(1, +(startScale * (dist / startDist)).toFixed(2)));
        if (scale === 1) { tx = 0; ty = 0; }
        applyTransform();
      } else if (e.touches.length === 1 && dragging && scale > 1) {
        e.preventDefault();
        tx = e.touches[0].clientX - startX;
        ty = e.touches[0].clientY - startY;
        applyTransform();
      }
    }, { passive: false });
    viewport.addEventListener("touchend", () => { dragging = false; startDist = 0; });

    decorateQuestionImages();
    if (window.MutationObserver && document.body) {
      new MutationObserver(decorateQuestionImages).observe(document.body, { childList: true, subtree: true });
    }
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // Ekspor fungsi inti ke global agar kompatibel dengan kontrak prompt & debugging
  window.renderQuestions = renderQuestions;
  window.checkSingleQuestion = checkSingleQuestion;
  window.gradeAllQuestions = gradeAllQuestions;
  window.resetAllAnswers = resetAllAnswers;
  window.updateProgressAndMap = updateProgressAndMap;

  renderQuestions();
  initImageZoomModal();
})();
