# yavkrit.github.io

My portfolio: **https://yavkrit.github.io**

Experience, research, projects and CV, set over a scene that is drawn live in the browser. Scrolling takes a rocket from the lawn of CSIR-CSIO in Chandigarh into space and back home again.

![The opening scene](img/share.jpg)

There is no 3D library. The sky, the rocket, the smoke and the planets are computed for every pixel as you watch. The grass, the photos and the introduction video are ordinary media files.

- **The wormhole** is a real solution of general relativity, the Ellis metric `ds² = −dt² + dl² + (b² + l²)dΩ²`. For every pixel, `js/shaders.js` follows a light ray backwards through it, up to 110 steps, to find which side of the sky it came from.
- **The camera** is a list of named shots in `js/universe.js`. Each section of the page names one, and scrolling moves between them.
- **Sharpness** is native, up to 4K. The page times its heaviest scenes once and lowers the resolution only if the graphics card needs it.
- **The laser link** in the LIME section runs the same decoder as [lime-lifi](https://github.com/Yavkrit/lime-lifi).
- It respects reduced-motion settings, and the text works without WebGL.

```
python -m http.server     # then open http://localhost:8000
```

Fonts: Aboreto, Hanken Grotesk and Martian Mono, all under the SIL Open Font License. Earth: NASA Blue Marble and Black Marble. Chandigarh: [Sentinel-2 cloudless by EOX](https://s2maps.eu) (contains modified Copernicus Sentinel data 2016), CC BY 4.0, and © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, ODbL. Milky Way: [ESO/S. Brunier](https://www.eso.org/public/images/eso0932a/), CC BY 4.0. Galaxy and nebula: NASA, ESA and Hubble, CC BY 4.0. Cosmic Cliffs: NASA, ESA, CSA, STScI, CC BY 4.0. Planets, Sun and clouds: [Solar System Scope](https://www.solarsystemscope.com/textures/), CC BY 4.0. All resized and recompressed. Code: MIT. Photos of me are not covered by that licence.

When publishing a change, raise the `?v=` number in `index.html`, `js/main.js` and `js/universe.js` together, so that nobody gets a new page with old scripts.
