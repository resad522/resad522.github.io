# CLAUDE.md – Rashad Asgarov's portfolio (SITE 1101, Project 4)

Personal portfolio for SITE 1101 (Principles of Information Systems), ADA University.
Live: https://resad522.github.io · Repo: https://github.com/resad522/resad522.github.io

Read this file and MY_INFO.md before every task. These rules outrank convenience.

---

## 1. Hard rules

### Tech
- Static site: plain HTML, CSS and vanilla JavaScript. No frameworks, no build step, no npm.
- Only allowed external scripts: three.js r134 (cdnjs) and Vanta.js 0.5.24 NET (jsDelivr),
  loaded by js/background.js on every page. Keep the versions pinned.
- Relative paths only (`css/base.css`, never `/css/base.css`).
- Must work on GitHub Pages, on phones, tablets and desktops.

### Course requirements (do not break)
- Pages: index.html (Home: profile photo + short intro), about.html (background, education,
  skills, courses, activities), projects.html (Project 1, Hour of Code, Robotics, Nannyhere),
  story.html (the "My Story" gravity-flip game = gamified resume).
- Navigation bar and footer on every page, with an icon linking to the GitHub repository.
- Clean, modular code and folder structure. README.md explains the project.
- No email address anywhere on the site.

### Text: the most important rule
- All personal text comes from MY_INFO.md. Use my sentences as they are.
- Allowed: fixing spelling, grammar and punctuation. Do not rewrite the style or "improve" the tone.
- Never invent achievements, skills, numbers, dates, technologies, course titles or certificates.
- Forbidden words: passionate, dedicated, driven, innovative, seamless, cutting-edge, leverage.
- If text is missing or still a placeholder ([TO BE PROVIDED], [WRITE HERE]), stop and ask me.
- Short UI labels (buttons, nav, alt text) may be written by you. Keep them plain.

---

## 2. Design direction: "iOS-inspired, clean, with a hardware touch"

Simple, calm and modern, like a well-made iPhone app. Not flashy. My own identity comes from
the hardware / AI theme of my story, not from decoration.

### Look
- Light mode only. Page background: soft off-white (#f5f5f7) with very faint grey texture.
- Surfaces: white cards with a subtle 1px border, generous rounded corners (16–24px), soft and
  very light shadows. Translucent blurred surfaces (backdrop-filter, always with
  -webkit-backdrop-filter and a solid fallback) only for the top navigation, overlays and the
  project cards (see section 6).
- One accent color: circuit-board green (#0f766e family). No purple, no gradients on text.
- Typography: system font stack (-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,
  sans-serif). iOS-style large page titles (bold, tight). Body 17px, comfortable line height.
  Do not bundle Apple font files.
- Icons: simple line icons as inline SVG. No emoji as icons, no icon libraries.

### Layout patterns
- Navigation: a centered floating "liquid glass" pill (translucent, blurred, soft light border
  and shadow), logo "RA" first, then links with small line icons: Home, About, Projects,
  My Story. The active page has a highlighted pill behind it that slides to the new link when
  the page changes (cross-document View Transitions). On phones: a compact menu button.
- Home: iOS home-screen "widget" style cards (different sizes) for quick facts, e.g.
  "Now building", "Learning", "Goal", plus links to About, Projects and My Story.
- About: content grouped into clean sections with large titles. Skill levels shown as simple
  bars or labels, never as fake percentages.
- Projects: one column of wide cards (cover left on desktop, on top on phones; eyebrow, title,
  summary, "Details & photos" pill). Details open in an iOS-style bottom sheet (native <dialog>):
  Photos gallery (hidden when there are no photos), About the project, optional Video.
- Footer: light, minimal: GitHub icon + repository link + "© 2026 Rashad Asgarov".

### Vanta.js (every page)
- Vanta NET effect (nodes connected by lines, like a neural network / circuit) on all pages,
  with the same settings everywhere. About, Projects and My Story have one fixed background
  layer the size of the window (position: fixed, behind everything, never page-tall); Home
  keeps it behind the hero and the welcome screen. Colors from the design tokens: thin,
  low-contrast green/grey lines, transparent or off-white background. It must stay subtle:
  text readability comes first (text that sits on the background keeps a halo in the page color).
- Start it only after the page has loaded and its content is on screen.
- On the My Story page it pauses (the lines hold still) while a run is active, and moves again
  on the start screen, pause menu, ending and results screen.
- Disable it with prefers-reduced-motion, destroy it while the tab is hidden, and switch it off
  on slow devices (if the first ~3 seconds run below ~40 fps). It must never block clicks.

### Accessibility and motion
- WCAG AA contrast (4.5:1 body text). Readability beats transparency.
- Semantic HTML, alt text on every image, visible focus styles, keyboard-usable controls.
- Respect prefers-reduced-motion.

### AVOID: "AI template" patterns
- Purple/blue gradient blobs, neon glow, particle confetti, gradient text.
- "Hi, I'm X – a passionate developer" style headlines.
- Three identical icon feature cards in a row.
- Fake stats, animated counters, typing-effect headlines.
- Stock illustrations, emoji used as icons.
- A heavy dark footer.

---

## 3. Folder structure

```
index.html  about.html  projects.html  story.html
README.md   CLAUDE.md   MY_INFO.md
css/
  tokens.css       colors, radii, spacing, type scale, shadows, motion
  base.css         reset, typography, page layout, background
  components.css   nav bar, footer, cards, widgets, buttons, welcome overlay
  pages/           home.css, about.css, projects.css, story.css (only what is page-specific)
js/
  main.js          nav (mobile menu, active link), shared helpers, footer year
  welcome.js       welcome overlay (once per session)
  background.js    Vanta NET (every page)
  projects.js      Projects page: bottom sheets and photo galleries
  story-game.js    My Story game engine
  story-levels.js  My Story levels + CONFIG
images/
  profile.jpg, favicon.svg, projects/ (project photos), about/ (other photos)
```

CSS load order on every page: tokens.css → base.css → components.css → pages/<page>.css.
Use variables from tokens.css. Do not hard-code colors or radii in other files.

---

## 4. The My Story game
- Gravity-flip runner on story.html (canvas, vanilla JS). Worlds: Dasta → School →
  ADA University → Inside the PC (Overclock + AI chip finale).
- Do not change the game's mechanics or levels unless I ask. Restyling the page around the
  canvas (title, buttons, results screen) to match the design is allowed.

---

## 5. Working process
- I send prompts step by step and check each step in the browser. Do one step at a time.
- Commit after each meaningful step with a clear message, and push to GitHub at the end of
  every prompt.
- Never add Co-Authored-By trailers or 'Generated with Claude Code' lines to commit messages.
- When I make a design decision ("I like X", "remove Y"), add it to section 6 below.
- If something is unclear, ask me instead of guessing.

## 6. My decisions
- Vanta NET background on every page (owner's decision, Dec 2026)
- Project dialogs show no Technologies section.
- Projects page: one column of wide cards; details in an iOS-style bottom sheet with a photo
  gallery, "About the project" and an optional Video section (Dec 2026).
- Project sheets are tall like a full iOS sheet (about 92dvh on phones, 88vh on desktop); the
  header (handle, title, close button) stays at the top with a thin line under it and only the
  body scrolls. Videos are embedded YouTube players (youtube-nocookie.com, 16:9) with an
  "Open on YouTube" link under them; the video stops when the sheet closes (Dec 2026).
- Top navigation: a centered floating "liquid glass" pill. The active page's highlight slides
  from the old link to the new one between pages with cross-document View Transitions (no
  libraries; browsers without support switch pages without the animation; off with
  prefers-reduced-motion). The glass effect was first used only on the nav (Dec 2026); the
  project cards now use it too (see below).
- Projects page: frosted glass project cards (65% white, blur and saturate, thin light edge, top
  highlight, wide cool shadow; solid white without backdrop-filter) and a glass "Details &
  photos" pill, over a soft background glow: a few large, low-opacity teal/mint/blue radial
  glows, fixed under the Vanta lines (body.page-glow, components.css section 11; on for
  projects.html only). Owner's decision, Dec 2026: it replaces "glass only on the nav", and the
  glows are a deliberate exception to "no gradient blobs" (kept faint, no purple, no neon).
