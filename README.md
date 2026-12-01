# Yuvraj Singh Kushwah — portfolio

A hand-written, no-build portfolio for an AI engineer and data scientist. The site behaves like a
model you can probe: the hero denoises like a diffusion model, the bio runs self-attention, the work
is a deck of model cards with live panels, the skills are an embedding space, and visitors can
query the portfolio with in-browser retrieval.

## Run it locally

It is plain HTML, CSS and ES modules, so it needs a local server (modules don't load from `file://`):

```bash
cd portfolio
python3 -m http.server 8000
# open http://localhost:8000
```

## Deploy

Any static host works. No build step.

- **Vercel**: `vercel deploy` from this folder, or import the repo and leave the build command empty.
- **Netlify**: drag the folder onto app.netlify.com/drop.
- **GitHub Pages**: push to a repo, then Settings → Pages → deploy from the main branch root.

Files are referenced with `?v=10` so browsers pick up changes after a redeploy; bump that
number in `index.html` when you edit CSS or JS.

After deploying, set the full URL in `index.html` on the `og:image` meta tag so LinkedIn and
WhatsApp previews show the hero image.

## Opening sequence and scroll dive

- **Opening (~9 s)**, `assets/js/components/intro.js`: one continuous shot in the particle field.
  Noise fills the frame, winds into a spiral galaxy ("Then it learns what matters."), implodes to a
  point, flashes, and the name is sampled out of the blast by reverse diffusion. Letterboxed, with
  grain and word-by-word captions.
- **Score**: the `Score` class in `intro.js`, synthesised in Web Audio (no audio files): a deep
  drone and a moving band of air under the noise, a riser into the collapse, a sub-drop impact on
  the flash, then rising chimes as the name crystallises. The picture cues it (riser at the
  collapse, impact on the flash) and the audio clock keeps the two in sync. A transparent limiter
  at the end keeps the impact from clipping.
- **Starts by itself**: the film begins the moment the page loads, with no "click to begin" screen,
  no skip button and no mute button. Browsers only allow sound after the visitor's first click,
  tap or key press (unless they've allowed the site to play sound), so the music starts at load
  where that's allowed and otherwise on that first interaction, joining the film at that exact
  moment (iOS silent-switch handling lives in the `<head>` script). Every interaction browsers
  accept counts, a swipe on a phone included (touch panning is off while the film plays); a
  wheel or trackpad scroll can't count. When the music can't start by itself, a small
  "Click anywhere for sound" (or "Tap…") cue shows in the top letterbox bar and leaves as soon as
  the music starts. It is not a button and the film never waits for it. Once someone has
  interacted with the site, Chrome lets later same-site navigations play sound straight away.
- Plays on every load and reload (only visitors whose system asks for reduced motion go straight
  to the page). A shared `#link` still gets the film first, then scrolls to its section.
  Replay any time from the footer or the ⌘K menu (that click already allows sound, so a replay always has music).
- Change timing or captions at the top of `intro.js` (`T` and `CAPTIONS`); the music cues follow
  the same `T`.
- **Scroll dive**: the hero is pinned for an extra 120svh. Scrolling flies the camera through the
  name into the field ("Now, let’s look inside."), then pulls back to reveal the About planet.
  Tune it in `updateDive()` in `main.js` and the `dive` block in `webgl/latent-field.js`.

## Work deck

Projects are a deck: each card pins under the nav and the next slides up over it, while the card
behind shrinks slightly and darkens, so one project holds the screen at a time. When the whole
deck fits the screen, the cards share the tallest card's height and the deck sits centred; when it
doesn't (laptops with short screens, phones), each card scrolls through and then pins by its
bottom edge. A card shows the name, one line, its numbers, links and the live panel; **Read the
model card** opens the full write-up in a sheet. Clicking the edge of a card in the deck brings it
back, keyboard focus brings a covered card forward, and the nav, ⌘K menu and `#work-<id>` links
land on the right card. Tune the feel with `--peek`, `--dwell`, `--stack-t` and `--stack-b` on
`.cards` in `sections.css`.

## Edit content

Everything you'd want to change lives in **`assets/js/data/content.js`**: profile links, the two
lenses, the bio, projects (task, approach, results, limits, links), archive, research questions,
skills, experience checkpoints, credentials and the knowledge base behind "Ask my portfolio".

- **Résumé button**: drop your PDF at `assets/docs/resume.pdf` and set `profile.resume` to
  `'assets/docs/resume.pdf'`. The button appears in About, Contact and the ⌘K menu.
- **New project**: add an object to `projects` and its id to both `lenses.ai.order` and
  `lenses.ds.order`. Set `specimen` to one of the existing panels or leave it out.
- **Ask my portfolio**: add passages to `knowledge` (`t` title, `go` section id, `k` keywords,
  `x` the answer in first person). Retrieval is BM25; answers only come from these passages.

## Structure

```
index.html                    page skeleton and static copy
assets/
  css/
    base.css                  design tokens, fonts, buttons, nav, footer
    intro.css                 opening sequence, hero reveal stagger
    typography.css            the type system (loaded last)
    sections.css              hero, about, work, research, skills, experience, credentials, ask, contact
    components.css            interactive panels, command menu, lightbox, toast
  js/
    main.js                   boot: smooth scroll, lens, section → field stage, components
    data/content.js           all words and numbers
    core/util.js              helpers, magma colormap, clipboard, storage
    webgl/
      shaders.js              GLSL: diffusion noise, cursor heat, magma colouring
      shapes.js               point sets: name, latent planet, loss landscape, ORBITUNE limaçons, galaxy
      latent-field.js         WebGL2 renderer; shapes follow layout anchors as you scroll
    components/
      attention.js            self-attention over the bio
      portrait.js             photo / illustration lens
      cards.js                project cards, lazy specimen mounting, lens re-ordering
      stack.js                the pinned deck: where each card pins, depth, focus handling
      model-card.js           the full model card sheet (task, approach, limits, stack)
      orbit-audio.js          ORBITUNE v1/v2/v3 in Web Audio with HRTF panning
      specimens.js            RetailIQ leakage, price-feature extractor, IRT, CONTRA flow, scrap
      embedding.js            3D skills space with kNN and query
      training-log.js         experience as a learning curve
      credentials.js          leaderboard, badges, certificate lightbox
      ask.js                  BM25 retrieval chat with a retrieval trace
      intro.js                opening sequence, captions, synthesised score
      palette.js              ⌘K / Ctrl K command menu
  img/                        portraits, badges, certificate previews, favicon, og image
  fonts/                      Unbounded, Manrope, JetBrains Mono, STIX Two Text (woff2, SIL OFL)
vendor/lenis.js              smooth scrolling (the only dependency)
```

## Design rules

- True black and Apple greys for everything structural.
- Colour only ever encodes data, always through the magma colormap: diffusion noise, attention
  weight, score, proximity.
- Type is the Google Fonts set, bundled in `assets/fonts` so it loads everywhere (offline, behind
  blockers, any host): **Unbounded** for display (hero line, chapter titles, project
  names, captions, big numbers), **Manrope** for reading, **JetBrains Mono** for code and values,
  **STIX Two Text** italic for the ORBITUNE equation. All rules live in `assets/css/typography.css`;
  the `@font-face` rules sit at its top. To try another pairing, swap the files and those rules, then the `--display`,
  `--sans` and `--mono` variables in `base.css`. The particle name uses the display face too
  (`latent-field.js` and `shapes.js`).
- Motion answers the visitor (cursor, scroll, clicks). The one unprompted moment is the opening sequence.
- `prefers-reduced-motion` turns off smooth scroll, the denoise intro and auto-rotation.
- If WebGL2 is unavailable the hero falls back to typeset text.
