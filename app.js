let activeLesson = null;
let currentScene = 0;
let currentAudio = null;
let autoPlayFull = false;
let quizAnswers = [];
let activeFilter = "all";

// Views
const homeView = document.getElementById("homeView");
const lessonView = document.getElementById("lessonView");
const lessonsGrid = document.getElementById("lessonsGrid");
const castPills = document.getElementById("castPills");

// Lesson elements
const sceneTitleLabel = document.getElementById("sceneTitleLabel");
const sceneDots = document.getElementById("sceneDots");
const sceneImage = document.getElementById("sceneImage");
const sceneCaptionChip = document.getElementById("sceneCaptionChip");
const yusufText = document.getElementById("yusufText");
const partnerText = document.getElementById("partnerText");
const partnerAvatar = document.getElementById("partnerAvatar");
const partnerNameLabel = document.getElementById("partnerNameLabel");
const playPartnerBtn = document.getElementById("playPartnerBtn");
const sceneTip = document.getElementById("sceneTip");
const sceneCounter = document.getElementById("sceneCounter");
const bubbleYusuf = document.getElementById("bubbleYusuf");
const bubblePartner = document.getElementById("bubblePartner");
const prevSceneBtn = document.getElementById("prevSceneBtn");
const nextSceneBtn = document.getElementById("nextSceneBtn");
const playSceneBtn = document.getElementById("playSceneBtn");
const playFullStoryBtn = document.getElementById("playFullStoryBtn");

function renderFamilyCast() {
  castPills.innerHTML = FAMILY_CAST.map(
    (c) => `
      <div class="cast-pill">
        <span>${c.emoji}</span>
        <div>
          <strong>${c.name}</strong>
          <small>${c.role}</small>
        </div>
      </div>
    `
  ).join("");
}

const STORAGE_KEY = "tafsir_juz_amma_progress_v1";

function loadProgress() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

function saveLessonProgress(lessonId, stars) {
  const prog = loadProgress();
  const prev = prog[lessonId] || { stars: 0, completed: false };
  prog[lessonId] = {
    stars: Math.max(prev.stars || 0, stars),
    completed: true
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prog));
  } catch {}
  renderProgressDashboard();
  renderLessonsGrid();
}

function renderProgressDashboard() {
  const prog = loadProgress();
  let totalStars = 0;
  let completedCount = 0;
  LESSONS.forEach((l) => {
    if (prog[l.id]) {
      totalStars += prog[l.id].stars || 0;
      if (prog[l.id].completed) completedCount++;
    }
  });
  const totalPossible = LESSONS.length * 4;
  const pct = Math.round((completedCount / LESSONS.length) * 100);
  const starsEl = document.getElementById("totalStarsPill");
  const compEl = document.getElementById("completedLessonsPill");
  const fillEl = document.getElementById("progressFill");
  const subEl = document.getElementById("progressSubtitle");
  if (starsEl) starsEl.textContent = `⭐ ${totalStars} / ${totalPossible} نجمة`;
  if (compEl) compEl.textContent = `✅ ${completedCount} / ${LESSONS.length} دروس`;
  if (fillEl) fillEl.style.width = `${pct}%`;
  if (subEl && completedCount === LESSONS.length) {
    subEl.textContent = `🎉 مبارك يا بطل! لقد أتممت جميع الدروس (${LESSONS.length} درساً) من تفسير جزء عمّ للناشئة!`;
  }
}

function renderLessonsGrid() {
  const prog = loadProgress();
  const list = activeFilter === "all" ? LESSONS : LESSONS.filter((l) => l.section === activeFilter);
  lessonsGrid.innerHTML = list
    .map((l) => {
      const isAvailable = l.status === "complete" || l.status === "ready";
      const statusClass = l.status === "complete" ? "status-complete" : l.status === "ready" ? "status-ready" : "status-upcoming";
      const p = prog[l.id];
      const starsBadge = p && p.completed ? `<span class="card-stars-badge">⭐ ${p.stars} / 4</span>` : "";
      return `
        <article class="lesson-card ${isAvailable ? "clickable" : "locked"}" data-id="${l.id}">
          <div class="lesson-card-img">
            <img src="${l.coverImage}" alt="${l.title}" />
            <span class="lesson-num-badge">الدرس ${l.number}</span>
            ${starsBadge}
            <span class="lesson-status-badge ${statusClass}">${l.statusLabel}</span>
          </div>
          <div class="lesson-card-body">
            <div class="lesson-section-tag">${l.sectionLabel} • ${l.castLabel}</div>
            <h3>${l.title}</h3>
            <p>${l.subtitle}</p>
            <div class="lesson-card-footer">
              ${
                isAvailable
                  ? `<button class="btn btn-emerald open-lesson-btn" data-id="${l.id}" style="width:100%; padding:10px 14px;">ابدأ الدرس ←</button>`
                  : `<span class="coming-soon-label">قريباً ضمن السلسلة الأولى</span>`
              }
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  document.querySelectorAll(".open-lesson-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      openLesson(btn.dataset.id);
    });
  });

  document.querySelectorAll(".lesson-card.clickable").forEach((card) => {
    card.addEventListener("click", () => openLesson(card.dataset.id));
  });
}

function stopAudio() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
  bubbleYusuf.classList.remove("playing");
  bubblePartner.classList.remove("playing");
}

function showHome() {
  stopAudio();
  autoPlayFull = false;
  const vid = document.getElementById("lessonVideo");
  if (vid) vid.pause();
  lessonView.style.display = "none";
  homeView.style.display = "block";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openLesson(lessonId) {
  const lesson = LESSONS.find((l) => l.id === lessonId);
  if (!lesson || !lesson.scenes) return;
  activeLesson = lesson;
  stopAudio();
  autoPlayFull = false;
  playFullStoryBtn.textContent = "▶ استمع للقصة كاملة بالصوت";

  // Populate header
  document.getElementById("lessonTopMeta").textContent = `الدرس ${lesson.number} من 10 • ${lesson.sectionLabel}`;
  document.getElementById("lessonSectionBadge").textContent = `📖 ${lesson.sectionLabel} – الدرس ${lesson.number}`;
  document.getElementById("lessonCastBadge").textContent = `👥 ${lesson.castLabel}`;
  document.getElementById("lessonTitle").textContent = lesson.title;
  document.getElementById("lessonSubtitle").textContent = lesson.subtitle;

  const pdfLink = document.getElementById("downloadPdfLink");
  if (lesson.pdfUrl) {
    pdfLink.href = lesson.pdfUrl;
    pdfLink.style.display = "inline-flex";
  } else {
    pdfLink.style.display = "none";
  }

  // Hero & Partner info (supports both Yusuf and Maryam as lead hero!)
  const hName = lesson.heroName || "يوسف (10 سنوات)";
  const hEmoji = lesson.heroEmoji || "👦";
  document.getElementById("heroAvatar").textContent = hEmoji;
  document.getElementById("heroNameLabel").textContent = hName;
  document.getElementById("playYusufBtn").textContent = `▶ استمع لـ ${hName.split(" ")[0]}`;

  partnerAvatar.textContent = lesson.partnerEmoji;
  partnerNameLabel.textContent = lesson.partnerName;
  playPartnerBtn.textContent = `▶ استمع لـ ${lesson.partnerName.split(" ")[0]}`;

  // Scene dots
  sceneDots.innerHTML = lesson.scenes
    .map((_, idx) => `<button class="scene-dot ${idx === 0 ? "active" : ""}" data-scene="${idx}">${idx + 1}</button>`)
    .join("");
  sceneDots.querySelectorAll(".scene-dot").forEach((dot) => {
    dot.addEventListener("click", () => {
      autoPlayFull = false;
      playFullStoryBtn.textContent = "▶ استمع للقصة كاملة بالصوت";
      renderScene(Number(dot.dataset.scene));
    });
  });

  // Video tab
  const videoContainer = document.getElementById("videoCardContainer");
  if (lesson.videoUrl) {
    videoContainer.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
        <h2 style="margin-bottom:0;">🎬 الحلقة الكرتونية الكاملة (HD • بالترجمة والأصوات المشكّلة)</h2>
        <a href="${lesson.videoUrl.split("?")[0]}" download class="btn btn-gold" style="padding:8px 16px; font-size:0.9rem;">⬇ تحميل الفيلم (MP4)</a>
      </div>
      <p style="color:var(--muted); margin-bottom:16px;">${lesson.videoDesc}</p>
      <div style="border-radius:18px; overflow:hidden; background:#0c1f1b; box-shadow:0 12px 30px rgba(0,0,0,0.2);">
        <video id="lessonVideo" controls preload="metadata" poster="${lesson.coverImage}" style="width:100%; display:block; aspect-ratio:16/9;">
          <source src="${lesson.videoUrl}" type="video/mp4" />
        </video>
      </div>
    `;
  } else {
    videoContainer.innerHTML = `
      <h2>🎬 الفيلم الكرتوني لهذا الدرس (قيد الإعداد)</h2>
      <p style="color:var(--muted); margin-bottom:14px;">${lesson.videoDesc}</p>
      <div class="scene-tip">✨ في هذه الأثناء، يمكنك الاستمتاع بـ <strong>الحوار الصوتي الكامل</strong> في التبويب الأول، وتحميل <strong>كتاب الـ PDF</strong>، وحلّ <strong>تحدّي البطل</strong>!</div>
    `;
  }

  // Summary tab
  document.getElementById("evidenceText").textContent = lesson.evidenceText;
  document.getElementById("evidenceTitle").textContent = lesson.evidenceTitle;
  document.getElementById("matnText").textContent = lesson.matnText;
  document.getElementById("summaryHeading").textContent = lesson.summaryHeading;
  document.getElementById("summaryGrid").innerHTML = lesson.summaryItems
    .map(
      (item) => `
      <div class="fard-item ${item.gold ? "order-type" : ""}">
        <div class="fard-num">${item.num}</div>
        <div>
          <h3>${item.title}</h3>
          <p>${item.desc}</p>
        </div>
      </div>
    `
    )
    .join("");

  document.getElementById("compareGrid").innerHTML = `
    <div class="compare-box fard">
      <h3>${lesson.compareA.title}</h3>
      <ul>${lesson.compareA.items.map((x) => `<li>${x}</li>`).join("")}</ul>
    </div>
    <div class="compare-box sunnah">
      <h3>${lesson.compareB.title}</h3>
      <ul>${lesson.compareB.items.map((x) => `<li>${x}</li>`).join("")}</ul>
    </div>
  `;

  // Render scene 0 & quiz
  renderScene(0);
  renderQuiz();
  switchTab("story");

  homeView.style.display = "none";
  lessonView.style.display = "block";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function playClip(src, bubbleEl, onEnded) {
  stopAudio();
  const audio = new Audio(src);
  currentAudio = audio;
  bubbleEl.classList.add("playing");

  audio.onended = () => {
    bubbleEl.classList.remove("playing");
    currentAudio = null;
    if (onEnded) onEnded();
  };

  audio.onerror = () => {
    bubbleEl.classList.remove("playing");
    currentAudio = null;
  };

  audio.play().catch(() => {
    bubbleEl.classList.remove("playing");
    currentAudio = null;
  });
}

function renderScene(index) {
  stopAudio();
  currentScene = index;
  const s = activeLesson.scenes[index];

  sceneTitleLabel.textContent = s.title;
  sceneImage.src = s.image;
  sceneCaptionChip.textContent = s.caption;
  yusufText.textContent = s.yusufText;
  partnerText.textContent = s.partnerText;
  sceneTip.innerHTML = s.tip;
  sceneCounter.textContent = `${index + 1} / ${activeLesson.scenes.length}`;

  sceneDots.querySelectorAll(".scene-dot").forEach((dot, i) => {
    dot.classList.toggle("active", i === index);
  });

  prevSceneBtn.disabled = index === 0;
  prevSceneBtn.style.opacity = index === 0 ? "0.45" : "1";
  nextSceneBtn.textContent =
    index === activeLesson.scenes.length - 1 ? "انتقل إلى الخلاصة الذهبية ←" : "المشهد التالي ←";
}

function playCurrentSceneSequence(continueToNext = false) {
  const s = activeLesson.scenes[currentScene];
  playClip(s.yusufAudio, bubbleYusuf, () => {
    setTimeout(() => {
      playClip(s.partnerAudio, bubblePartner, () => {
        if (continueToNext && autoPlayFull) {
          if (currentScene < activeLesson.scenes.length - 1) {
            setTimeout(() => {
              renderScene(currentScene + 1);
              playCurrentSceneSequence(true);
            }, 650);
          } else {
            autoPlayFull = false;
            playFullStoryBtn.textContent = "▶ استمع للقصة كاملة بالصوت";
          }
        }
      });
    }, 350);
  });
}

function switchTab(tabName) {
  if (tabName !== "story") {
    autoPlayFull = false;
    stopAudio();
    playFullStoryBtn.textContent = "▶ استمع للقصة كاملة بالصوت";
  }
  const vid = document.getElementById("lessonVideo");
  if (tabName !== "video" && vid) vid.pause();

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tabName);
  });
  document.querySelectorAll(".tab-panel").forEach((panel) => {
    panel.classList.toggle("active", panel.id === `tab-${tabName}`);
  });
}

function renderQuiz() {
  const container = document.getElementById("quizContainer");
  const questions = activeLesson.quiz;
  container.innerHTML = "";
  quizAnswers = new Array(questions.length).fill(null);
  document.getElementById("scorePill").textContent = `النتيجة: 0 / ${questions.length}`;
  document.getElementById("quizResultBanner").classList.remove("show");

  questions.forEach((item, qIdx) => {
    const card = document.createElement("div");
    card.className = "quiz-q-card";

    const title = document.createElement("div");
    title.className = "quiz-q-title";
    title.textContent = item.q;
    card.appendChild(title);

    const optsWrap = document.createElement("div");
    optsWrap.className = "quiz-options";
    const feedback = document.createElement("div");
    feedback.className = "quiz-feedback";

    item.options.forEach((optText, oIdx) => {
      const btn = document.createElement("button");
      btn.className = "quiz-opt";
      btn.textContent = optText;
      btn.addEventListener("click", () => {
        if (quizAnswers[qIdx] !== null) return;
        quizAnswers[qIdx] = oIdx;

        optsWrap.querySelectorAll(".quiz-opt").forEach((b, idx) => {
          b.disabled = true;
          if (idx === item.correct) b.classList.add("correct");
          if (idx === oIdx && oIdx !== item.correct) b.classList.add("wrong");
        });

        const isCorrect = oIdx === item.correct;
        feedback.className = `quiz-feedback show ${isCorrect ? "ok" : "no"}`;
        feedback.textContent = isCorrect
          ? `✅ ${item.explain}`
          : `💡 إجابة قريبة! الصحيح هو: «${item.options[item.correct]}». ${item.explain}`;
        updateQuizScore();
      });
      optsWrap.appendChild(btn);
    });

    card.appendChild(optsWrap);
    card.appendChild(feedback);
    container.appendChild(card);
  });
}

function updateQuizScore() {
  const questions = activeLesson.quiz;
  const score = quizAnswers.reduce((acc, ans, idx) => acc + (ans === questions[idx].correct ? 1 : 0), 0);
  const answered = quizAnswers.filter((a) => a !== null).length;
  document.getElementById("scorePill").textContent = `النتيجة: ${score} / ${questions.length}`;

  if (answered === questions.length) {
    saveLessonProgress(activeLesson.id, score);
    const banner = document.getElementById("quizResultBanner");
    const title = document.getElementById("quizResultTitle");
    const desc = document.getElementById("quizResultDesc");
    if (score === questions.length) {
      title.textContent = `🌟 ممتاز يا بطل! علامة كاملة (${score} / ${questions.length})`;
      desc.textContent = `لقد أتقنتَ درس «${activeLesson.title}» من تفسير جزء عمّ للناشئة!`;
    } else if (score >= 3) {
      title.textContent = `👏 أحسنت جداً! نتيجتك (${score} / ${questions.length})`;
      desc.textContent = "أداء رائع! راجع الموقف الذي أخطأت فيه وستحصل على العلامة الكاملة.";
    } else {
      title.textContent = `💪 محاولة جيدة! نتيجتك (${score} / ${questions.length})`;
      desc.textContent = "راجع الخلاصة الذهبية وجرّب التحدّي مرة أخرى، ستتقنها بسهولة!";
    }
    banner.classList.add("show");
  }
}

// Event bindings
document.getElementById("openLesson1Btn").addEventListener("click", () => openLesson("lesson-1"));
const openL2 = document.getElementById("openLesson2Btn");
if (openL2) openL2.addEventListener("click", () => openLesson("lesson-2"));
document.getElementById("backHomeBtn").addEventListener("click", showHome);

document.querySelectorAll(".filter-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    activeFilter = btn.dataset.filter;
    document.querySelectorAll(".filter-btn").forEach((b) => b.classList.toggle("active", b === btn));
    renderLessonsGrid();
  });
});

document.getElementById("playYusufBtn").addEventListener("click", () => {
  autoPlayFull = false;
  playFullStoryBtn.textContent = "▶ استمع للقصة كاملة بالصوت";
  playClip(activeLesson.scenes[currentScene].yusufAudio, bubbleYusuf);
});

playPartnerBtn.addEventListener("click", () => {
  autoPlayFull = false;
  playFullStoryBtn.textContent = "▶ استمع للقصة كاملة بالصوت";
  playClip(activeLesson.scenes[currentScene].partnerAudio, bubblePartner);
});

playSceneBtn.addEventListener("click", () => {
  autoPlayFull = false;
  playFullStoryBtn.textContent = "▶ استمع للقصة كاملة بالصوت";
  playCurrentSceneSequence(false);
});

playFullStoryBtn.addEventListener("click", () => {
  if (autoPlayFull) {
    autoPlayFull = false;
    stopAudio();
    playFullStoryBtn.textContent = "▶ استمع للقصة كاملة بالصوت";
    return;
  }
  switchTab("story");
  autoPlayFull = true;
  playFullStoryBtn.textContent = "⏹ إيقاف التشغيل التلقائي";
  renderScene(0);
  playCurrentSceneSequence(true);
});

prevSceneBtn.addEventListener("click", () => {
  if (currentScene > 0) {
    autoPlayFull = false;
    playFullStoryBtn.textContent = "▶ استمع للقصة كاملة بالصوت";
    renderScene(currentScene - 1);
  }
});

nextSceneBtn.addEventListener("click", () => {
  autoPlayFull = false;
  playFullStoryBtn.textContent = "▶ استمع للقصة كاملة بالصوت";
  if (currentScene < activeLesson.scenes.length - 1) {
    renderScene(currentScene + 1);
  } else {
    switchTab("summary");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
});

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});

document.getElementById("openVideoTabBtn").addEventListener("click", () => {
  switchTab("video");
  const vid = document.getElementById("lessonVideo");
  if (vid) {
    vid.scrollIntoView({ behavior: "smooth", block: "center" });
    vid.play().catch(() => {});
  }
});

document.getElementById("resetQuizBtn").addEventListener("click", renderQuiz);

// Next Lesson button inside Quiz Result Banner
const nextLessonBtn = document.getElementById("nextLessonBtn");
if (nextLessonBtn) {
  nextLessonBtn.addEventListener("click", () => {
    const idx = LESSONS.findIndex((l) => l.id === activeLesson.id);
    if (idx >= 0 && idx < LESSONS.length - 1) {
      openLesson(LESSONS[idx + 1].id);
    } else {
      showHome();
      openCertModal();
    }
  });
}

// Golden Certificate Modal
const certModal = document.getElementById("certModal");
const studentNameInput = document.getElementById("studentNameInput");
const certStudentName = document.getElementById("certStudentName");
const certStarsText = document.getElementById("certStarsText");

function openCertModal() {
  const prog = loadProgress();
  let totalStars = 0;
  LESSONS.forEach((l) => {
    if (prog[l.id]) totalStars += prog[l.id].stars || 0;
  });
  certStarsText.textContent = `${totalStars} / ${LESSONS.length * 4} نجمة`;
  const savedName = localStorage.getItem("manhaj_kids_student_name") || "";
  studentNameInput.value = savedName;
  certStudentName.textContent = savedName || "اسم البطل";
  certModal.style.display = "flex";
}

document.getElementById("openCertModalBtn").addEventListener("click", openCertModal);
document.getElementById("closeCertBtn").addEventListener("click", () => {
  certModal.style.display = "none";
});
studentNameInput.addEventListener("input", () => {
  const v = studentNameInput.value.trim();
  certStudentName.textContent = v || "اسم البطل";
  try { localStorage.setItem("manhaj_kids_student_name", v); } catch {}
});
document.getElementById("printCertBtn").addEventListener("click", () => window.print());

// Init Home (or jump directly to a lesson via ?lesson=lesson-4)
renderFamilyCast();
renderProgressDashboard();
renderLessonsGrid();
const urlLesson = new URLSearchParams(window.location.search).get("lesson");
if (urlLesson) {
  openLesson(urlLesson);
}
