# Build it yourself: the prompts

These are the prompts that built this app, cleaned up and put in order. Paste them into [Claude](https://claude.ai) **one at a time** and try the app after each one. If something isn't how you want it, just say so in plain words ("the button is too small", "it closed on me when I tapped a name"). That's how the original was built.

> Tip: swap in your own center's name, times and rules. Nothing here is fixed.

---

## Step 1: The app in one go

If you'd like to start with almost everything at once, paste this single prompt:

```text
Build me a friendly daycare check-in app as an artifact I can open on a computer,
tablet or phone. Make it very easy to use, with big buttons.

1. A Today screen that shows my whole class every day as big tiles with only each
   child's photo (or initials) and name. Tapping a child opens a choice of
   Check in or Check out.
   - From 1:00 AM to 7:00 PM show only Check in until the child is checked in,
     then only Check out.
   - From 7:00 PM to 1:00 AM show both buttons.
2. Every check-in and check-out needs the parent to sign with their finger in a
   signature box. No PIN and no picking a name, just the signature.
3. When a child is checked in, start a running clock on their tile. Check-out
   stops it and adds up the hours they stayed (add multiple visits together).
4. Any child not checked in by 1:00 PM is marked absent automatically.
5. A Kids tab: add, edit and remove children with first and last name, birthday,
   room, parents, phone, people allowed to pick up, notes and allergies, and a photo.
6. An Upload files tab: I drop in files (PDF, Word, text), the app reads them,
   finds the child's name, and files the document under that child. If it isn't
   sure, let me pick the child.
7. A Sign-in sheets tab, organized for the government: ONE ROW PER VISIT with
   child, time in, signature in, time out, signature out, and hours. Absent children
   are listed too. Let me pick any day and download it as a signed PDF (landscape,
   with a "Reviewed by" line) or for Excel. Keep every day on record and remind me
   when a past day hasn't been downloaded.
8. A Parent side and a Teacher side. The parent side only shows the class tiles
   for checking in and out. Everything else needs a teacher passcode. The teacher
   side locks back to the parent side after a few idle minutes.
9. Save everything in the artifact's shared database so all my devices see the same
   check-ins live, and the page never reloads while someone is checking in.
```

Then skip to **Step 2: polish** below.

---

## Or build it step by step (how the original was made)

Each prompt adds one piece. This is slower, but you can shape every part.

**1. Start**
```text
I want to make an app for my daycare center that works on a computer or a phone.
I want the kids' names to keep track of attendance. I want to upload a file and have
the app find the kid's name and put the file in that kid's file. Parents should sign
in and out when they drop off and pick up. Make it friendly and easy to use.
```

**2. Signatures instead of PINs, and daily records**
```text
No PIN when they check in and out. Parents have to sign every time they press check
in or check out. Make sure all the check-ins and check-outs are saved every day into
a file I can download and keep for my records.
```

**3. The whole class on the first screen**
```text
Show the full class on the first tab, because not every kid comes every day. Show all
the kids with only their name and picture, and when I tap a name give me the option
to check in or check out.
```

**4. Auto-absent and hours**
```text
If a kid isn't signed in by 1 PM my time, mark them absent automatically. Also show
the hours they stayed: when they check in a clock starts running, check-out stops the
clock and adds the hours they were at the daycare.
```

**5. No double check-ins**
```text
When a kid is checked in, make the Check in button go away so nobody presses it twice.
If they're neither checked in nor out, show both buttons.
```

**6. Buttons by time of day**
```text
Show only Check in from 1 AM until the child is checked in, then only Check out after
that. Show both buttons from 7 PM to 12 AM to make it faster.
```

**7. Parent side and teacher side**
```text
Make a side that only parents see and a side only teachers see. Parents should not see
or upload files or see the sign-in sheets, only check in and out. All the private data
should only be on the teacher side.
```

**8. Signature only**
```text
Don't make parents select their name. They only sign when they check in and out.
```

**9. Fix the window closing (important)**
```text
Sometimes when I tap a kid's name and check in, it closes and makes me tap the name
again. Fix it properly so saving never reloads the page.
```
(The fix is to save to the artifact's shared database instead of republishing the page.)

**10. Sheets the government can read**
```text
Organize the sign-in sheets better. It's confusing that the in and out are on separate
rows. Make one row per visit with time in, signature in, time out, signature out and
hours, so the government can easily see when each kid was signed in and out.
```

---

**11. Daily reports, billing and paperwork reminders**
```text
Add three things. 1) Daily reports for parents: teachers log meals, naps, diapers or
potty, mood, notes and photos for each child (and for a whole group at once), and
parents see the report when they check out. 2) Billing from the hours: a rate per
child (per hour, per day or per week attended), a closing time with a late pick-up
fee, totals per family for any week or month, recorded payments, and an invoice PDF.
3) Paperwork reminders: expiration dates on each child's documents, a warning 30 days
before, and a red dot on the child's tile once something expires.
```

**12. Government assistance (CCAP) and online enrollment**
```text
Most of our kids get Illinois child care assistance (CCAP). Let me mark a child as CCAP
with the state's daily rate, the parent's monthly co-pay and the case number. Add a CCAP
tab that shows, for any month, each child's days attended, attendance percentage, hours
and absences, the estimated state payment, the state checks we received, and a monthly
attendance summary PDF that helps fill in the state's certificate. In Billing, CCAP
families only owe their co-pay. Also make an enrollment form new families fill out and
sign on their phone (English and Spanish) that turns into a PDF they send us; when we
open that PDF in the app, the child is added with everything filled in.
```

---

## Step 2: Polish

Ideas to ask for next:

```text
Add a weekly hours report per child so I can bill parents.
```
```text
Add a Spanish/English switch for parents.
```
```text
Put an "Install as app" button so I can use it as its own app on my front-desk computer.
```

---

## Step 3: Turn it into a real app with Claude Code

When you want your own website address, separate logins for every parent, and nothing
from Claude on the screen, install [Claude Code](https://docs.anthropic.com/en/docs/claude-code/overview),
make an empty folder, put `index.html` from this repo in it, and say:

```text
This folder has index.html, a daycare check-in app built as a single HTML file.
Rebuild it as a real web app I own:
- Keep the same screens and the same look.
- Use Supabase for the database and logins (teachers see everything; each parent
  logs in and sees only their own children).
- Store signatures, files and attendance securely, with row-level security.
- Make it installable on phones (PWA, "Add to Home Screen") with my center's name
  and icon.
- Walk me step by step through creating the Supabase project and deploying it for
  free (for example on Vercel), and connecting my own domain.
Explain each step simply. I'm not a professional developer.
```

Optional later: ask Claude Code to wrap it for the App Store and Google Play.
