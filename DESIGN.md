# Math Universe — Mathematical Laboratory

The design system of the whole application. Reference: the approved
"Mathematical Laboratory" concept (desktop 1440 px and mobile 390 px screenshots).

## Identity

A professional digital mathematics laboratory where a formula, its explanation
and an experiment form one unit. Calm, intellectual, precise, editorial, and
comfortable for long reading and problem solving.

What it is **not**: cosmic/neon, glassmorphism, gradient SaaS dashboard,
poster-style geometry.

## Palette

All colors live as CSS custom properties in `src/app/globals.css` (the single
runtime source). Components use the semantic names, never raw hex. Canvas,
JSXGraph and Three.js read the same variables through `src/lib/labPalette.ts`.

| Role | Token | Light | Dark |
|---|---|---|---|
| canvas | `--bg` | `#F5F7F7` | `#101819` |
| surface (instruments) | `--surface` | `#FFFFFF` | `#162123` |
| surface-secondary | `--surface-secondary` | `#F5F7F7` | `#1B282A` |
| soft / offset shadow | `--surface-soft` | `#E5EBEC` | `#0B1213` |
| text-primary | `--text-primary` | `#243C40` | `#E2EBEB` |
| text-secondary | `--text-secondary` | `#536B6F` | `#A8BBBD` |
| text-muted | `--text-muted` | `#536B6F` | `#94A9AB` |
| border | `--border` | `#C7D3D5` | `#2F4346` |
| border (rules, grid) | `--border-hover` / `--border-light` | `#B9C9CC` / `#DCE3E5` | `#3B5154` / `#22312F` |
| accent / primary action | `--primary` | `#176668` | `#6CC2BD` |
| on-accent text | `--on-primary` | `#FFFFFF` | `#0D1A1B` |
| focus ring | `--focus` | `#176668` | `#6CC2BD` |
| success | `--accent-emerald` | `#2E7350` | `#7CC79A` |
| warning | `--accent-amber` | `#8A5A00` | `#E0B45A` |
| danger | `--accent-rose` | `#B0302A` | `#EE8A82` |
| chart series 1–6 | `--chart-1…6` | teal, rust, slate blue, ochre, plum, green | lighter equivalents |

Legacy names (`--primary-gradient`, `--accent-cyan`, `--accent-violet`,
`--shadow-glow`, `--border-glow`) are kept for compatibility but resolve to flat
laboratory values: no gradients, no glow.

All text/background pairs above meet WCAG 2.2 AA (≥ 4.5:1 for body text).

## Typography

| Role | Stack | Size |
|---|---|---|
| Display (hero, page titles) | Georgia, "Times New Roman", serif — `--font-display` | 64–80 px desktop, 42–53 px phone |
| Accent phrase | display, *italic*, `--primary` | — |
| Section headings | Arial/Helvetica bold — `--font-ui` | 24–40 px |
| UI and body | Arial, Helvetica, sans-serif — `--font-ui` | 16–18 px body, 14 px controls |
| Eyebrow / captions | `--font-ui`, 11–12 px, uppercase, letter-spacing .14em | 11–14 px |
| Numbers, short math notes | Geist Mono → ui-monospace — `--font-mono` | 12–14 px |
| Mathematics | KaTeX | scaled by context |

Cyrillic, Kazakh (ә ғ қ ң ө ұ ү һ і) and Latin are covered by the system serif
and sans stacks; no web font is required for the main text.

## Space and layout

- Content width: max 1280 px (`--content-max`), side gutters 20–24 px on phones,
  `clamp(20px, 5vw, 72px)` on large screens.
- Rhythm: 4 px base; common steps 8 / 12 / 16 / 24 / 32 / 48 / 72.
- Corners: nearly square (`--radius-*` 2–4 px). Circles only for real circular
  marks (avatars, plot points).
- Rules: 1 px `--border`; strong editorial rules 1 px `--text-primary`.
- Instrument panels: white surface, 1 px border, offset shadow
  `9px 9px 0 var(--surface-soft)` (`--shadow-instrument`). No blur shadows.

## Components (`src/components/ui/`)

- `Button` — `primary` (filled accent), `secondary` (outlined), `ghost`
  (text), `danger`; sizes `sm` / `md`; min touch target 40–44 px.
- `PageHeader` — eyebrow + serif title + optional lead.
- `SegmentedTabs` — `role="tablist"`, arrow-key navigation, active = filled accent.
- `Field` — label bound to input, help and error text.
- `Dialog` — `role="dialog"`, `aria-modal`, labelled title, Escape, focus trap,
  focus return, scroll lock without layout jump.
- CSS classes in `globals.css`: `.panel`, `.panel--instrument`, `.eyebrow`,
  `.display`, `.rule-link`, `.field-*`, `.btn*`, `.result-panel`, `.status-*`,
  `.chip`, `.data-table`.

## States

- Hover: border or underline change, never glow.
- Focus: 2 px `--focus` outline with 2 px offset on every interactive element.
- Pressed/selected: filled accent with `--on-primary` text, plus `aria-pressed`
  / `aria-selected` / `aria-current`.
- Disabled: 45 % opacity, `not-allowed` cursor.
- Success / warning / danger: text color + icon or word, never color alone.
- Loading: plain text status in `--text-muted`; empty: one sentence + next action.

### University course reading and search

Lecture content uses the existing reading column, KaTeX, instrument surfaces
and teal accent. A compact contents list links to theory sections, deeper
explanations and practice. Derivations and worked applications live in
independently expandable panels, with keyboard controls and reduced-motion
support. Essential theory remains visible.

On desktop the syllabus and reader scroll independently. At narrow widths
they share the document scroll in a single column. Lecture numbers stay
visible after completion, with a separate checkmark for progress.

Course search indexes lectures, theory, deeper explanations, worked examples
and video titles in all three languages. Results show the
lecture, section and a short excerpt and open the matching section.
Query state stays local to the course coordinator, matching the existing
single-route navigation. Clearing returns focus to the input.

Lectures with recordings offer a Video tab with a single native player, a
playlist and a short quiz for each recording. The player loads video on demand
and pauses when leaving the tab. Video quizzes offer retry and onward
navigation. Lecture completion is awarded through the final lecture quiz.

The whiteboard opens in the shared dialog from problems, quizzes and the
course toolbar. The collapsible statement retains the original formula
formatting. The drawing surface uses theme ink tokens, a 24 px optional
grid and pointer controls for mouse, touch and pen. Scratch work stays
with the current exercise while it remains open in the app, including
when the dialog is closed and reopened. Clearing can be undone.

### Community activity

The Activity screen shows account visits, guest browsers and studying accounts
for the last seven UTC calendar days. Guest visits use a random browser ID
and are counted separately from signed-in accounts. Study activity includes
reading a lesson for 12 seconds, completion and quiz attempts. The public
leaderboard uses stored XP, and its signed-in view includes the learner's own
rank and last recorded topic. Showing a named topic to other signed-in
learners is off by default. The profile dialog reuses the same ranking table.

### Study time and who is online

Every open, visible tab sends a heartbeat every 30 seconds. A minute counts
when the tab is visible and the learner used the page in the last two minutes
or a video is playing; several tabs share one minute. Study minutes are
lessons, Mathematics 1 (lectures, video, trainer, variants) and quizzes; the
rest is other site time. Hidden tabs send nothing, and presence expires
90 seconds after the last heartbeat.

The Activity screen opens on "My activity": one local Monday–Sunday week with
week navigation, study time against total site time, a stacked daily bar
chart (study = `--chart-1`, other = `--chart-4`, legend and table view), the
hours of the day with the busiest three-hour window, short text insights,
time by section, by course and the longest lessons. Guests see the time of
their own browser.

The header shows a live online count that opens "Who is on the site now":
online, active, studying and guest counts for everyone; names, the section and
a shared topic only for signed-in viewers. Learners can hide themselves from
the online list and the 7-day study-time ranking; the counts still include
them. The Community tab combines the live block, the study-time ranking and
the existing visits and XP leaderboard.

### Study groups and the teacher dashboard

The Activity screen has a third tab, Groups. Every signed-in learner sees
"My groups": a code field (8 Latin letters and digits shown as `ABCD-EFGH`;
case, spaces, dashes and Cyrillic look-alike letters are normalised), then a
result card with the group, course and teacher and a plain list of what the
teacher will see. The student confirms with a name for the teacher. Joined
groups are listed with a Leave button (confirmation). An invite link
`/?join=CODE` opens this tab with the code checked; the profile dialog links
here too.

Teachers (marked by the site owner in SQL, never from the site) also get the
"Teacher dashboard" above it: a create form (name, course), group tabs with
the member count, an invite code card (copy code, copy link, new code), a
7 / 30 day switch, six summary figures, per-lesson completion bars
(`--chart-1`), and a sortable student table (`aria-sort`) with a lesson strip,
quiz average and best score, study time with time in the course, site time and
last active day (more than 7 days ago in `--accent-amber`, always with text).
Rows can be removed; groups renamed or deleted. CSV export is UTF-8 with a BOM,
`;`-separated in ru/kz and `,` in en, with formula-like cells neutralised.
The table scrolls sideways on phones with the student column sticky.

## Motion

Precise feedback, calm reveal, a clear link between cause and effect.

- Hover/focus: 120–180 ms. Regular transitions: 180–260 ms. Reveal: 220–320 ms.
- Only `opacity` and short `transform` (≤ 12 px). No springs with overshoot,
  no blur, no infinite decorative loops.
- Motion (`motion/react`) for overlays and reveals; CSS for simple states;
  SVG/Canvas for math experiments; Three.js only for existing 3D tools.
- `prefers-reduced-motion`: CSS durations collapse, Motion uses
  `useReducedMotion`, Canvas/3D stop auto-animation but keep manual controls.

### Motion tokens (`src/lib/motion.ts` + CSS `--dur-*`)

| Token | Duration | Use |
|---|---|---|
| press | 100 ms | button/tab press scale 0.98 |
| hover | 160 ms | colour, border, small lift |
| state | 220 ms | tabs, panels, question change |
| reveal | 280 ms | dialogs, lesson levels, sections |
| draw | 550 ms | first plot of a function (time-based, cancellable) |
| ease | `cubic-bezier(0.2, 0, 0, 1)` | everything except the plot draw (`easeOutCubic`) |

The in-app setting **Settings → Animations** (system / on / off) writes
`data-motion` on `<html>`; CSS, Motion (`MotionConfig`), Lenis, canvases, GSAP
tweens and Three.js all read it. "System" follows `prefers-reduced-motion`.

### Motion audit (2026-11-02) → resolution

| Component | Action | Before | Problem | Resolution |
|---|---|---|---|---|
| All | any | Motion/CSS gated by OS setting | Windows "animation effects" off ⇒ fully static | in-app Animations setting |
| PlotterView | build / type / preset | frame-count reveal on every keystroke | duration depends on FPS; typing restarts animation; invalid input = blank | time-based 550 ms draw for build/preset, instant debounced redraw while typing, inline error keeps last valid graph |
| PlotterView | tan x, 1/x | line joined across asymptotes, range squashed | misleading graph | break path at jumps, robust y-range |
| VisualProofInteractive | play buttons | GSAP tweens never killed | stacked tweens fight, setState after unmount | one tween per control, killed on retrigger/manual input/unmount |
| UnitCircleVisualizer | 0°/90°/180° | instant jump | no visible dependency | 300 ms tween along the shortest arc; auto-rotation dt-based with clamp |
| Math3DViewer | rotation / mode | per-frame step | speed depends on FPS | dt-based rotation, clamped delta, short scale-in on mode change |
| FormulaTrainer | flip | 3D flip, instant when reduced | jump | crossfade instead of rotation when reduced |
| QuizView | next question | heading only | options swap abruptly | whole question block transitions |
| StepSolver | re-solve | same DOM nodes | steps do not re-reveal | keyed run, steps cascade 40 ms |
| page.tsx | section change | `scrollTo smooth` + Lenis | two smoothers on one scroll | scroll through Lenis when active |
| Buttons | press | scale 0.97 | also on disabled | 0.98, never on disabled, loading keeps size |

## Visualizations

- Plot background = `--surface`; grid = `--border-light`; axes = `--border-hover`;
  labels = `--text-secondary`.
- Main curve = `--chart-1` (accent). Further series use `--chart-2…6`, and are
  distinguished by dash pattern or label as well as color.
- Points: filled series color with a `--surface` outline.
- 3D scenes use the theme background and the same series colors.

## Navigation and topic order

From 1100 px the sections are in a menu down the left side (`SideNav`, 236 px,
folds to 66 px with icons; the choice is remembered in the browser). Below
that width the header stays on top and its menu button opens the same list as
a drawer (`NavDrawer`), which behaves like a dialog: Escape, focus trap,
focus return. Statistics and the certificate check stay in the footer.

Courses are listed in two groups from `src/data/catalog.ts`: elementary
mathematics (Basics, Algebra) and higher mathematics (Mathematics 1 and the
other sections). Course ids do not depend on the grouping.

Topics inside a course open in order: finished ones and the first unfinished
one. Locked topics are disabled in the outline with a lock icon; a direct link
or a search result shows which topic to finish first. Courses do not lock each
other, and teacher accounts can open any topic.

## Coverage

Checked in the browser (2026-11-02): no horizontal overflow at 360 / 390 / 720 / 768 /
1024 / 1440 px on every screen; light and dark; ru, kz (`lang="kk"`), en.

| Screen | Components | Implemented | Verified | Open issues |
|---|---|---|---|---|
| Shell | SideNav, NavDrawer, Header, UserHUD, settings popover, footer, toast | yes | desktop + mobile, Escape/focus | — |
| Home | HomeView, LabExperiment (y = ax², a ∈ [−2, 2]) | yes | desktop + mobile, both themes | — |
| Catalog | CourseCatalog (elementary / higher), search with lesson matches, empty state | yes | search, empty state | — |
| Lessons | LessonDetailView (outline + lesson), levels, demos, why-it-works | yes | level change, completion, JSXGraph | — |
| Calculators | CalculatorsView (8 tabs), LaTeXPlayground, UnitCircleVisualizer | yes | all results match baseline | tool copy is Russian-only (pre-existing) |
| Graphs | PlotterView 2D (canvas, DPR, resize), JSXGraph, 3D, sandbox | yes | all four modes render | — |
| Quiz | QuizView, MathSprint, FormulaTrainer | yes | quiz → result → review, sprint, card flip | — |
| Notes & reference | NotesView, HacksView, BonusView, WhyItWorksModal | yes | save/dirty state, why-it-works tabs | — |
| Account | AuthModal, DashboardModal (4 tabs) | yes | sign-in dialog only | dashboard needs a signed-in test account |
| Assistants | AIMathChat (template answers), StepSolver | yes | both dialogs, answers | — |
| Notifications | AchievementToast, toast | yes | toast | achievement toast needs a signed-in account |
