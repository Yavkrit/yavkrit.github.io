# yavkrit.github.io

My portfolio: **https://yavkrit.github.io**

Experience, research, projects and CV, set over a scene that is drawn live in the browser. Scrolling takes a rocket from a field in India into space and back home again.

![The opening scene](img/share.jpg)

There is no 3D library. The sky, the rocket, the smoke and the planets are computed for every pixel as you watch. The grass, the photos and the introduction video are ordinary media files.

- **The wormhole** is a real solution of general relativity, the Ellis metric `ds² = −dt² + dl² + (b² + l²)dΩ²`. For every pixel, `js/shaders.js` follows a light ray backwards through it, up to 110 steps, to find which of two skies it came from.
- **The camera** is a list of named shots in `js/universe.js`. Each section of the page names one, and scrolling moves between them.
- **The black hole** button adds a point lens that you can drag. It moves each ray by θE²/θ before the scene is traced, so it bends whatever is behind it.
- **Sharpness** is native, up to 4K. The page times its heaviest scenes once and lowers the resolution only if the graphics card needs it.
- **The laser link** in the LIME section runs the same decoder as [lime-lifi](https://github.com/Yavkrit/lime-lifi).
- It respects reduced-motion settings, and the text works without WebGL.

```
python -m http.server     # then open http://localhost:8000
```

Fonts: Aboreto, Hanken Grotesk and Martian Mono, all under the SIL Open Font License. Earth maps: [Solar System Scope](https://www.solarsystemscope.com/textures/), CC BY 4.0, resized and recompressed, and NASA by way of three.js. Code: MIT. Photos of me are not covered by that licence.

When publishing a change, raise the `?v=` number in `index.html`, `js/main.js` and `js/universe.js` together, so that nobody gets a new page with old scripts.
