(function () {
  const data = window.SCHOOL_DATA;
  const supportedLangs = ["mk", "sq", "tr", "en"];
  const savedLang = localStorage.getItem("penkoSchoolLang");
  let currentLang = supportedLangs.includes(savedLang) ? savedLang : "mk";
  let currentNoticeFilter = "all";
  let currentStaffFilter = "all";
  const checkedItems = new Set(JSON.parse(localStorage.getItem("penkoChecklist") || "[]"));

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function t(key) {
    return data.i18n[currentLang]?.[key] || data.i18n.mk[key] || key;
  }

  function pick(obj, baseKey) {
    const suffix = currentLang.charAt(0).toUpperCase() + currentLang.slice(1);
    return obj[`${baseKey}${suffix}`] ?? obj[`${baseKey}Mk`] ?? "";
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
  }

  function renderNotices() {
    const grid = $("#noticesGrid");
    const filtered = currentNoticeFilter === "all"
      ? data.notices
      : data.notices.filter((n) => n.category === currentNoticeFilter);

    grid.innerHTML = filtered.map((item) => {
      const loc = item[currentLang] || item.mk;
      return `
        <article class="card">
          <div>
            <div class="card-top">
              <span class="badge ${item.badgeColor}">${loc.catLabel}</span>
              <span class="card-date">${item.date}</span>
            </div>
            <h3>${loc.title}</h3>
            <p>${loc.summary}</p>
          </div>
          <button type="button" class="card-action" data-notice-id="${item.id}">${t("readMore")}</button>
        </article>
      `;
    }).join("");

    grid.querySelectorAll("[data-notice-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const notice = data.notices.find((n) => n.id === Number(btn.dataset.noticeId));
        if (!notice) return;
        const loc = notice[currentLang] || notice.mk;
        openModal(loc.catLabel, loc.title, notice.date, `<p>${loc.full}</p>`);
      });
    });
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

  function renderRemedial() {
    const query = ($("#remedialSearch").value || "").trim().toLowerCase();
    const gradeFilter = $("#remedialGradeFilter").value;
    const rows = data.remedialClasses.filter((row) => {
      const matchesGrade = gradeFilter === "all" || row.gradeGroup === gradeFilter;
      const text = `${row.subjectMk} ${row.subjectSq} ${row.subjectTr} ${row.subjectEn} ${row.teacher}`.toLowerCase();
      return matchesGrade && (!query || text.includes(query));
    });

    const tbody = $("#remedialBody");
    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="5">${t("noResults")}</td></tr>`;
      return;
    }

    tbody.innerHTML = rows.map((row) => `
      <tr>
        <td><strong>${pick(row, "subject")}</strong></td>
        <td>${pick(row, "type")}</td>
        <td>${row.gradeLabel}</td>
        <td>${pick(row, "day")}</td>
        <td>${row.teacher}</td>
      </tr>
    `).join("");
  }

  function renderExtendedAndMenu() {
    const bullets = data.extendedBullets[currentLang] || data.extendedBullets.mk;
    $("#extendedPoints").innerHTML = bullets.map((item) => `<li>${item}</li>`).join("");

    $("#weeklyMenu").innerHTML = data.weeklyMenu.map((row) => `
      <div class="menu-row">
        <strong>${pick(row, "day")}</strong>
        <span>${pick(row, "meal")}</span>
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
    renderChecklist();
    renderBellSchedules();
    renderRemedial();
    renderExtendedAndMenu();
    renderProjects();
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
    $$("#noticeFilters .pill").forEach((p) => p.classList.toggle("active", p === btn));
    renderNotices();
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

  $("#remedialSearch").addEventListener("input", renderRemedial);
  $("#remedialGradeFilter").addEventListener("change", renderRemedial);
  $("#printChecklistBtn").addEventListener("click", () => window.print());

  $("#enrollmentForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const parent = $("#parentName").value.trim();
    const child = $("#childName").value.trim();
    const phone = $("#parentPhone").value.trim();
    const street = $("#streetAddress").value.trim();
    const feedback = $("#enrollmentFeedback");

    if (!parent || !child || !phone || !street) {
      feedback.className = "form-feedback err";
      feedback.textContent = t("preRegErr");
      return;
    }

    feedback.className = "form-feedback ok";
    feedback.textContent = t("preRegOk")
      .replace("{child}", child)
      .replace("{street}", street);
    e.target.reset();
  });

  $("#contactForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("#contactName").value.trim();
    const email = $("#contactEmail").value.trim();
    const msg = $("#contactMessage").value.trim();
    const feedback = $("#contactFeedback");

    if (!name || !email.includes("@") || !msg) {
      feedback.className = "form-feedback err";
      feedback.textContent = t("contactErr");
      return;
    }

    feedback.className = "form-feedback ok";
    feedback.textContent = t("contactOk");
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

  $("#modalClose").addEventListener("click", closeModal);
  $("#modalCloseBtn").addEventListener("click", closeModal);
  $("#detailModal").addEventListener("click", (e) => {
    if (e.target === $("#detailModal")) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("#detailModal").hidden) closeModal();
  });

  renderAll();
})();
