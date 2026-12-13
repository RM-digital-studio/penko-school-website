(function () {
  const data = window.SCHOOL_DATA;
  const supportedLangs = ["mk", "sq", "tr", "en"];
  const langLabels = { mk: "МК", sq: "SQ", tr: "TR", en: "EN" };
  const langNames = {
    mk: "Македонски (МК)",
    sq: "Shqip (SQ)",
    tr: "Türkçe (TR)",
    en: "English (EN)"
  };
  const categoryBadges = {
    notices: {
      badgeColor: "badge--green",
      mk: "Соопштение",
      sq: "Njoftim",
      tr: "Duyuru",
      en: "Notice"
    },
    enrollment: {
      badgeColor: "badge--navy",
      mk: "Уписи",
      sq: "Regjistrimi",
      tr: "Kayıt",
      en: "Enrollment"
    },
    events: {
      badgeColor: "badge--warm",
      mk: "Настан",
      sq: "Ngjarje",
      tr: "Etkinlik",
      en: "Event"
    }
  };

  const savedLang = localStorage.getItem("penkoSchoolLang");
  let currentLang = supportedLangs.includes(savedLang) ? savedLang : "mk";
  let currentNoticeFilter = "all";
  let noticesVisibleCount = 3;
  let currentStaffFilter = "all";
  const checkedItems = new Set(JSON.parse(localStorage.getItem("penkoChecklist") || "[]"));

  let noticesState = JSON.parse(JSON.stringify(data.notices));
  const localDraftNotices = localStorage.getItem("penkoLocalNotices");
  if (localDraftNotices) {
    try {
      const parsed = JSON.parse(localDraftNotices);
      if (Array.isArray(parsed)) noticesState = parsed;
    } catch (_) {
      // ignore invalid local draft cache
    }
  }

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function t(key) {
    return data.i18n[currentLang]?.[key] || data.i18n.mk[key] || key;
  }

  function pick(obj, baseKey) {
    const suffix = currentLang.charAt(0).toUpperCase() + currentLang.slice(1);
    return obj[`${baseKey}${suffix}`] ?? obj[`${baseKey}Mk`] ?? "";
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getNoticeLocalized(item, lang) {
    const primary = item.primaryLang && item[item.primaryLang]?.title ? item.primaryLang : null;
    const direct = item[lang];
    if (direct && direct.title && direct.summary) {
      return { ...direct, usedLang: lang, isFallback: false };
    }
    const fallbackLang = primary || supportedLangs.find((l) => item[l]?.title && item[l]?.summary) || "mk";
    const fallback = item[fallbackLang] || {};
    const catMeta = categoryBadges[item.category] || categoryBadges.notices;
    return {
      catLabel: catMeta[lang] || fallback.catLabel || catMeta.mk,
      title: fallback.title || "",
      summary: fallback.summary || "",
      full: fallback.full || fallback.summary || "",
      usedLang: fallbackLang,
      isFallback: fallbackLang !== lang
    };
  }

  function getGhToken() {
    return sessionStorage.getItem("penkoGhToken") || localStorage.getItem("penkoGhToken") || "";
  }

  function updateSyncBadge() {
    const badge = $("#staffSyncBadge");
    if (!badge) return;
    const hasToken = Boolean(getGhToken());
    badge.textContent = hasToken ? t("syncModeLive") : t("syncModePreview");
    badge.className = `badge ${hasToken ? "badge--green" : "badge--warm"}`;
    const detailsBox = $("#syncDetailsBox");
    if (detailsBox) detailsBox.open = !hasToken;
  }

  async function loadLiveNotices() {
    // Only fetch notices.json over http/https; file:// falls back to data.js
    if (window.location.protocol === "file:") return;
    // If user has unsynced local preview notices without a GitHub token, keep showing them
    if (localStorage.getItem("penkoLocalNotices") && !getGhToken()) return;
    try {
      const res = await fetch(`notices.json?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      if (Array.isArray(json)) {
        noticesState = json;
        renderNotices();
        renderManageNoticesList();
      }
    } catch (_) {
      // Keep bundled notices fallback cleanly
    }
  }

  function encodeUtf8Base64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin);
  }

  async function syncNoticesToGitHub(updatedList, commitMessage) {
    const token = getGhToken();
    const cfg = data.githubConfig;
    const url = `https://api.github.com/repos/${cfg.owner}/${cfg.repo}/contents/${cfg.path}`;
    const headers = {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    };

    let sha;
    const getRes = await fetch(`${url}?ref=${cfg.branch}`, { headers });
    if (getRes.ok) {
      const existing = await getRes.json();
      sha = existing.sha;
    } else if (getRes.status !== 404) {
      const errData = await getRes.json().catch(() => ({}));
      throw new Error(errData.message || `HTTP ${getRes.status}`);
    }

    const body = {
      message: commitMessage,
      content: encodeUtf8Base64(JSON.stringify(updatedList, null, 2) + "\n"),
      branch: cfg.branch
    };
    if (sha) body.sha = sha;

    const putRes = await fetch(url, {
      method: "PUT",
      headers,
      body: JSON.stringify(body)
    });
    if (!putRes.ok) {
      const errData = await putRes.json().catch(() => ({}));
      throw new Error(errData.message || `HTTP ${putRes.status}`);
    }
  }

  function applyTranslations() {
    document.documentElement.lang = currentLang;
    $$("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      el.textContent = t(key);
    });
    $$("[data-placeholder-i18n]").forEach((el) => {
      const key = el.getAttribute("data-placeholder-i18n");
      el.setAttribute("placeholder", t(key));
    });
    $$(".lang-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.lang === currentLang);
    });
    const titles = {
      mk: "ООУ „Петар Здравковски – Пенко“ — Бутел, Скопје",
      sq: "SH.F.K „Petar Zdravkovski – Penko“ — Butel, Shkup",
      tr: "İ.Ö.O “Petar Zdravkovski – Penko” — Butel, Üsküp",
      en: 'OOU "Petar Zdravkovski – Penko" — Butel, Skopje'
    };
    document.title = titles[currentLang] || titles.mk;
    updateSyncBadge();
  }

  function buildNoticeCardHtml(item) {
    const loc = getNoticeLocalized(item, currentLang);
    const fallbackTag = loc.isFallback
      ? `<span class="fallback-lang-pill">${langLabels[loc.usedLang] || "MK"}</span>`
      : "";
    return `
      <article class="card">
        <div>
          <div class="card-top">
            <span class="badge ${item.badgeColor || "badge--navy"}">${escapeHtml(loc.catLabel)}</span>
            <span class="card-date">${fallbackTag} ${escapeHtml(item.date)}</span>
          </div>
          <h3>${escapeHtml(loc.title)}</h3>
          <p>${escapeHtml(loc.summary)}</p>
        </div>
        <button type="button" class="card-action" data-notice-id="${item.id}">${t("readMore")}</button>
      </article>
    `;
  }

  function bindNoticeCardClicks(container) {
    container.querySelectorAll("[data-notice-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const notice = noticesState.find((n) => String(n.id) === String(btn.dataset.noticeId));
        if (!notice) return;
        const loc = getNoticeLocalized(notice, currentLang);
        openModal(loc.catLabel, loc.title, notice.date, `<p>${escapeHtml(loc.full)}</p>`);
      });
    });
  }

  function renderNotices() {
    const firstRow = $("#noticesFirstRow");
    const restWrap = $("#noticesRestWrap");
    const moreGrid = $("#noticesMoreGrid");
    const moreBar = $("#noticesMoreBar");
    const moreBtn = $("#showMoreNoticesBtn");

    const filtered = currentNoticeFilter === "all"
      ? noticesState
      : noticesState.filter((n) => n.category === currentNoticeFilter);

    if (!filtered.length) {
      firstRow.innerHTML = `<div class="panel"><p style="margin:0;color:var(--muted);">${escapeHtml(t("emptyNotices"))}</p></div>`;
      restWrap.hidden = true;
      moreBar.hidden = true;
      return;
    }

    const visibleItems = filtered.slice(0, noticesVisibleCount);
    const firstItems = visibleItems.slice(0, 3);
    const restItems = visibleItems.slice(3);

    firstRow.innerHTML = firstItems.map(buildNoticeCardHtml).join("");
    bindNoticeCardClicks(firstRow);

    if (restItems.length > 0) {
      moreGrid.innerHTML = restItems.map(buildNoticeCardHtml).join("");
      bindNoticeCardClicks(moreGrid);
      restWrap.hidden = false;
    } else {
      moreGrid.innerHTML = "";
      restWrap.hidden = true;
    }

    const remaining = filtered.length - visibleItems.length;
    if (remaining > 0) {
      const nextBatch = noticesVisibleCount === 3 ? Math.min(10, filtered.length) - 3 : Math.min(10, remaining);
      moreBtn.textContent = `${t("btnShowMore")} (+${nextBatch})`;
      moreBar.hidden = false;
    } else {
      moreBar.hidden = true;
    }
  }

  function renderOptionalTranslationInputs() {
    const container = $("#optionalTranslationsGrid");
    if (!container) return;
    const primary = $("#noticePrimaryLang").value;
    const others = supportedLangs.filter((l) => l !== primary);

    container.innerHTML = others.map((lang) => `
      <div class="translation-group" data-trans-lang="${lang}">
        <strong>${langNames[lang]}</strong>
        <input type="text" data-trans-field="title" placeholder="${escapeHtml(t("phNoticeTitle"))}" />
        <textarea rows="2" data-trans-field="summary" placeholder="${escapeHtml(t("phNoticeSummary"))}"></textarea>
        <textarea rows="2" data-trans-field="full" placeholder="${escapeHtml(t("phNoticeFull"))}"></textarea>
      </div>
    `).join("");
  }

  function renderManageNoticesList() {
    const list = $("#manageNoticesList");
    if (!list) return;
    list.innerHTML = noticesState.map((item) => {
      const loc = getNoticeLocalized(item, currentLang);
      return `
        <div class="manage-item">
          <div class="manage-item-info">
            <strong>${escapeHtml(loc.title)}</strong>
            <span>${escapeHtml(loc.catLabel)} • ${escapeHtml(item.date)}</span>
          </div>
          <button type="button" class="btn btn--danger btn--sm" data-delete-notice="${item.id}">${t("btnDeleteNotice")}</button>
        </div>
      `;
    }).join("");

    list.querySelectorAll("[data-delete-notice]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.deleteNotice;
        const nextList = noticesState.filter((n) => String(n.id) !== String(id));
        await persistNoticesUpdate(nextList, "Remove announcement via website", true);
      });
    });
  }

  async function persistNoticesUpdate(nextList, commitMsg, isDelete = false) {
    const feedback = $("#staffNoticeFeedback");
    noticesState = nextList;
    renderNotices();
    renderManageNoticesList();

    if (getGhToken()) {
      try {
        await syncNoticesToGitHub(nextList, commitMsg);
        localStorage.removeItem("penkoLocalNotices");
        feedback.className = "form-feedback ok";
        feedback.textContent = t(isDelete ? "noticeDeletedLive" : "noticeSavedLive");
        return;
      } catch (err) {
        localStorage.setItem("penkoLocalNotices", JSON.stringify(nextList));
        feedback.className = "form-feedback err";
        feedback.textContent = t("noticeSyncErr").replace("{msg}", err.message);
        return;
      }
    }

    localStorage.setItem("penkoLocalNotices", JSON.stringify(nextList));
    feedback.className = "form-feedback ok";
    feedback.textContent = t(isDelete ? "noticeDeletedPreview" : "noticeSavedPreview");
  }

  function renderCatchmentStreets() {
    $("#catchmentStreetsList").innerHTML = data.catchmentStreets
      .map((street) => `<li>${street[currentLang] || street.mk}</li>`)
      .join("");
  }

  function renderChecklist() {
    const container = $("#checklistItems");
    container.innerHTML = data.checklist.map((item) => {
      const isChecked = checkedItems.has(item.id);
      return `
        <label class="check-item ${isChecked ? "done" : ""}">
          <input type="checkbox" data-check-id="${item.id}" ${isChecked ? "checked" : ""} />
          <span>${item[currentLang] || item.mk}</span>
        </label>
      `;
    }).join("");

    $("#checklistProgress").textContent = `${checkedItems.size} / ${data.checklist.length}`;

    container.querySelectorAll("input[type='checkbox']").forEach((box) => {
      box.addEventListener("change", () => {
        const id = box.dataset.checkId;
        if (box.checked) checkedItems.add(id);
        else checkedItems.delete(id);
        localStorage.setItem("penkoChecklist", JSON.stringify([...checkedItems]));
        renderChecklist();
      });
    });
  }

  function renderBellSchedules() {
    const renderRows = (rows) => rows.map((r) => `
      <tr>
        <td><strong>${r.period}</strong></td>
        <td>${r.time}</td>
        <td>${r[currentLang] || r.mk}</td>
      </tr>
    `).join("");

    $("#morningScheduleBody").innerHTML = renderRows(data.bellSchedules.morning);
    $("#afternoonScheduleBody").innerHTML = renderRows(data.bellSchedules.afternoon);
  }

  function renderDaycare() {
    const bullets = data.daycareBullets[currentLang] || data.daycareBullets.mk;
    $("#daycarePoints").innerHTML = bullets.map((item) => `<li>${item}</li>`).join("");

    $("#daycareCriteria").innerHTML = data.daycareCriteria.map((row) => `
      <div class="menu-row">
        <strong>${pick(row, "label")}</strong>
        <span>${pick(row, "val")}</span>
      </div>
    `).join("");
  }

  function renderProjects() {
    $("#projectsGrid").innerHTML = data.projects.map((p) => `
      <article class="card">
        <div>
          <div class="card-top">
            <span class="project-icon" aria-hidden="true">${p.icon}</span>
            <span class="badge badge--green">${pick(p, "tag")}</span>
          </div>
          <h3>${pick(p, "title")}</h3>
          <p>${pick(p, "desc")}</p>
        </div>
      </article>
    `).join("");
  }

  function renderGallery() {
    const grid = $("#galleryGrid");
    if (!grid || !data.gallery) return;
    grid.innerHTML = data.gallery.map((photo, index) => `
      <button type="button" class="gallery-card" data-photo-index="${index}">
        <img src="${photo.src}" alt="${pick(photo, "title")}" loading="lazy" />
        <span>${pick(photo, "title")}</span>
      </button>
    `).join("");

    grid.querySelectorAll("[data-photo-index]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const photo = data.gallery[Number(btn.dataset.photoIndex)];
        if (!photo) return;
        const title = pick(photo, "title");
        const desc = pick(photo, "desc");
        openModal(
          t("galleryBadge"),
          title,
          "ООУ „Петар Здравковски – Пенко“",
          `<img src="${photo.src}" alt="${title}" class="modal-image" /><p>${desc}</p>`
        );
      });
    });
  }

  function renderSchoolIdAndStaff() {
    $("#schoolIdList").innerHTML = data.schoolId.map((row) => `
      <div class="id-row">
        <dt>${pick(row, "label")}</dt>
        <dd>${pick(row, "val")}</dd>
      </div>
    `).join("");

    const filteredStaff = currentStaffFilter === "all"
      ? data.staff
      : data.staff.filter((s) => s.dept === currentStaffFilter);

    $("#staffGrid").innerHTML = filteredStaff.map((s) => `
      <div class="staff-card">
        <div class="avatar" aria-hidden="true">${s.initials}</div>
        <div>
          <h4>${s.name}</h4>
          <span>${pick(s, "role")}</span>
        </div>
      </div>
    `).join("");
  }

  function renderDocuments() {
    const grid = $("#docsGrid");
    grid.innerHTML = data.documents.map((doc) => `
      <article class="doc-card">
        <div>
          <span class="badge badge--navy">${pick(doc, "tag")}</span>
          <h3 style="margin-top:0.6rem;">${pick(doc, "title")}</h3>
          <p>${pick(doc, "desc")}</p>
        </div>
        <button type="button" class="card-action" data-doc-id="${doc.id}">${t("viewSummary")}</button>
      </article>
    `).join("");

    grid.querySelectorAll("[data-doc-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const doc = data.documents.find((d) => d.id === btn.dataset.docId);
        if (!doc) return;
        openModal(pick(doc, "tag"), pick(doc, "title"), "PDF / Archive", `<p>${pick(doc, "detail")}</p>`);
      });
    });
  }

  function renderAll() {
    applyTranslations();
    renderNotices();
    renderManageNoticesList();
    renderOptionalTranslationInputs();
    renderCatchmentStreets();
    renderChecklist();
    renderBellSchedules();
    renderDaycare();
    renderProjects();
    renderGallery();
    renderSchoolIdAndStaff();
    renderDocuments();
  }

  function openModal(badge, title, meta, bodyHtml) {
    $("#modalBadge").textContent = badge;
    $("#modalTitle").textContent = title;
    $("#modalMeta").textContent = meta;
    $("#modalBody").innerHTML = bodyHtml;
    $("#detailModal").hidden = false;
    $("#modalClose").focus();
  }

  function closeModal() {
    $("#detailModal").hidden = true;
  }

  function openStaffManager() {
    $("#noticePrimaryLang").value = currentLang;
    if (!$("#noticeDateInput").value) {
      $("#noticeDateInput").value = new Date().toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric"
      });
    }
    $("#ghTokenInput").value = getGhToken();
    $("#staffNoticeFeedback").textContent = "";
    renderOptionalTranslationInputs();
    renderManageNoticesList();
    updateSyncBadge();
    $("#staffNoticeModal").hidden = false;
    $("#noticePrimaryTitle").focus();
  }

  function closeStaffManager() {
    $("#staffNoticeModal").hidden = true;
  }

  $$(".lang-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentLang = btn.dataset.lang;
      localStorage.setItem("penkoSchoolLang", currentLang);
      renderAll();
    });
  });

  $("#noticeFilters").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-category]");
    if (!btn) return;
    currentNoticeFilter = btn.dataset.category;
    noticesVisibleCount = 3;
    $$("#noticeFilters .pill").forEach((p) => p.classList.toggle("active", p === btn));
    renderNotices();
  });

  $("#showMoreNoticesBtn").addEventListener("click", () => {
    noticesVisibleCount = noticesVisibleCount === 3 ? 10 : noticesVisibleCount + 10;
    renderNotices();
  });

  $("#showLessNoticesBtn").addEventListener("click", () => {
    noticesVisibleCount = 3;
    renderNotices();
    $("#announcements").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  $("#openStaffManagerBtn").addEventListener("click", openStaffManager);
  $("#staffModalClose").addEventListener("click", closeStaffManager);
  $("#staffNoticeModal").addEventListener("click", (e) => {
    if (e.target === $("#staffNoticeModal")) closeStaffManager();
  });

  $("#noticePrimaryLang").addEventListener("change", renderOptionalTranslationInputs);

  $("#saveGhTokenBtn").addEventListener("click", async () => {
    const token = $("#ghTokenInput").value.trim();
    const remember = $("#rememberGhToken").checked;
    const feedback = $("#staffNoticeFeedback");
    if (!token) return;

    feedback.className = "form-feedback";
    feedback.textContent = t("verifyingKeyMsg");

    try {
      const cfg = data.githubConfig;
      const res = await fetch(`https://api.github.com/repos/${cfg.owner}/${cfg.repo}`, {
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${token}`
        }
      });
      const repoInfo = await res.json().catch(() => ({}));
      if (!res.ok || !repoInfo.permissions?.push) {
        feedback.className = "form-feedback err";
        feedback.textContent = t("invalidKeyMsg");
        return;
      }

      sessionStorage.removeItem("penkoGhToken");
      localStorage.removeItem("penkoGhToken");
      if (remember) localStorage.setItem("penkoGhToken", token);
      else sessionStorage.setItem("penkoGhToken", token);

      updateSyncBadge();
      feedback.className = "form-feedback ok";
      feedback.textContent = t("tokenSavedMsg");
    } catch (_) {
      feedback.className = "form-feedback err";
      feedback.textContent = t("invalidKeyMsg");
    }
  });

  $("#clearGhTokenBtn").addEventListener("click", () => {
    sessionStorage.removeItem("penkoGhToken");
    localStorage.removeItem("penkoGhToken");
    $("#ghTokenInput").value = "";
    updateSyncBadge();
    const feedback = $("#staffNoticeFeedback");
    feedback.className = "form-feedback ok";
    feedback.textContent = t("tokenClearedMsg");
  });

  $("#downloadNoticesJsonBtn").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(noticesState, null, 2) + "\n"], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "notices.json";
    a.click();
    URL.revokeObjectURL(url);
  });

  $("#resetDraftNoticesBtn").addEventListener("click", async () => {
    localStorage.removeItem("penkoLocalNotices");
    noticesState = JSON.parse(JSON.stringify(data.notices));
    await loadLiveNotices();
    renderNotices();
    renderManageNoticesList();
    const feedback = $("#staffNoticeFeedback");
    feedback.className = "form-feedback ok";
    feedback.textContent = t("draftsResetMsg");
  });

  $("#staffNoticeForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const category = $("#noticeCatSelect").value;
    const date = $("#noticeDateInput").value.trim();
    const primaryLang = $("#noticePrimaryLang").value;
    const title = $("#noticePrimaryTitle").value.trim();
    const summary = $("#noticePrimarySummary").value.trim();
    const full = $("#noticePrimaryFull").value.trim() || summary;
    const feedback = $("#staffNoticeFeedback");

    if (!date || !title || !summary) {
      feedback.className = "form-feedback err";
      feedback.textContent = t("noticeErrFields");
      return;
    }

    const catMeta = categoryBadges[category] || categoryBadges.notices;
    const newNotice = {
      id: Date.now(),
      category,
      badgeColor: catMeta.badgeColor,
      date,
      primaryLang,
      [primaryLang]: {
        catLabel: catMeta[primaryLang],
        title,
        summary,
        full
      }
    };

    $$("#optionalTranslationsGrid .translation-group").forEach((group) => {
      const lang = group.dataset.transLang;
      const tTitle = group.querySelector('[data-trans-field="title"]').value.trim();
      const tSummary = group.querySelector('[data-trans-field="summary"]').value.trim();
      const tFull = group.querySelector('[data-trans-field="full"]').value.trim();
      if (tTitle && tSummary) {
        newNotice[lang] = {
          catLabel: catMeta[lang],
          title: tTitle,
          summary: tSummary,
          full: tFull || tSummary
        };
      }
    });

    const nextList = [newNotice, ...noticesState];
    await persistNoticesUpdate(nextList, `Add ${category} notice: ${title}`);
    e.target.reset();
    $("#noticePrimaryLang").value = currentLang;
    $("#noticeDateInput").value = new Date().toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric"
    });
    renderOptionalTranslationInputs();
  });

  $("#staffFilters").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-dept]");
    if (!btn) return;
    currentStaffFilter = btn.dataset.dept;
    $$("#staffFilters .pill").forEach((p) => p.classList.toggle("active", p === btn));
    renderSchoolIdAndStaff();
  });

  $("#academicsTabs").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-tab]");
    if (!btn) return;
    const target = btn.dataset.tab;
    $$("#academicsTabs .tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
    $$(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === `tab-${target}`));
  });

  $("#printChecklistBtn").addEventListener("click", () => window.print());

  const SCHOOL_EMAIL = "ou-petarzdravkovskipenko-butel@schools.mk";

  function launchEmailAndShowActions(feedbackEl, statusText, subject, bodyText) {
    const mailtoUrl = `mailto:${SCHOOL_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyText)}`;
    const fullCopy = `To: ${SCHOOL_EMAIL}\nSubject: ${subject}\n\n${bodyText}`;

    feedbackEl.className = "form-feedback ok";
    feedbackEl.innerHTML = `
      <span>${escapeHtml(statusText)}</span>
      <div class="email-fallback-actions">
        <a href="${mailtoUrl}" class="btn btn--secondary btn--sm">${escapeHtml(t("btnOpenEmailApp"))}</a>
        <button type="button" class="btn btn--outline btn--sm" data-copy-email>${escapeHtml(t("btnCopyEmailText"))}</button>
      </div>
    `;

    const copyBtn = feedbackEl.querySelector("[data-copy-email]");
    if (copyBtn) {
      copyBtn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(fullCopy);
          copyBtn.textContent = t("copiedEmailText");
        } catch (_) {
          // Clipboard may be blocked in non-HTTPS contexts
        }
      });
    }

    window.location.href = mailtoUrl;
  }

  $("#enrollmentForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const parent = $("#parentName").value.trim();
    const child = $("#childName").value.trim();
    const langSelect = $("#instructionLang");
    const langText = langSelect.options[langSelect.selectedIndex]?.text || langSelect.value;
    const phone = $("#parentPhone").value.trim();
    const street = $("#streetAddress").value.trim();
    const wantsDaycare = $("#daytimeCareNeed").checked;
    const feedback = $("#enrollmentFeedback");

    if (!parent || !child || !phone || !street) {
      feedback.className = "form-feedback err";
      feedback.textContent = t("preRegErr");
      return;
    }

    const subject = `Упис / Enrollment: ${child}`;
    const bodyText = [
      `Parent / Родител: ${parent}`,
      `Child / Дете: ${child}`,
      `Instruction Language / Наставен јазик: ${langText}`,
      `Phone / Телефон: ${phone}`,
      `Street / Улица: ${street}`,
      `Daytime Care (1–5) / Дневен престој: ${wantsDaycare ? "Yes / Да" : "No / Не"}`
    ].join("\n");

    const msg = t("preRegOk").replace("{child}", child).replace("{street}", street);
    launchEmailAndShowActions(feedback, msg, subject, bodyText);
    e.target.reset();
  });

  $("#contactForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("#contactName").value.trim();
    const email = $("#contactEmail").value.trim();
    const topicSelect = $("#contactTopic");
    const topicText = topicSelect.options[topicSelect.selectedIndex]?.text || topicSelect.value;
    const msg = $("#contactMessage").value.trim();
    const feedback = $("#contactFeedback");

    if (!name || !email.includes("@") || !msg) {
      feedback.className = "form-feedback err";
      feedback.textContent = t("contactErr");
      return;
    }

    const subject = `[Web] ${topicText} — ${name}`;
    const bodyText = [
      `From / Од: ${name} (${email})`,
      `Topic / Тема: ${topicText}`,
      "",
      msg
    ].join("\n");

    launchEmailAndShowActions(feedback, t("contactOk"), subject, bodyText);
    e.target.reset();
  });

  const navToggle = $("#navToggle");
  const mainNav = $("#mainNav");
  navToggle.addEventListener("click", () => {
    const expanded = navToggle.getAttribute("aria-expanded") === "true";
    navToggle.setAttribute("aria-expanded", String(!expanded));
    mainNav.classList.toggle("open");
  });
  mainNav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      mainNav.classList.remove("open");
      navToggle.setAttribute("aria-expanded", "false");
    });
  });

  $$('a[href="#top"]').forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
      if (window.location.hash === "#top") {
        history.replaceState(null, "", window.location.pathname + window.location.search);
      }
    });
  });

  $("#modalClose").addEventListener("click", closeModal);
  $("#modalCloseBtn").addEventListener("click", closeModal);
  $("#detailModal").addEventListener("click", (e) => {
    if (e.target === $("#detailModal")) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!$("#detailModal").hidden) closeModal();
      if (!$("#staffNoticeModal").hidden) closeStaffManager();
    }
  });

  renderAll();
  loadLiveNotices();
  if (window.location.hash === "#staff-admin") {
    openStaffManager();
  }
})();
