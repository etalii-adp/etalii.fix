# etalii · fix

A fullscreen web mockup of an operating system built around **spatial, associative layout** and **episodic recall**. Nothing is stored: every app is a convincing fake with basic interactions, and all changes live in memory until you reload.

Open it in Chrome on a large monitor, pick a person on the login screen and press **Enter** (it goes full screen).

## The story

One week in Amsterdam, Mon 14 – Sun 20 December 2026, in one shared world:

- **Sander Visser**, architect, designs the Houthaven Pavilion, a timber community building on the IJ. Personal: his daughter Lotte’s Christmas musical, his mother’s 70th in Haarlem, the Christmas tree.
- **Noor Bakker**, freelance graphic artist, makes the brochure and poster for the public consultation evening. Personal: her sister Sanne’s wedding invitation, her cat Mosterd, pottery class.

They share files (brochure, render, brochure texts), a team channel and the consultation evening, so collaboration shows up on both canvases.

## Variant 1: Mycelium

No taskbar, no window manager. Everything is a gooey blob on one infinite canvas.

| Do | What happens |
| --- | --- |
| Scroll | Semantic zoom: **life areas → clusters → things → apps → elements** |
| Double-click a blob | It morphs into a rounded app window; neighbours move aside |
| Click a line / the association rail | Travel along the association |
| Drag a blob | Move and pin it. Drop it on another blob to link them |
| Right-click a line | Remove an automatic association |
| `Alt`+`Shift`+arrows | Follow the association in that direction |
| `Alt`+`←` / `→`, mouse back/forward | Back and forward along your trail |
| `Ctrl`+`Space` (hold Ctrl, tap Space) | **Recall**: an episodic Alt+Tab, in the order you worked, grouped into moments, with people and places as cues |
| `Ctrl`+`C` / `V` | Copied text becomes a clip blob linked to its source, and to where you paste it |
| Links in web pages | Open as new page blobs next to where you came from (no tabs) |
| Zoom past a document, or **Elements** | Paragraphs, images and clips as nodes with their links, full per-element history, undo/redo scrubber, restore |
| `L` or the top pill | Re-arrange by life areas, people, places or time |
| `?` | All keys |

## Building bricks

```
src/
  bricks/
    data/      world.ts (the shared week), graph.ts (associations + episodic history), types.ts
    apps/      Writer, Mail, Teamspace (chat), Calendar, To Do, People, Places, Photos,
               web pages, Clipboard, Archform (BIM), Canvas Studio (design)
    ui/        avatars, app icons (Fluent UI icons, MIT), SVG illustrations
  variants/
    index.ts   the variant registry used by the login picker
    mycelium/  variant 1
  shell/       login + hash router (#/<variant>/<persona>)
```

Apps only talk to their shell through `AppHost` (`open`, `related`, `entities`), so a new variant is a new folder under `src/variants/` plus one entry in `src/variants/index.ts`.

## Develop

```
npm install
npm run dev      # http://localhost:5173
npm run build    # static site in dist/
```

`main` deploys to GitHub Pages through `.github/workflows/pages.yml`. The build uses relative paths and hash routing, so it also works under a sub-path such as `etalii.net/fix`.

Product names in the mockup (Writer, Teamspace, Archform, Canvas Studio …) and all people, companies and web sites are fictional.
