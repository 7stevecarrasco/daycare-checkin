# Daycare Check-In

A friendly, free check-in app for small daycares and home childcare centers. Parents tap their child's picture, sign with a finger, and you get a clean daily attendance sheet with signatures and hours: ready to print or hand to a licensing inspector.

It was built in one evening by a daycare owner talking to Claude, with no coding. This repo has the app and **every prompt used to build it**, so you can make your own.

![Class tiles](screenshots/class-today.png)

## What it does

| | |
|---|---|
| **Whole class at a glance** | Every child as a big tile with their photo and name. Green border = here, with a running clock. |
| **Finger signature at drop-off and pick-up** | Tap the child → Check in or Check out → sign → done. |
| **Smart buttons** | From 1 AM to 7 PM only the button that makes sense shows (Check in before arrival, Check out after). From 7 PM to 1 AM both show, for speed. |
| **Hours stayed** | The clock starts at check-in and stops at check-out. Multiple visits in a day are added up. |
| **Automatic absent** | Anyone not checked in by 1:00 PM (you can change the time) is marked absent. |
| **Daily sign-in sheets** | One row per visit: child, time in, signature in, time out, signature out, hours. Download as a signed **PDF** or for **Excel**. |
| **Parent side and teacher side** | Parents only see the check-in tiles. Kids' files, uploads, notes and sheets need a teacher passcode. Locks itself after a few idle minutes. |
| **Parent touches** | After drop-off, parents can tap "didn't sleep well", the last bottle time, who else is picking up, or a note (or just skip). Teachers see it on the child's tile. At pick-up, parents see "Please bring tomorrow: diapers, wipes" and can tap the day's photos to see them full screen. |
| **Kids' files** | Parents, phone, people allowed to pick up, allergies and notes, plus a photo. |
| **Daily reports for parents** | Log meals, naps, diapers and potty, mood, notes and photos, one child at a time or with **Quick log for a group**. Parents see the report when they check out, and teachers can copy it to text a parent. |
| **Billing from the hours** | Set each child's rate (per hour, per day or per week attended), a closing time and a late pick-up fee. The Billing tab totals each family (siblings together) for any week or month, tracks payments, and makes a PDF invoice or an Excel file. |
| **Paperwork reminders** | Give any document an expiration date (immunizations, physicals, enrollment forms), even papers kept in a binder. You get a warning 30 days ahead and a red dot on the child's tile once something expires. |
| **CCAP (Illinois child care assistance)** | Mark a child as CCAP with the state daily rate, parent co-pay and case number. The CCAP tab shows each month's days attended, attendance %, hours, absences and the estimated state payment, records state checks, and makes a monthly attendance summary PDF to help fill in the state's Child Care Certificate. |
| **Online enrollment form** | `enroll.html`: families fill out a standard enrollment form on their phone in English or Spanish, add a photo and sign with a finger. It makes a signed PDF they send to you, and opening that PDF in the app adds the child with everything filled in. |
| **Smart file upload** | Drop in PDFs, Word or text files and the app finds the child's name inside and files the document under that child. |

<p>
<img src="screenshots/sign-check-in.png" width="49%" alt="Signing at check-in">
<img src="screenshots/sign-in-sheet.png" width="49%" alt="Daily sign-in sheet">
</p>

## Three ways to use it

### 1. Try it right now (2 minutes)

Download [`index.html`](index.html) and open it in Chrome, Safari or Edge. It starts with a sample class so you can play. Everything is saved **on that one device only**.

To put it online for free with **GitHub Pages**: fork this repo → **Settings → Pages** → Source: `main` branch, `/ (root)` → Save. In a minute it's live at `https://YOUR-USERNAME.github.io/daycare-checkin/`. On a phone or tablet, open that link and choose **Add to Home Screen**.

> Single-device mode is perfect for one tablet at the front door. For several devices sharing the same data, use option 2 or 3.

### 2. Build your own in Claude (no coding)

Open [claude.ai](https://claude.ai), start a new chat, and paste the prompts in [PROMPTS.md](PROMPTS.md) **one at a time**, testing after each. Claude builds the app as a private artifact with a built-in shared database, so your phone, tablet and computer all see the same check-ins live.

Change anything you like along the way: your center's name, the absent time, the colors, extra fields. Just ask.

### 3. Make it a real standalone app (with Claude Code)

For your own website address, separate logins for every parent, and no Claude anywhere on screen, use [Claude Code](https://docs.anthropic.com/en/docs/claude-code/overview) with `index.html` as the starting point. The prompt is at the bottom of [PROMPTS.md](PROMPTS.md#step-3-turn-it-into-a-real-app-with-claude-code).

## Before you rely on it for official records

- **Check your local licensing rules.** Ask your state childcare licensing office what attendance records must include and how long to keep them (in Illinois, that's DCFS). Download and keep each day's signed PDF.
- **Children's information is sensitive.** In single-device mode the data never leaves that device. In Claude it stays private to your account unless you share it. Don't post screenshots with real children's names or photos.
- **The teacher passcode is a convenience lock, not bank-level security.** It keeps parents at the front door out of private files. For each parent to have their own secure login on their own phone, use option 3.
- The signature box records a drawn signature and a timestamp. It is not a certified e-signature service.

## How it's built

One self-contained HTML file: plain HTML, CSS and JavaScript, no framework and no build step.

- **Storage:** when it runs inside Claude it uses the artifact's shared database (`claude.use("db")`). Anywhere else it falls back to the browser's `localStorage`.
- **PDF:** generated in the browser with [jsPDF](https://github.com/parallax/jsPDF) (loaded from cdnjs only when you download).
- **File reading:** [pdf.js](https://mozilla.github.io/pdf.js/) and [mammoth](https://github.com/mwilliamson/mammoth.js) load on demand to read PDFs and Word files.
- Signatures are stored as tiny SVG paths, not images, so a whole year of sign-ins stays small.

## Contributing

Ideas, bug reports and pull requests are welcome. Some good next features:

- Spanish / other language toggle
- Text the parent when their child is checked in
- Staff clock-in and clock-out
- Medicine log and incident reports with parent signature
- Classroom ratios (children per teacher) warning

## License

[MIT](LICENSE): free to use, change and share, including for your own daycare business.
