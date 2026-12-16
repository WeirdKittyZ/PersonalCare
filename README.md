# 🌸 PersonalCare

**A private, offline period & PMS tracker for iPhone.**
No account, no cloud, no tracking: everything you log stays on your own device.

**Open the app:** https://weirdkittyz.github.io/PersonalCare/

---

## Features

- **Quick logging:** Period Started Today, Period Ended Today, PMS Today and Add Past Period.
- **Calendar:** period, PMS and predicted days at a glance. Tap any day to log it, and swipe to change month.
- **Tags:** log how you feel (cramps, cravings, acne, sleep and more), or make your own tags with any emoji.
- **History:** every cycle with its length and the tags you logged. Tap one to edit or delete it.
- **Smart prediction:** a likely date and range, which adapts when a cycle runs late and learns from your PMS days, plus a 6-month forecast on the calendar ([how it works](#how-the-prediction-works)).
- **Backup & restore:** save a backup file to the Files app (for example iCloud Drive). You get a reminder each time a period ends.
- **Import:** bring in old history from Excel (`.xlsx`), CSV or a backup file.
- **Optional app lock:** a 4-digit passcode.
- **Works offline:** once installed, it opens and works in Airplane Mode.

## Privacy

PersonalCare was built so that your data can't leave your phone:

- **Your data is stored only on your device,** inside the installed app's own storage.
- **The app is blocked from connecting to the internet.** A Content Security Policy (`connect-src 'none'`) stops the page from making any network connection, so it can't send anything anywhere.
- **There are no third-party code, fonts, analytics, ads or trackers.** Every file the app uses is in this repository.
- **This website only hands out the app itself.** It never receives what you log.
- **Updates only take effect when you choose.** While you're online, the phone may check whether a newer version exists. That check sends no personal data, and a new version is only used after you tap **More → Update now**.

> ⚠️ Deleting the app from your Home Screen also deletes its data, so keep a backup in Files.

## Install on iPhone

1. Open **https://weirdkittyz.github.io/PersonalCare/** in **Safari**.
2. Tap **Share** → **Add to Home Screen** → **Add**.
3. Always open the app from its Home Screen icon. The installed app keeps its own data, separate from Safari.

It also works on iPad, and in any modern browser on a computer.

## Moving data in and out

| To… | Do this |
|---|---|
| Back up | **More → Back up now** → *Save to Files* |
| Restore a backup | **More → Restore from backup** → pick the file |
| Import old history | **More → Import period history** → pick an Excel/CSV file or a backup |

**Excel and CSV format:** use one column called **Start** (the date each period started), plus either an **End** column (end dates) or a **Days** column (how many days it lasted). Dates like `2024-01-05`, `2024/01/05` or `05/01/2024` all work.

The backup file is plain JSON, and it's the same format as the companion PersonalCare PC app, so backups move between the two:

```json
{
  "app": "PersonalCare",
  "version": 1,
  "periods": [{ "start": "2026-11-14", "end": "2026-11-18" }],
  "days": { "2026-12-10": { "type": "pms", "tags": ["Cramps"] } },
  "custom_tags": { "good": [], "pms": [], "period": [] }
}
```

## How the prediction works

1. **Normal cycle:** the start of your last period plus your typical cycle length (the median of your last 12 cycles). The likely range comes from how much your last 24 cycles varied.
2. **Later than usual:** once you pass the usual date, the app looks only at your past cycles that lasted at least as long as this one, and predicts from those.
3. **PMS started:** the time from PMS to period is often steadier than the whole cycle. The app learns your own gap between the first PMS day and the period start, and moves the prediction towards it. It blends this with the calendar estimate until 6 cycles with PMS are logged, then it's fully PMS-based. If a PMS day is older than your usual gap, it's ignored.

4. **Looking ahead:** the calendar shows your next 6 predicted periods. **Predicted (PMS)** days (light pink, dashed) are the next period when PMS is part of the prediction. **Predicted (cycle)** days (dashed outline) add your typical cycle each time, and move along when the next period moves. Later periods are drawn fainter, because they are less certain: one long cycle moves all the periods after it.

Tap **Why?** on the Next Period card to see, in plain words, how the current date was worked out.

**Tip:** each cycle, log the **first** day you notice PMS.

> Predictions are estimates based on your own history. They are not medical advice and must not be used for contraception.

## Project files

| File | What it does |
|---|---|
| `index.html` | The app page, including the security policy |
| `app.css` | Styles |
| `app.js` | Screens, logging, backup, app lock, updates |
| `store.js` | Data storage and the prediction model |
| `importers.js` | Excel, CSV and backup import (runs on the device) |
| `sw.js` | Service worker: keeps the app offline and handles manual updates |
| `manifest.webmanifest`, `icons/` | Home Screen name and icons |

The app is plain HTML, CSS and JavaScript, with no frameworks and no build step.

### Releasing an update

1. Change the files and raise `VERSION` in `sw.js`, for example `1.0.0` → `1.0.1`.
2. Upload the changed files to this repository.
3. On the phone, while online: **More → Check for update → Update now**.

---

© 2026 WeirdKittyZ. Built with Anthropic Claude. All rights reserved.
