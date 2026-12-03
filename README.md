# Just Indian Things

A browser-based 3D endless runner inspired by Subway Surfers / Temple Run, set in a stylized Mumbai street chase.

## Run

Because the game loads Three.js as an ES module, serve the folder over HTTP instead of opening `index.html` directly.

From this folder:

```bash
python -m http.server 5173
```

Then open:

- http://localhost:5173

## Controls

- **Desktop**: `A/D` or `Left/Right` to change lanes, `W/Up/Space` to jump, `S/Down` to slide/duck, `Esc` to pause/resume
- **Mobile**: Swipe left/right to change lanes, swipe up to jump, swipe down to slide/duck, use Pause button

## Gameplay

- Run through 3 lanes, dodge obstacles, and collect coins.
- Obstacles include **cows, auto rickshaws, and Indian cars**.
- **Duck/slide under cows** when you see them.
- A khaki Mumbai cop chases you after the opening whistle moment.
- Hitting obstacles reduces your chase distance; collecting coins helps you recover a bit.
- Speed increases over time.

## Notes

- The opening premise is kept as a cartoonish/comic chase beat (no explicit content).
- Built with Three.js via CDN, no build step required.
