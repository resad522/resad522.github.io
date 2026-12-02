# Personal Portfolio Website (SITE 1101)

A responsive, three-page personal portfolio built for the SITE 1101 course.
It uses only **HTML, CSS and vanilla JavaScript**, with no frameworks, build tools or backend,
so it can be hosted for free on **GitHub Pages**.

**Live site:** https://your-username.github.io/your-repo/ *(update after deploying)*

## Pages

| Page | File | Contents |
| --- | --- | --- |
| Home | `index.html` | Profile photo, name, one-line title, short intro |
| About | `about.html` | Background & education, skills, activities & experience |
| Projects | `projects.html` | Project cards with image, title and description |

All pages share the same navigation bar (Home, About, Projects) and footer.

## Features

- Responsive layout (mobile, tablet, desktop) using CSS Grid and Flexbox
- Sticky navigation bar that collapses into a hamburger menu on small screens
- Current page highlighted in the navigation
- Project cards in a grid that rearranges itself as you add more
- Fade-in animations on scroll, turned off for visitors who prefer reduced motion
- Accessible: semantic HTML, skip link, keyboard-friendly menu, visible focus styles
- Still usable with JavaScript turned off
- All styles in one file, all scripts in one file, no inline CSS or JS
- Relative paths everywhere, so the site works locally and on GitHub Pages

## File structure

```
my-website/
├── index.html        Home page
├── about.html        About page
├── projects.html     Projects page
├── css/
│   └── style.css     All styles (colours and sizes are variables at the top)
├── js/
│   └── script.js     Mobile menu, missing-image fallback, scroll animations, footer year
├── images/
│   ├── favicon.svg   Browser tab icon
│   ├── profile.jpg   Your photo (add it)
│   └── project1.jpg  Project images: project1.jpg, project2.jpg, ... (add them)
└── README.md
```

## Run it locally

No installation needed: open `index.html` in a browser.
For automatic reload while editing, use the **Live Server** extension in VS Code
(right-click `index.html` and choose **Open with Live Server**).

## Make it yours

1. In each HTML page, replace every **[WRITE HERE]** (Ctrl+F finds them).
   A comment next to each one says what belongs there.
2. Replace **Your Name** and **YN** (initials) in the shared nav and footer of all three pages,
   and update the LinkedIn and email links. The GitHub icon already links to this repository.
3. Add a profile photo: save a square photo as `images/profile.jpg`. The Home and About
   pages show it automatically.
4. Add project images as `images/project1.jpg`, `images/project2.jpg` and `images/project3.jpg`.
   Any size works: they are cropped to the same 16:9 shape. To add a project, save its image as
   `images/project4.jpg`, copy one `<article class="project-card">` block in `projects.html`,
   paste it after the last one and change the image, title and description.
5. To change the colour scheme, edit the variables at the top of `css/style.css`
   (for example `--color-primary`).

## Deploy to GitHub Pages

1. Create a new public repository on GitHub and push this folder to it:
   ```bash
   git init
   git add .
   git commit -m "Initial website structure"
   git branch -M main
   git remote add origin https://github.com/your-username/your-repo.git
   git push -u origin main
   ```
2. On GitHub, open the repository's **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, select `main` and `/ (root)`, then **Save**.
4. After a minute or two the site is live at `https://your-username.github.io/your-repo/`.

> Tip: name the repository `your-username.github.io` to publish at `https://your-username.github.io/`.

## Built with

- HTML5
- CSS3 (custom properties, Grid, Flexbox, media queries)
- JavaScript (ES6, no libraries)

## Author

**Your Name**, SITE 1101 student
