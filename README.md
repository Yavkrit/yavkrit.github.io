# yavkrit.github.io

My site: **https://yavkrit.github.io**

You start on a small rocky world beside a wormhole. Scrolling flies the camera through it, past a star, a planet-forming disc, a pulsar and a galaxy, and home to Chandigarh.

![The opening scene](img/share.jpg)

There is no video and no 3D library. Everything in the sky is computed in the browser.

- **The wormhole** is a real solution of general relativity, the Ellis metric `ds² = −dt² + dl² + (b² + l²)dΩ²`. For every pixel, `js/shaders.js` follows a light ray backwards through it, up to 110 steps, to find which of two skies it came from.
- **The camera** is a list of named shots in `js/universe.js`. Each section of the page names one, and scrolling moves between them.
- **Resolution adapts** to the graphics card to keep motion smooth.
- **The laser link** in the LIME section runs the same decoder as [lime-lifi](https://github.com/Yavkrit/lime-lifi).
- It respects reduced-motion settings, and the text works without WebGL.

```
python -m http.server     # then open http://localhost:8000
```

Fonts: Aboreto, Hanken Grotesk and Martian Mono, all under the SIL Open Font License. Earth textures: NASA, by way of three.js. Code: MIT. Photos of me are not covered by that licence.
