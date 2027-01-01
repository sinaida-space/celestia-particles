# CELESTIA // PARTICLES

Procedural WebGL particle & shader library with a live **Geist Pixel** + cassette-futurism control deck and zero-dependency code export.

**Live Playground:** https://sinaida-space.github.io/celestia-particles/

## Features

- **Rheoscopic Liquid-Powder Physics:** Stir suspended stardust particles with your pointer — 16 viscous trailing vortex wakes with advection, curl eddies, buoyancy billow, and smooth settling.
- **Procedural Fairy-Tale Stardust Audio:** Zero-asset Web Audio API synthesizer combining a warm breathing celestial pad, stereo shimmer reverb, and velocity-reactive crystalline chimes.
- **Pure Procedural WebGL:** Zero external libraries, zero texture assets, ~6 KB standalone ES module export.
- **Live Signal Console:** Tune fluid viscosity, vortex curl, wake radius, underwater currents, wave height, silk fold depth, particle density, grain size, bloom gain, and 4-channel chromatics in real time.
- **Instant Code Export & Download:** Copy or download a self-contained `.js` ES module or single-file `.html` bundle with your exact parameters baked in.
- **Extensible Deck Architecture:** Add new shaders by dropping a module into `shaders/` and registering it in `shaders/index.js`.

## Included Decks

| Deck | Name | Description |
| :--- | :--- | :--- |
| `DECK-01` | **Glowing Blue Flow** | Billowing 3D silk particle field with caustic tangent folds, localized aquamarine/cobalt chromatics, and pointer parallax. |

## Local Development

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080`.

## License

Licensed under the [Apache License 2.0](./LICENSE).
