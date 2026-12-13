# ООУ „Петар Здравковски – Пенко“ — Бутел, Скопје

Web portal tailored for **ООУ „Петар Здравковски – Пенко“** (SH.F.K “Petar Zdravkovski – Penko” / İ.Ö.O “Petar Zdravkovski – Penko”) in Butel Municipality, Skopje.

## Configured School Details
- **Languages (Prioritized Order):** Macedonian (`МК`, default), Albanian (`SQ`), Turkish (`TR`), and English (`EN`).
- **Address:** ul. Vtora Makedonska Brigada br. 84, Butel, 1000 Skopje
- **Phone:** `+389 2 261 6859`
- **Emails:** `ou-petarzdravkovskipenko-butel@schools.mk`, `petarzdravkovski@yahoo.com`
- **Principal:** Мевлиде Елези Круези (Mevlide Elezi Kruezi)
- **Patron Day:** November 4 (honoring Petar Zdravkovski – Penko, born 4 Nov 1912)
- **Stats:** Founded 1968 (verified 1994), 1,726 students, 104 teachers
- **Shifts (40-min periods, no small breaks, one 20-min main break):**
  - Morning: `07:30 – 12:30` (7 periods, main break `09:30 – 09:50` after 3rd period)
  - Mid-day: `13:00 – 17:20` (6 periods, main break `14:20 – 14:40` after 2nd period)
- **Daytime Care:** Offered for Grades 1–5 when both parents are employed.
- **Catchment Streets:** Official 10-street list for Butel / Skopje-North included in Enrollment & Documents.
- **Official Facebook Link:** Integrated in header, notices, and contact sections.
- **Announcement System (`notices.json` + On-Site Staff Manager):**
  - Visitors load live notices from `notices.json` (with `data.js` fallback).
  - Staff click **+ Управување (Кадар) / + Manage (Staff)** inside the Announcements section to post or delete announcements in **Notices**, **Enrollment**, or **Events**, with primary language required and optional translations.
  - Supports **Local Preview Mode** immediately, or **Live GitHub Sync** with a repo-scoped GitHub Fine-Grained Token.
- **Photos & Official Logo (`images/`):**
  - `images/logo.jpg` — Official school rainbow/book logo & favicon
  - `images/campus-exterior.jpg` — Exterior & courtyard
  - `images/school-entrance.jpg` — Main entrance
  - `images/school-hall.jpg` — Interior atrium & student activities

## Remaining Items (Optional / When Available)
- Support staff / teacher directory details & PDF documents
