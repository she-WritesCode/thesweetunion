# Post-Wedding Feedback & Retrospective

**Date:** 2026-11-22
**Status:** The wedding is over. These are lessons learned and one follow-up task.

---

## TODO: Keepsake PDF of guest messages (gift for the couple)

Give the bride and groom a PDF containing all the messages their friends and family left on the site.

- **Sources of messages** (per the data model in `specs/PRD.md`):
  - `rsvp_records.message` — message to the couple left with an RSVP (attending or declining)
  - `reservations.message` — message left when reserving or contributing to a gift
- **Open items:**
  - Decide on layout and design (use the site's palette and fonts: Muted Mauve, Burnt Orange, Warm Alabaster, Cormorant/Playfair for display).
  - Include the guest's name with each message. Skip empty messages.
  - Decide whether to include messages from guests who declined.
  - Write it as a one-off script in `scripts/` (read-only against the DB).
  - Treat the output as PII. Do not commit it, and keep it out of git.

---

## Feedback: what didn't work well

### 1. Check-in (biggest pain point, 300+ guests)

- **Queue speed.** Too many steps per guest slowed the line at the door.
- **Hard to navigate.** Ushers found the interface difficult. It was built as a custom field component inside DyrectedAdmin. A `defineCustomView` would have been a better fit: a dedicated, purpose-built screen.
- **QR codes that didn't match.** For some guests the pass code stored in the system had changed, but the message they received still contained the old code. Those guests had to be found by search.
- **Search was buried.** Search only existed under Guest Responses, so ushers had to leave the check-in screen to use it. There was no search on the check-in screen itself.

**Next time:**
- Build check-in as a `defineCustomView` with one-tap flow: scan, see guest/party size/table, confirm.
- Put search (lead name, spouse name, email, phone) on the check-in screen, with QR scanning as the shortcut.
- Never regenerate pass codes after invitations are sent (see the root cause below).
- Verify, before the event, that every sent pass link/QR resolves to the current code.

### 2. Home page was never seen

Most guests never saw the home page. They arrived through direct invitation links (RSVP, pass), and the home page had nothing functional to draw them in. Guests said a photo gallery could have made it worth visiting. It was otherwise judged fine as built.

**Next time:** treat the home page as low priority for a link-driven event, or give it a function (for example, a post-event gallery).

### 3. RSVP 500 error

At one point an RSVP submission returned a 500 error, so the guest didn't know whether it worked. It happened a long time ago and was eventually fixed, with no issues afterwards. The cause was not traced and doesn't need to be.

**Next time:** show a clear retry/failure message on the form, and log submission errors so they can be caught before a guest reports them.

### 4. Admin menu clutter

The usher role worked as intended, but the admin menu still showed unnecessary items. Hiding menu items that a role doesn't need would reduce noise.

---

## What worked well

- **Invitations and RSVP flow:** worked well apart from the one 500 error.
- **Wishlist:** guests used it a lot, and the WhatsApp reminders (WAHA) helped.
- **Seating planner:** great.
- **Roles and permissions:** the usher role limited access as intended.

---

## Root cause: pass codes that changed

Confirmed from git history. The pass code feature shipped on 2026-11-06 (`956a289`). The RSVP hook (`dyrected/hooks/rsvp-hooks.ts`) then ran `if (!data.passCode) data.passCode = generatePassCode()` on every save, not only on create. Any update that arrived without `passCode` in its data (an edit in admin, a partial update from an API route, or a guest editing their RSVP) generated a brand new code. If that record's pass had already been sent, the stored code no longer matched the one in the message.

The fix landed on 2026-11-10 (`c1b46aa`, "prevent passCode regeneration on update"): codes are now generated on `create` only. That stopped new changes, but it did not restore codes that had already been overwritten. That explains the guests whose sent code no longer matched.

**Lesson:** a hook that fills in a value when it is empty will also fire on partial updates. Generate identifiers only on `create`, and treat anything already sent to a guest as immutable. Test update paths, not only create, before sending invitations.

---

## Summary

| Area | Problem | Better approach |
|------|---------|-----------------|
| Check-in screen | Too many steps, slow queue, hard to navigate | `defineCustomView`, one-tap flow |
| Guest lookup | Search only under Guest Responses | Search on the check-in screen |
| QR codes | Hook regenerated empty codes on update (fixed 2026-11-10) | Generate on create only, keep codes immutable once sent |
| Home page | Never visited, nothing functional | Gallery, or skip it |
| RSVP | One 500 error, guest unsure it worked | Clear failure message and error logging |
| Admin menu | Too many unneeded items for ushers | Hide irrelevant menu items per role |
