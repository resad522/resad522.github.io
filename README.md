# Personal Portfolio Website

My personal portfolio website, built for the **SITE 1101** course. It introduces who I am,
my background and skills, and the projects I have worked on, both in this course and outside it.

The site is written by hand in plain HTML, CSS and JavaScript, with no frameworks, libraries,
build tools or backend, and is hosted for free on GitHub Pages.

## Live site

**https://resad522.github.io**

## Pages

| Page | File | What it shows |
| --- | --- | --- |
| Home | `index.html` | Profile photo, name, a one-line title and a short introduction |
| About | `about.html` | Background & Education, Skills, Courses & Self-Learning, Activities & Experience, and the *Build my PC* mini game |
| Projects | `projects.html` | Project cards, each with an image, a title, a description, the technologies used and an optional link |

Every page shares the same navigation bar (Home, About, Projects) and the same footer,
which includes a GitHub icon linking to this repository.

The layout is responsive: on phones the navigation collapses into a menu button, and the
cards rearrange into fewer columns, down to one.

## Folder structure

```
resad522.github.io/
├── index.html          Home page
├── about.html          About page
├── projects.html       Projects page
├── css/
│   └── style.css       All styles for every page
├── js/
│   ├── script.js       Shared script for every page
│   └── pc-game.js      "Build my PC" game (About page only)
├── images/
│   ├── favicon.svg     Browser tab icon
│   ├── profile.jpg     Profile photo (Home and About)
│   ├── project1.jpg    Image for Project 1
│   ├── project2.jpg    Image for Hour of Code
│   ├── project3.jpg    Image for Robotics
│   └── project4.jpg    Image for Nannyhere
└── README.md           This file
```

All styles live in `css/style.css`. Scripts live in `js/script.js` (every page) and
`js/pc-game.js` (loaded only on the About page); there is no inline CSS or JavaScript in the HTML. Every link between pages and every file path is relative, so the
site works the same when opened from the folder and when served from GitHub Pages.

## Technologies used

- **HTML5**: semantic page structure (`header`, `nav`, `main`, `section`, `article`, `footer`)
  with accessibility features such as a skip link, labelled navigation and image alt text.
- **CSS3**: custom properties (variables) for colours and sizes, Flexbox and Grid for layout,
  media queries for the responsive design, and transitions for hover effects.
- **JavaScript (vanilla)**: the *Build my PC* game on the About page (visitors drag five parts,
  or tap a part and then a slot, onto a motherboard; each installed part unlocks an info card
  about me, built from `<template>` elements in the HTML; it also works with the keyboard),
  the mobile navigation menu, fade-in animations on scroll
  (`IntersectionObserver`, turned off for visitors who prefer reduced motion), a fallback
  for missing images, and the current year in the footer.
- **SVG**: the browser tab icon, the GitHub icon in the footer and the PC parts in the game, written directly in the
  code instead of using an icon library.
- **Git and GitHub**: version control and code hosting.
- **GitHub Pages**: free static hosting for the live site.

## Author

**Rashad Asgarov**, SITE 1101
