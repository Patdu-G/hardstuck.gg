# Design: hardstuck.gg

A League of Legends champion browser. Redesigned 2026-12-24 as a mix of three directions the user liked.

## Tasks
Visitor: a player in champ select or loading, checking an enemy fast (confirmed by the user).
1. Know the name: search, then read the kit and "Playing against" tips. 2. Know only the role: narrow the roster. 3. Look at skins, as art or in 3D.

## Direction
- **Home:** "Who are you up against?" with a plain, large search field, then six tall role cards filling the screen. No single or random champion. Cards widen on hover to show more of the picture; they never zoom.
- **All champions:** full window width, faces in an even grid, preview panel flush to the right edge.
- **Champion:** one screen. Kit and counter tips on the left, the whole splash art uncovered on the right, skins and the 3D switch under it. Never crop the art to a strip or put text over the character.
- **Footer:** Amumu and "Still hardstuck?", links, one small Riot notice.
- Champion art supplies the color; the UI doesn't compete.

## Type
Archivo only (variable width and weight). Names: 900, width 80%, tracking -.03em. Headings: 850, width 88%. Body: 17px/1.55.

## Color
| Role | Token | Value |
|---|---|---|
| Text, dark surfaces | --ink | #0d1a2b |
| Secondary text on light | --ink-2 | #33455a |
| Page | --ground | #d5dde1 |
| Ability panel | --panel | #f4f7f8 |
| Quiet buttons | --chip | #bccad1 |
| Control outlines | --line-strong | #56687a |
| Main action, key letters, focus on dark | --sun | #ffd021 |

Yellow only appears on or with ink, never as text on the light page. Dark sections carry `.on-dark`, which switches the focus ring to yellow.

## Shape and layout
Radius 6-8px, no shadows except the key caps' solid base. Checked at 375 / 768 / 1024 / 1280 / 1528x773 (the user's real window) / 1920.
No labels above headings, no cards inside cards.

## 3D models
Khada's official free embed (https://modelviewer.lol/embed-a-model); model ids are Riot skin ids.
- Loads only when the visitor asks (speed, privacy, one WebGL context).
- Never cover or hide Khada's watermark or bottom bar (their terms). Khada can change or stop the embed; splash art stays the default.
- Don't download or host the models.

## Protected content
- The "Legal Jibber Jabber" notice in the footer, word for word (fan-project policy). No Riot logos.
- Free, no ads or donations: Riot's policy is for noncommercial projects.

## Decisions log
- 2026-12-21 Rebuilt from a school project; Data Dragon data, no API key, static hosting. Chroma entries (`parentSkin`) are filtered out: no splash art.
- 2026-12-24 Replaced the dark teal design (Space Grotesk + Inter, near-black, one bright accent): it looked like many other sites.
- 2026-12-24 Dropped pages in the roster: all champions on one page, images lazy-loaded.
- 2026-12-24 Dropped the burgundy of the "loading screen" sketch so the site has one palette.
- 2026-12-24 Fixed the home page sometimes staying on the loading state after a fast reload.
- 2026-12-24 After an independent design review: shorter champion header so abilities show on arrival, "View in 3D" is secondary there, no kit or button when a typed name matches nothing, roles peek onto the first home screen, the back link keeps the roster filters.
- 2026-12-24 User feedback on v2: art was cropped to a strip, the roster wasted space, no randomized champion on the front page, footer too much legal text, unbalanced and plain. Reworked all four; the giant typed-name search is rejected because nobody could tell it was a search box.
- 2026-12-24 Second design review: search knows nicknames (`NICK` in app.js), champions without Riot counter tips show ability cooldowns instead, the splash stays visible while a 3D model loads, previous/next skin buttons.
