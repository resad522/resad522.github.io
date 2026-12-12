# Personal Portfolio Website

My personal portfolio website, built for the **SITE 1101** course. It introduces who I am,
my background and skills, and the projects I have worked on, both in this course and outside it.

The site is written by hand in plain HTML, CSS and JavaScript, with no frameworks, build tools
or backend, and is hosted for free on GitHub Pages. The only outside code is three.js and
Vanta.js for the moving network background behind every page.

## Live site

**https://resad522.github.io**

## Pages

| Page | File | What it shows |
| --- | --- | --- |
| Home | `index.html` | A profile header (photo, name, title and a short introduction) over a moving network background, then widget cards with quick facts (now building, learning, goal) and links to My Story, About and Projects. On the first visit of a browser session, a welcome screen lets visitors choose between *Play my story* and *Enter website* |
| About | `about.html` | Grouped sections with large titles, like iOS Settings: Background (with an "At a glance" list), Education, Skills (with plain level labels), Courses and self-learning, and Activities and experience |
| Projects | `projects.html` | One column of wide cards: cover on the left (on top on phones), a small "Project N" line, the title, a short summary and a "Details & photos" button. Clicking a card opens a tall iOS-style bottom sheet (a native `<dialog>`; the title row stays at the top and the rest scrolls) with a photo gallery (shown once there are photos), "About the project", and for Project 1, Hour of Code and Robotics a Video section with the YouTube player embedded (it stops when the sheet closes) and an "Open on YouTube" link |
| My Story | `story.html` | A large title with the four worlds of my story (Dasta, School, ADA University in Baku and Inside the PC), then *My Story*, a 2D gravity-flip runner through those worlds. Start, pause and "world complete" screens are frosted cards on top of the game, the results come up as a light sheet, and a "How to play" list sits below the game |

Every page shares the same navigation (Home, About, Projects, My Story) and the same footer,
which includes a GitHub icon linking to this repository. The navigation is a floating, blurred
"glass" pill in the middle of the top of the page. The current page has a highlight behind its
link, and when you open another page the highlight slides over to the new link (cross-document
View Transitions; browsers without them simply switch pages, and the slide is off when the
device asks for reduced motion).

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
│   ├── tokens.css      Design tokens: colours, type sizes, spacing, radii, shadows, motion
│   ├── base.css        Reset, typography, page layout, background, reduced motion
│   ├── components.css  Navigation bar, buttons, tags, status and level labels, profile
│   │                   photo, footer, welcome screen, grouped lists, network
│   │                   background layer
│   └── pages/          Styles used by one page only
│       ├── home.css      Profile header, widget cards, where the network lines sit on Home
│       ├── about.css     Section layout and the education timeline
│       ├── projects.css  Project cards, the bottom sheet and the photo gallery
│       └── story.css     Title with the four worlds, game stage, cards on the game,
│                         HUD, results sheet, "How to play" list
├── js/
│   ├── script.js       Shared script for every page
│   ├── welcome.js      Welcome screen (Home page only)
│   ├── background.js   Network background with Vanta NET (every page)
│   ├── projects.js     Bottom sheets and photo galleries (Projects page only)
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
`tokens.css`, and the other files use those variables. Scripts live in `js/script.js` and
`js/background.js` (every page), `js/welcome.js` (Home page only), `js/projects.js` (Projects
page only), and the game in `js/story-levels.js` and `js/story-game.js` (My Story page only);
there is no inline CSS or JavaScript in the HTML.
Every link between pages and every file path is relative, so the site works the same when
opened from the folder and when served from GitHub Pages.

## Design and accessibility

- **Look**: light mode only, inspired by iOS: a soft off-white background, white cards with
  thin borders and large rounded corners, very light shadows, and one accent colour
  (circuit-board green, `#0f766e`). The navigation pill, the project cards and the cards on
  top of the game are translucent and blurred, with a solid fallback in browsers without
  `backdrop-filter`. On the Projects page a few very soft teal and blue glows sit behind
  everything, so the frosted cards pick up a light tint.
- **Type and icons**: the system font of each device, large bold page titles, 17px body text,
  and simple line icons drawn in inline SVG.
- **Hardware theme**: small touches from my story about computers and AI hardware, such as
  the network background behind every page and the worlds shown as pads joined by circuit
  traces.
- **Accessibility**: text meets WCAG AA contrast (4.5:1), also where a network line passes
  behind it: titles, labels and the footer keep a thin halo in the page colour (invisible on
  the plain background), so a line stops just before the letters. Every page starts with a skip link,
  all controls work with the keyboard and show a visible focus ring, images have alt text,
  and animations are turned off for visitors who prefer reduced motion.
- **Responsive**: checked at phone (360px and 390px), tablet (768px and 1024px) and desktop
  (1280px and 1440px) widths, with no sideways scrolling.

## Technologies used

- **HTML5**: semantic page structure (`header`, `nav`, `main`, `section`, `article`, `footer`)
  with accessibility features such as a skip link, labelled navigation and image alt text.
- **CSS3**: custom properties (variables) for colours and sizes, Flexbox and Grid for layout,
  media queries for the responsive design, container queries so the text on the game scales
  with the game, `backdrop-filter` for the frosted surfaces, and transitions for hover effects.
- **JavaScript (vanilla)**: the welcome screen on the Home page (shown once per browser session
  with `sessionStorage`, closes with a fade or the Esc key, and works with the keyboard),
  the mobile navigation menu, fade-in animations on scroll
  (`IntersectionObserver`, turned off for visitors who prefer reduced motion), a fallback
  for missing images, and the current year in the footer. On the Projects page,
  `js/projects.js` runs the bottom sheets: they open with the HTML `command` attributes (with
  a fallback for older browsers), slide up with CSS transitions (`@starting-style`), close with
  Esc, the close button, a click on the dimmed page or by dragging them down, and lock the page
  scroll while open. It also runs the photo galleries (scroll snapping, previous/next buttons on
  devices with a mouse) and hides a gallery that has no photos.
- **three.js r134 and Vanta.js 0.5.24 (NET effect)**: thin, pale lines between moving points,
  like a circuit or a neural network. On About, Projects and My Story they sit in one fixed
  layer the size of the window, behind everything, and the page scrolls over it; on Home they
  sit behind the profile header and the welcome screen. Every page includes
  `js/background.js` the same way; it downloads the two libraries only when the effect may
  run (pinned versions, checked with integrity hashes) and only after the page has loaded and
  its content is on screen. It stays off for visitors who prefer reduced motion, stops while
  the tab is hidden, switches itself off on slow devices (under 40 frames per second in the
  first 3 seconds) and never takes clicks. On the My Story page the lines hold still while a
  run is being played, so the game has the frames to itself, and move again on the start
  screen, the pause menu, the ending and the results. Without the effect the page keeps its
  plain background.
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
- **SVG**: the browser tab icon, the line icons in the navigation bar, the Home widgets, the
  welcome screen, the About rows, the project covers and the "How to play" list, and the
  GitHub icon in the footer,
  written directly in the code instead of using an icon library.
- **Git and GitHub**: version control and code hosting.
- **GitHub Pages**: free static hosting for the live site.

## Author

**Rashad Asgarov**, SITE 1101
