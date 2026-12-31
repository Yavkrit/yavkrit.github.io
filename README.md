# yavkrit.github.io

My site: **https://yavkrit.github.io**

A film you scroll. It starts at dawn in a field in India, with a rocket on the pad. Scrolling launches it. The boosters fall away, then the first stage, then the nose opens on a capsule, and the camera goes in through its window and out the other side to a wormhole, past a star, a planet-forming disc, a pulsar and a galaxy, and back to the same field at dusk, under three parachutes. Scroll past the end and the days keep going.

Click any empty piece of sky to put a black hole there. Drag it, or change its mass.

![The opening scene](img/share.jpg)

There is no 3D library. The sky, the rocket, the smoke and the planets are computed for every pixel as you watch. The grass, the photos and the short desk animation are pictures.

- **The wormhole** is a real solution of general relativity, the Ellis metric `ds² = −dt² + dl² + (b² + l²)dΩ²`. For every pixel, `js/shaders.js` follows a light ray backwards through it, up to 110 steps, to find which of two skies it came from.
- **The camera** is a list of named shots in `js/universe.js`. Each section of the page names one, and scrolling moves between them.
- **Your black hole** is a point lens. It moves each ray by θE²/θ before the scene is traced, so it bends whatever is behind it.
- **Sharpness** is native, up to 4K. The page times its heaviest scenes once and lowers the resolution only if the graphics card needs it.
- **The laser link** in the LIME section runs the same decoder as [lime-lifi](https://github.com/Yavkrit/lime-lifi).
- It respects reduced-motion settings, and the text works without WebGL.

```
python -m http.server     # then open http://localhost:8000
```

Fonts: Aboreto, Hanken Grotesk and Martian Mono, all under the SIL Open Font License. Earth maps: [Solar System Scope](https://www.solarsystemscope.com/textures/), CC BY 4.0, resized and recompressed, and NASA by way of three.js. Code: MIT. Photos of me are not covered by that licence.

When publishing a change, raise the `?v=` number in `index.html`, `js/main.js` and `js/universe.js` together, so that nobody gets a new page with old scripts.
