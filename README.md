# Personal Portfolio Website

My personal portfolio website, built for the **SITE 1101** course. It introduces who I am,
my background and skills, and the projects I have worked on, both in this course and outside it.

The site is written by hand in plain HTML, CSS and JavaScript, with no frameworks, build tools
or backend, and is hosted for free on GitHub Pages. The only outside code is three.js and
Vanta.js for the moving network background on the Home page.

## Live site

**https://resad522.github.io**

## Pages

| Page | File | What it shows |
| --- | --- | --- |
| Home | `index.html` | A profile header (photo, name, title and a short introduction) over a moving network background, then widget cards with quick facts (now building, learning, goal) and links to My Story, About and Projects. On the first visit of a browser session, a welcome screen lets visitors choose between *Play my story* and *Enter website* |
| About | `about.html` | Grouped sections with large titles, like iOS Settings: Background (with an "At a glance" list), Education, Skills (with plain level labels), Courses and self-learning, and Activities and experience |
| Projects | `projects.html` | Project cards with a cover, a title, a short text and technology tags. Clicking a card opens its details in a native `<dialog>` |
| My Story | `story.html` | *My Story*, a 2D gravity-flip runner through four worlds of my story: Dasta Kend, School, ADA University in Baku and Inside the PC, followed by a results screen |

Every page shares the same navigation bar (Home, About, Projects, My Story) and the same footer,
which includes a GitHub icon linking to this repository.

The layout is responsive: on phones the navigation collapses into a menu button, and the
cards rearrange into fewer columns, down to one.

## Folder structure

```
resad522.github.io/
├── index.html          Home page
├── about.html          About page
├── projects.html       Projects page
├── story.html          My Story page (game)
├── CLAUDE.md           Rules and design direction for working on the site
├── MY_INFO.md          All personal text used on the site
├── css/
│   ├── tokens.css      Design tokens: colours, type sizes, spacing, radii, shadows
│   ├── base.css        Reset, typography, page layout and background
│   ├── components.css  Navigation bar, footer, cards, buttons, tags, welcome screen
│   └── pages/          Styles used by one page only
│       ├── home.css
│       ├── about.css
│       ├── projects.css
│       └── story.css
├── js/
│   ├── script.js       Shared script for every page
│   ├── welcome.js      Welcome screen (Home page only)
│   ├── background.js   Network background with Vanta NET (Home page only)
│   ├── story-levels.js Game settings (CONFIG), level pieces and worlds (My Story page only)
│   └── story-game.js   Game engine and pixel-art sprites (My Story page only)
├── images/
│   ├── favicon.svg     Browser tab icon
│   ├── profile.jpg     Profile photo (Home and About)
│   └── projects/       Project covers (16:9 is best; until a file exists the card shows a line icon)
│       ├── project1.jpg  Project 1
│       ├── project2.jpg  Hour of Code
│       ├── project3.jpg  Robotics
│       └── project4.jpg  Nannyhere
└── README.md           This file
```

Every page loads its styles in the same order: `tokens.css`, `base.css`, `components.css`,
then its own file in `css/pages/`. Colours, radii and sizes are set once as variables in
`tokens.css`, and the other files use those variables. Scripts live in `js/script.js` (every page),
`js/welcome.js` and `js/background.js` (Home page only), and the game in `js/story-levels.js` and `js/story-game.js`
(My Story page only); there is no inline CSS or JavaScript in the HTML.
Every link between pages and every file path is relative, so the site works the same when
opened from the folder and when served from GitHub Pages.

## Technologies used

- **HTML5**: semantic page structure (`header`, `nav`, `main`, `section`, `article`, `footer`)
  with accessibility features such as a skip link, labelled navigation and image alt text.
- **CSS3**: custom properties (variables) for colours and sizes, Flexbox and Grid for layout,
  media queries for the responsive design, and transitions for hover effects.
- **JavaScript (vanilla)**: the welcome screen on the Home page (shown once per browser session
  with `sessionStorage`, closes with a fade or the Esc key, and works with the keyboard),
  the mobile navigation menu, fade-in animations on scroll
  (`IntersectionObserver`, turned off for visitors who prefer reduced motion), a fallback
  for missing images, a fallback for opening the project dialogs in older browsers, and the
  current year in the footer. The dialogs themselves open with the HTML `command` attributes.
- **three.js r134 and Vanta.js 0.5.24 (NET effect)**: thin, pale lines between moving points,
  like a circuit or a neural network, behind the Home profile header and the welcome screen.
  `js/background.js` only downloads the two libraries when the effect may run (pinned versions,
  checked with integrity hashes). It stays off for visitors who prefer reduced motion, stops
  while the tab is hidden, switches itself off on slow devices (under 40 frames per second in
  the first 3 seconds) and never takes clicks. Without it the page keeps its plain background.
- **HTML canvas**: the *My Story* game. The player runs right on their own and flips gravity
  with Space, a click or a tap; obstacles and falls send them back to the last checkpoint.
  Each world has its own background (flat shapes in parallax layers), colours, obstacles,
  three memory chips to collect and a checkpoint in the middle, and a HUD shows the world,
  the chips and the time. The last world, Inside the PC, starts with the city turning into
  pixels and circuit lines, passes through a network port, speeds up in an OVERCLOCK part
  and ends at an AI chip: light spreads along the circuit lines and the camera zooms out over
  the whole journey. The results screen shows the time, flips, falls and memory chips, and
  keeps the best time with `localStorage`. It uses a fixed physics timestep, so the speed is
  the same at any frame rate, and the canvas scales to the screen with crisp pixel art.
  Speeds, gravity, timings and the canvas size are in the `CONFIG` object at the top of
  `js/story-levels.js`; level pieces are drawn there as rows of characters, and each world
  is a list of those pieces.
- **SVG**: the browser tab icon, the line icons in the navigation bar, the Home widgets and the
  welcome screen, and the GitHub icon in the footer,
  written directly in the code instead of using an icon library.
- **Git and GitHub**: version control and code hosting.
- **GitHub Pages**: free static hosting for the live site.

## Author

**Rashad Asgarov**, SITE 1101
