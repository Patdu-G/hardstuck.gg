# hardstuck.gg

**Live site: https://patdu-g.github.io/hardstuck.gg/**

Type who you're up against, and see what they do. A League of Legends champion browser with every
champion's abilities, stats and tips, and every skin as splash art or a 3D model.

- **Champion data and art:** live from Riot's [Data Dragon](https://developer.riotgames.com/docs/lol#data-dragon), so it follows each patch. No API key.
- **3D models:** [Khada](https://modelviewer.lol)'s embed, loaded only when you press "3D model".
- **Built with:** HTML, CSS, JavaScript and Bootstrap 5.3. No build step.

## Run it
```
python -m http.server 8791
```
Run that in this folder, then open http://localhost:8791/.

## Pages
| URL | Page |
|---|---|
| `#/` | Search by name, or pick a role |
| `#/champions?role=Mage&diff=high&sort=diff-desc&q=ah` | Roster with filters (all optional, shareable) |
| `#/champion/Ahri?skin=1` | Champion, optionally with a skin picked |

Keyboard: `/` jumps to search; arrow keys move between abilities.

## Files
- `index.html`: header, search dialog, footer
- `css/tokens.css`: generated type and spacing scales (don't hand-edit)
- `css/app.css`: colors and components
- `js/app.js`: data, routes and pages
- `DESIGN.md`: design direction and decisions

## Protected content
<!-- PROTECTED: keep the Riot Games disclaimer in the footer (Riot's fan-project policy). -->
The footer notice must stay, word for word:

hardstuck.gg was created under Riot Games' "Legal Jibber Jabber" policy using assets owned by Riot Games.
Riot Games does not endorse or sponsor this project.
