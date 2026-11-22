# Product Requirements Document (PRD): Free Event Seating & Floor Plan Toolbelt

**Product Name:** Free Seating Planner & Floor Plan Maker  
**Version:** 2.0 (Comprehensive Specification)  
**Target Audience:** Independent Event & Wedding Planners, Corporate Coordinators, Venue Managers  
**Business Model:** 100% Free Product-Led Growth (PLG) & Viral Acquisition Magnet  
**Core Thesis:** Win the event planner's trust and everyday workflow with a free, frictionless, client-side tool, positioning your platform to upsell future event management SaaS (digital RSVP, QR check-in, messaging, and ticketing).

---

## 1. Executive Summary & Strategy

### 1.1 The Problem
Arranging seating and venue layouts is universally cited by event coordinators as one of the most frustrating aspects of event management:
- **Legacy Software is Costly and Clunky:** Tools like AllSeated, Social Tables, and Cvent lock basic visual tools behind expensive annual contracts or per-event fees ($40–$150/event).
- **Spreadsheets Lack Spatial Awareness:** 70%+ of independent planners still use Excel/Google Sheets, constantly fighting to visualize whether Table 4 is next to the speakers or near the buffet.
- **AI Tools are Fragmented:** Generic chatbots like ChatGPT can give advice, but cannot visually draw tables or link guests into printable seating charts without technical friction.

### 1.2 The Solution
A blazing-fast, 100% free web-based toolbelt operating on the **"Two Doors, One House"** model:
1. **Door 1 — Free Floor Plan Maker (`/floor-plan-maker`):** Design venue layouts from scratch (or upload venue photos to ChatGPT/Claude) to export vendor-ready maps.
2. **Door 2 — Free Seating Planner (`/seating-planner`):** Upload guest spreadsheets (.xlsx/.csv), multi-select guests, and seat parties with drag-and-drop and capacity guards.

### 1.3 Out-of-Scope (Anti-Goals / Scope Guardrails)
To keep the tool lean, viral, and maintenance-free, the following are explicitly **out of scope** for V1:
- ❌ **No 3D / VR Rendering:** 3D engines (Three.js/WebGL) are heavy, drain batteries, and fail on older laptops. We use lightweight, crisp 2D SVG canvas.
- ❌ **No Mandatory User Sign-Up / Paywalls:** Requiring an account before use destroys viral conversion. Users can design and export immediately.
- ❌ **No Founder-Funded Vision APIs:** We do not run proprietary image-recognition servers that generate monthly API bills. Planners utilize their own ChatGPT/Claude subscriptions.
- ❌ **No Native Ticket Sales or Payment Gateways:** This is a layout and seating tool, not an e-commerce checkout.

---

## 2. Target Personas, User Stories & PLG Strategy

### 2.1 Target Personas
| Persona | Primary Needs | Biggest Frustration |
|---|---|---|
| **Independent Wedding Planner** | Grouping family/friends, pairing plus-ones, quick last-minute swaps. | Expensive software suites charging per-event subscriptions; manual spreadsheet updates. |
| **Corporate Event Coordinator** | VIP placement, sponsor tables, fast bulk seating by company/team. | Software that doesn't allow bulk-assigning 10+ people to a table at once. |
| **DIY Bride / Groom** | Simple visual map, place card exports, dietary tracking. | Clunky interfaces with steep learning curves. |

### 2.2 The "Two Doors, One House" PLG Toolbelt Strategy
Rather than marketing a single obscure page, the product operates as two distinct free marketing entry points powered by the exact same engine:

```
           TWO SEPARATE MARKETING "DOORS"
           
   Door 1: Free Floor Plan Maker           Door 2: Free Seating Planner
   URL: /floor-plan-maker                  URL: /seating-planner
   Search: "free event floor plan builder" Search: "visual seating chart maker"
                    │                                      │
                    └──────────────────┬───────────────────┘
                                       ▼
                       ONE SHARED CANVAS ENGINE
                       
               ┌────────────────────────────────────────┐
               │  Mode 1: "Design Mode" (Floor Plan)    │
               │  - Add tables, bar, stage, dance floor │
               │  - Export Floor Plan (PDF / PNG)       │
               │                                        │
               │  Big Button: "Now Seat Guests →"       │
               ├────────────────────────────────────────┤
               │  Mode 2: "Seating Mode"                │
               │  - Slides open Guest Sidebar           │
               │  - Multi-select & Drag-and-Drop        │
               │  - Export Place Cards & Seating Chart  │
               └────────────────────────────────────────┘
```

### 2.3 User Stories

| # | Story | Priority |
|---|---|---|
| **US-1** | As a planner, I want to create a custom floor plan with circular/rectangular tables, labels, capacities, and landmarks, so I can match my physical venue layout. | **Must** |
| **US-2** | As a planner, I want to upload a venue floor plan photo/PDF to ChatGPT/Claude and get a 1-click link (or paste the result) that immediately draws my tables on the screen, without handling code or files. | **Must** |
| **US-3** | As a planner, I want to upload a guest list via standard Excel/CSV spreadsheets with auto-column matching, so I can import my guests in seconds. | **Must** |
| **US-4** | As a planner, I want guests to be organized by social groups (e.g. "Bride Family", "Work Colleagues"), so I can seat people with similar circles together. | **Must** |
| **US-5** | As a planner, I want party sizes to support arbitrary numbers ($1$ to $N$: singles, couples, families of 3–5+, corporate delegations of 8+), so I am never restricted to just lead + spouse. | **Must** |
| **US-6** | As a planner, I want parties to stay together by default when dragged or assigned, so families are never accidentally split across tables. | **Must** |
| **US-7** | As a planner, I want an option to split a large party across tables (e.g., kids at a kids' table, adults at an adults' table) while preserving their household tag. | **Should** |
| **US-8** | As a planner, I want to select multiple guests via checkboxes or Shift+Click and assign them all to a table in one click, so I can rapidly seat large groups. | **Must** |
| **US-9** | As a planner, I want to drag individual guests or multi-selected batches directly onto tables on the interactive floor plan canvas. | **Must** |
| **US-10** | As a planner, I want visual color-coding of tables (Empty, Filling, Full, Over-capacity) with live seat counts, so I can instantly spot available room. | **Must** |
| **US-11** | As a planner, I want the system to warn me if an assignment exceeds table capacity, with an option to override if extra chairs are being added. | **Must** |
| **US-12** | As a planner, I want full atomic Undo (<kbd>Cmd</kbd>/<kbd>Ctrl</kbd> + <kbd>Z</kbd>) and Redo (<kbd>Cmd</kbd>/<kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>Z</kbd>) for every action (including bulk seating and moves), so I can experiment fearlessly. | **Must** |
| **US-13** | As a planner, I want to move all guests from one table to another or swap the occupants of two tables with one click. | **Should** |
| **US-14** | As a planner, I want a "Seat Whole Group Here" button on any table that automatically fills free seats with unseated members of a selected group. | **Should** |
| **US-15** | As a planner, I want to paste my tricky seating constraints into ChatGPT/Claude with a pre-written prompt ("Seat Aunt Sarah away from Uncle Bob") and have it automatically suggest table placements for me. | **Should** |
| **US-16** | As a planner, I want to export an Excel/CSV caterer report, an Alphabetical Door List (PDF/print) for greeters, and printable Place Cards. | **Must** |
| **US-17** | As a planner, I want simple "Save Event" and "Open Event" buttons that save my work locally, with zero technical steps. | **Must** |
| **US-18** | As a planner, I want to generate a shareable view-only link for clients (couples, event hosts) to review their seating layout and leave comments. | **Could** |

---

## 3. AI Strategy: BYOK vs. Custom GPT & The Absolute MVP

### 3.1 Trade-Off Analysis: How to Power AI Without Going Broke

| Evaluation Dimension | Approach A: BYOK (Bring Your Own Key) | Approach B: Official Custom GPT & 1-Click Link | Approach C: Founder-Funded Native API |
|---|---|---|---|
| **User Setup Barrier** | 🔴 **Extremely High.** Requires planner to create an OpenAI developer account, add a credit card to `platform.openai.com`, and generate an `sk-proj-...` key. | 🟢 **Zero.** Uses the ChatGPT Plus / Claude app they already use daily on their phone or laptop. | 🟢 **Zero.** Upload image directly inside your web app. |
| **Target User Reality** | ⚠️ **Dealbreaker.** 95%+ of wedding planners do *not* have an OpenAI developer API account; they only have standard consumer ChatGPT. | 🟢 **Familiar.** Millions of planners already ask ChatGPT questions; dropping a photo is second nature. | 🟢 **Familiar.** Frictionless in-app experience. |
| **Cost to Founder** | 🟢 **$0.** User pays OpenAI directly for token consumption. | 🟢 **$0.** Computed entirely inside user's existing ChatGPT/Claude subscription. | 🔴 **High & Unpredictable.** Vision APIs cost \$0.01–\$0.03 per image. Can rack up massive bills on a free tool. |
| **UX & Friction** | 🟢 In-app file upload feels seamless once configured. | 🟡 Requires a 2-tab switch (drop photo in ChatGPT → click link or copy response). | 🟢 Best possible in-app experience. |
| **Failure Modes** | 🔴 "Insufficient quota", expired keys, and confusing developer billing errors shown to non-technical users. | 🟢 ChatGPT interface handles errors gracefully in conversational English. | 🟡 Rate limits, prompt injection, image format bugs on your servers. |

---

### 3.2 The Absolute MVP Decision: What AI Belongs in Day 1?

To ensure maximum virality and avoid user drop-off, the AI strategy for the MVP is divided into **Must-Have Day 1** vs. **Post-MVP**:

```
┌────────────────────────────────────────────────────────────────────────┐
│                        MVP AI SCOPE DECISION                           │
├───────────────────────────────────┬────────────────────────────────────┤
│        ✅ INCLUDED IN MVP         │     ⏳ DEFERRED TO PHASE 2 / POST  │
├───────────────────────────────────┼────────────────────────────────────┤
│ 1. Official Custom GPT ("Venue    │ 1. In-App BYOK Settings Tab        │
│    Floor Plan Assistant")         │    (Add as an "Advanced" option    │
│ 2. 1-Click Launch Link            │    for tech-savvy planners later)  │
│    (AI outputs clickable URL      │                                    │
│    that renders room instantly)   │ 2. Founder-funded Vision backend   │
│ 3. "Magic Paste" Fallback         │    (Only if monetized via premium  │
│    (Paste text, app auto-cleans)  │    subscription or sponsor)        │
│ 4. "Copy AI Prompt" Button        │                                    │
│    (For non-ChatGPT Plus users)   │ 3. AI Seat Placement Optimization  │
│ 5. Instant Room Presets           │    (Drama resolver algorithm —     │
│    (10 Tables, 25 Tables, etc.)   │    Phase 2)                        │
└───────────────────────────────────┴────────────────────────────────────┘
```

#### Why BYOK is Deferred to Phase 2:
While BYOK makes the in-app experience feel native, **the friction of obtaining an API key is lethal for a top-of-funnel lead generation tool**. A wedding planner who has to navigate developer consoles and billing accounts will simply abandon the app. Therefore:
- **Primary MVP Flow:** Official Custom GPT + 1-Click Launch Link.
- **Secondary Fallback:** A 1-click **"Copy AI Prompt"** button with a friendly **"Magic Paste"** box in the app.
- **Non-AI Super-Weapon:** Pre-built 1-click room templates (e.g., *Round Tables + Dance Floor*, *Banquet Longs*) so planners with simple rooms never even have to open ChatGPT.

---

### 3.3 How the MVP AI Import Flow Works (Step-by-Step)

```
┌────────────────────────────────────────────────────────────────────────┐
│                   NON-TECHNICAL AI & APPLICATION WORKFLOW              │
├────────────────────────────────┬───────────────────────────────────────┤
│    PLANNER'S CHATGPT / CLAUDE  │          FREE SEATING PLANNER WEB APP │
├────────────────────────────────┼───────────────────────────────────────┤
│ 1. Planner opens Custom GPT    │ ◄── Clicks "AI Floor Plan Assistant"  │
│    (or pastes 1 prompt)        │                                       │
│ 2. Planner uploads photo/PDF   │                                       │
│    of venue layout             │                                       │
│ 3. AI outputs a 1-click link:  │                                       │
│    "Open My Floor Plan"        │ ── 1-Click Link OR "Magic Paste" ───► │ 4. App instantly draws all tables,
│                                │                                       │    stage, dance floor & chairs!
│                                │ ── Uploads Excel / CSV spreadsheet ─► │ 5. Guests appear in sidebar
│                                │                                       │    (families & groups sorted)
│                                │                                       │
│ 6. (Optional) Custom layout    │                                       │ 7. Planner multi-selects guests &
│    adjustments on canvas       │                                       │    clicks tables to seat them.
│                                │                                       │    (Full Undo/Redo & capacity checks)
│                                │                                       │
│                                │                                       │ 8. One-click PDF & Excel Exports
└────────────────────────────────┴───────────────────────────────────────┴───────────────────────────────┘
```

1. **Step 1: The Launchpad in the App**
   - When creating a new event, the planner sees three friendly options:
     - 🟣 **"Build with AI (Drop your venue photo into ChatGPT)"**
     - ⚪ **"Start from a Template (10, 15, or 25 Tables)"**
     - ⚪ **"Blank Canvas (Draw from scratch)"**

2. **Step 2: The Custom GPT / AI Prompt**
   - Clicking "Build with AI" opens the official Custom GPT or copies the prompt:
     > *"Analyze this venue floor plan image. Identify every table's shape (round or rectangular), seat capacity, approximate position, and key venue landmarks (stage, dance floor, bar). Output a 1-click link: `https://freeseatingplanner.com/plan#data=[ENCODED_LAYOUT]`"*

3. **Step 3: The 1-Click Arrival**
   - The AI outputs: *"I've detected 18 round tables, a head table, and a dance floor! 👉 **[Click here to open your room in Seating Planner]**"*
   - The planner clicks the link. The URL hash decodes instantly in the browser. The room appears with all tables in place.
   - If they copy the text instead, they click **"Magic Paste"** in the app, press <kbd>Cmd</kbd>/<kbd>Ctrl</kbd>+<kbd>V</kbd>, and the app parses it silently.

---

## 4. Detailed Feature Specifications

### 4.0 The Built-in Floor Plan Builder (Designing from Scratch)
- **Two Starting Options:**
  1. **Quick-Start Room Templates:** One-click pre-configured layouts (*12 Round Tables with Center Dance Floor*, *20 Tables with Stage & Bar*, *Long Banquet Style*).
  2. **Blank Canvas:** Clean grid with customizable room dimensions or freeform canvas.
- **The "Add Element" Toolbar:**
  - Round Tables (presets for 6, 8, 10, 12, or custom up to 24 seats).
  - Rectangular / Banquet Tables (6, 8, 10, 14 seats, with rotation).
  - Sweetheart & Head Tables (curved or straight).
  - Landmarks: Dance Floor, Stage, DJ Booth, Bars, Buffet, Entrance, Emergency Exits, Photo Booth, Restrooms.
- **Fast Layout Tools:**
  - **Instant Duplicate (<kbd>Cmd</kbd>/<kbd>Ctrl</kbd> + <kbd>D</kbd>):** Select Table 1, duplicate stamps out Table 2 with auto-incremented numbering.
  - **Snap-to-Grid & Magnetic Alignment:** Ensures tables are spaced and aligned symmetrically.
- **Two Distinct Modes:**
  - **Design Mode:** Add, move, rotate, duplicate, resize tables and room landmarks.
  - **Seating Mode:** Locks table positions so the planner can focus purely on dragging and assigning guests without accidentally shifting furniture.

### 4.1 Guest & Group Management (Excel / CSV Upload)
- **Built for Excel & Google Sheets:**
  - Accepts `.xlsx` and `.csv` files.
  - Auto-maps columns: `Guest Name`, `Partner / Plus-One`, `Party Size`, `Group / Table Preference`, `Dietary Needs`, `VIP`.
  - 1-click **"Download Sample Guest Sheet"** for planners starting fresh.
- **Dynamic Party Sizes (1 to N Seats):**
  - Natively supports families of 3, 4, 5+, corporate delegations of 8, or singles/couples.
  - Supports both **named guest lists** (`John, Mary, Timmy, Emma`) and **count-based parties** (`John Doe + 3 guests = 4 seats`).
- **Atomic Party Integrity & Smart Splitting:**
  - *Default (Keep Together):* Dragging or clicking a family of 4 seats all 4 members together as one atomic unit so children are never separated from parents.
  - *Optional Party Splitting:* Planners can easily split large parties across tables (e.g., seating children at the "Kids Table" while keeping parents at the "Adults Table") while preserving their household relationship tag.
- **Group Hierarchy:**
  - Guests belong to groups (e.g., *Bride Family*, *Groom College*, *Deloitte Delegation*).
  - Shows group unseated counts and total seats required.

### 4.2 Multi-Select & Batch Seating
- **Multi-Guest Selection:**
  - Checkboxes next to each guest in the sidebar.
  - **Shift + Click** range selection for rapid bulk picking.
  - "Select All Unseated" and group-level selection.
- **One-Click Table Assignment:**
  - Once guests are armed/selected, clicking **any table on the visual canvas** seats them all immediately.
  - Drag-and-drop: Dragging any selected card moves the whole multi-party batch.
- **Capacity Enforcement & Over-seat Guard:**
  - Tables track live occupancy (e.g., `8/10 seats`).
  - Color states: White (Empty) → Lavender (Partial) → Deep Purple (Full) → Red (Over capacity).
  - Confirmation warning if an assignment exceeds capacity with "Seat anyway" force override.

### 4.3 Table Operations & Canvas Interactions
- **Visual Floor Plan Canvas:**
  - Vector SVG rendering (pan, zoom, responsive fit).
  - Realistic chair markers surrounding circular and rectangular tables.
- **Table Detail Panel:**
  - Edit table name (`Table 1` → `Head Table / VIP`) and capacity on the fly.
  - "Seat a whole group here" (auto-fits as many members of a group as will fit into available seats).
  - Table-to-table **Move All** and **Swap All** operations.
  - Single-click unseat and per-guest move dropdowns.
- **Robust Session History (Undo / Redo):**
  - Full atomic Undo (<kbd>Cmd</kbd>/<kbd>Ctrl</kbd> + <kbd>Z</kbd>) and Redo (<kbd>Cmd</kbd>/<kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>Z</kbd>).
  - Every batch action (seating 10 people at once) undos cleanly in a single click.

---

## 5. Exports, Deliverables & Lead Capture

### 5.1 The Lead-Capture Gateway ("Pay with an Email")

To turn free users into qualified leads without requiring an upfront sign-up barrier, the app uses a **Value-Exchange Lead Gate** at the exact moment of export.

After spending 20–40 minutes arranging their room and seating guests, user intent is at its highest. When the planner clicks **"Export Event Pack"** or **"Download Printables"**, a clean, professional modal appears:

```
┌────────────────────────────────────────────────────────┐
│         🎉 Your Seating Plan & Printables Are Ready!   │
├────────────────────────────────────────────────────────┤
│  Where should we email your backup copy and download   │
│  link?                                                 │
│                                                        │
│  Your Name:        [ Jane Doe                        ] │
│  Email Address:    [ jane@elegantevents.com          ] │
│  I am a:           [ Event Planner / Coordinator  ▼  ] │
│                    (Options: Event Planner, Bride/Groom│
│                     Corporate Organizer, Venue Manager)│
│  Company / Brand:  [ Elegant Events Studio           ] │
│                    (Auto-shown for Planners/Corporate) │
│                                                        │
│  [  ⬇️ Download My Free Event Pack (Instant PDF & Excel) ]│
│                                                        │
│  🔒 100% Free. No spam. You'll also receive a backup   │
│  link in your inbox.                                   │
└────────────────────────────────────────────────────────┘
```

#### Why This Works for Growth:
1. **Zero Drop-off at Start:** Planners build the entire event without hitting any login wall.
2. **High-Value Lead Segmentation:** You immediately know whether the lead is a **Professional Event Planner** (high lifetime value for future SaaS) or a **One-time Bride/Groom** (upsell for digital RSVP / access cards).
3. **Automated Follow-Up:** The user receives their download link via email, which opens an automated welcome sequence introducing your broader event management platform.

---

### 5.2 The 5 Standardized Export Deliverables (Engineered for Easy Printing)

Event planners and couples do not want to mess with print settings or complex design software. The exports must be **ready to print on standard home/office printers or local print shops (Staples, FedEx, Printify)**:

```
┌────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                  EVENT EXPORT PACK DELIVERABLES                                │
├─────────────────────────┬────────────────┬─────────────────────────────────────────────────────┤
│ Deliverable             │ Format         │ Target Use Case & Printing Standard                 │
├─────────────────────────┼────────────────┼─────────────────────────────────────────────────────┤
│ 1. Guest Place Cards    │ Print-Ready    │ Formatted to Avery 5302 / 5011 standard tent card   │
│                         │ Vector PDF     │ stock (4 or 6 cards per Letter/A4 sheet).           │
│                         │                │ Fold-line marked; displays Guest Name, Table Name,  │
│                         │                │ and Dietary Icon (Beef, Chicken, Vegan, etc.).     │
├─────────────────────────┼────────────────┼─────────────────────────────────────────────────────┤
│ 2. Table Number Signs   │ Print-Ready    │ 5" × 7" or 4" × 6" table cards ready to slip into   │
│                         │ Vector PDF     │ acrylic stands or gold photo frames on each table.  │
├─────────────────────────┼────────────────┼─────────────────────────────────────────────────────┤
│ 3. Door Manifest        │ Clean PDF &    │ Alphabetized by Last Name (e.g. "Adams, John → T4") │
│    (Alphabetical List)  │ Excel (.xlsx)  │ for door ushers, security, and check-in greeters to │
│                         │                │ direct guests in under 2 seconds.                   │
├─────────────────────────┼────────────────┼─────────────────────────────────────────────────────┤
│ 4. Caterer & Kitchen    │ Excel (.xlsx)  │ Table-by-table summary matrix: total seats, dietary │
│    Matrix               │ & CSV          │ breakdown (6 Beef, 3 Salmon, 1 Gluten-free), and    │
│                         │                │ special notes ("Wheelchair access at Table 2").     │
├─────────────────────────┼────────────────┼─────────────────────────────────────────────────────┤
│ 5. Floor Plan Poster    │ High-Res PNG & │ Scalable visual floor plan diagram for the venue    │
│                         │ 300 DPI PDF    │ entrance easel board ("Find Your Seat" board).      │
└─────────────────────────┴────────────────┴─────────────────────────────────────────────────────┘
```

#### Detailed Specs for Deliverable 1: Printable Place Cards (PDF)
- **Standard Template Grid:** Generates pre-aligned grids matching widely available Avery perforated card paper (e.g., Avery Small Tent Cards #5302, 4 per sheet, or #5011, 6 per sheet).
- **Typography:** Classic serif/calligraphic heading font (e.g. Cinzel or Cormorant Garamond) for the guest name, with clean modern sans-serif for table numbers.
- **Dietary Indicators:** Clean, universally recognized icons printed discreetly in the corner:
  - 🥩 Beef / Meat
  - 🍗 Poultry / Chicken
  - 🐟 Fish / Seafood
  - 🥦 Vegetarian / Vegan
  - ⚠️ Allergy / Custom Dietary note
- **Discreet Viral Badge:** On the back fold of the card: *"Made with FreeSeatingPlanner.com"*. This turns every wedding guest into a potential brand ambassador.

---

## 6. Growth & Monetization Funnel ("Trojan Horse" Strategy)

The visual seating planner serves as the top-of-funnel acquisition magnet for a comprehensive event management ecosystem:

```
┌────────────────────────────────────────────────────────┐
│     STAGE 1: FREE ACQUISITION (The Seating Tool)       │
│  - 100% Free, no credit card, no artificial limits     │
│  - Watermark-free exports (builds massive goodwill)    │
│  - Viral referral link on exported PDF place cards:    │
│    "Created with FreeSeatingPlanner.com"               │
└───────────────────────────┬────────────────────────────┘
                            │
                            ▼
┌────────────────────────────────────────────────────────┐
│    STAGE 2: VALUE-ADD UPSELLS (Event Management)       │
│  - Live RSVP & Digital Access Passes (QR Code entry)   │
│  - WhatsApp & SMS digital invitations                  │
│  - Multi-user client collaboration (Bride & Groom log  │
│    in to review seating and suggest moves)             │
│  - Check-in mobile app with live door scanner          │
│  - Aso Ebi / Registry / Gift tracking modules          │
└────────────────────────────────────────────────────────┘
```

### 6.1 Success Metrics & Core KPIs
How we measure whether this product-led growth tool is succeeding:
- **Acquisition:** Monthly Active Planners (MAP); organic SEO traffic arriving at `/floor-plan-maker` and `/seating-planner`.
- **Activation:** % of visitors who create $\ge 5$ tables or import $\ge 20$ guests (Target: $>35\%$).
- **Viral Coefficient ($K$-Factor):** Number of new planners acquired via referral badges on printed place cards and door manifests.
- **Conversion to Paid Suite:** % of planners who click through to explore live RSVP, QR Access Passes, or digital messaging for their event.

---

## 7. Technical & Privacy Architecture

### 7.1 Frontend Stack
- **Framework:** Nuxt 3 / Vue 3 with Tailwind CSS v4.
- **Rendering:** SVG Canvas (infinite resolution, perfect PDF scaling, instant DOM reactivity).

### 7.2 Zero-Liability Privacy Architecture (No Server PII)
- Guest lists contain real names, phone numbers, and dietary restrictions.
- **Privacy by Design:** By default, all guest data and layouts live strictly in the planner's browser (`localStorage` / `IndexedDB`).
- **No Cloud Breach Risk:** We do not store planner guest databases on central servers in V1. This completely eliminates GDPR, CCPA, and data breach liability while keeping server hosting costs essentially $0.

---

## 8. Milestone Roadmap

- **Phase 1 (MVP — 2 weeks):**
  - Standalone SVG Canvas with Design Mode & Seating Mode.
  - Multi-guest selection, Shift+Click, and 1-click batch assignment.
  - Excel/CSV guest import with sample template.
  - Official Custom GPT + 1-Click Launch Link (`#data=...`) & Magic Paste fallback.
  - Printable Door List, Place Cards, and Venue CSV export.
- **Phase 2 (PLG & Toolbelt Growth — 2 weeks):**
  - Dedicated `/floor-plan-maker` and `/seating-planner` SEO landing routes.
  - Pre-built room templates (10 tables, 25 tables, banquet hall).
  - Client view-only review link generator.
- **Phase 3 (Ecosystem Upsells — Ongoing):**
  - 1-click sync to Live RSVP, WhatsApp Access Passes, and Check-in Scanner.