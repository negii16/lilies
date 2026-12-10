# 3D Animated Bouquet of Lilies

A procedural, real-time 3D WebGL animation built with **Next.js**, **Three.js**, and **GSAP**.

## Getting Started

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

## Customization

Edit `lib/lilies/config.ts` (`DEFAULT_BOUQUET_CONFIG`) to adjust:

- `flowerCount` and `budCount`
- `colors` (petal gradients, midrib flush, speckles, anthers, and bud tints)
- `animation.speed` and stage timings
- `camera` (`fov`, `elevationDeg`, `targetHeightFraction`)
- `particles` (`starCount`, `pollenCount`)
