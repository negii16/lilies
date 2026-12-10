import * as THREE from "three";
import { BouquetConfig } from "./config";
import { createGlowParticleTexture, createSeededRandom } from "./textures";

export interface ParticleSystems {
  group: THREE.Group;
  starMaterial: THREE.PointsMaterial;
  pollenMaterial: THREE.PointsMaterial;
  update: (elapsedSec: number) => void;
  dispose: () => void;
}

/**
 * Creates subtle deep-space background stars and delicate floating golden pollen motes.
 */
export function createMagicalParticles(config: BouquetConfig): ParticleSystems {
  const rand = createSeededRandom(config.seed + 5151);
  const group = new THREE.Group();
  const spriteTex = createGlowParticleTexture();

  // 1. Background starfield (subtle, romantic, depth-layered)
  const starCount = config.particles.starCount;
  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);

  const starPalette = [
    new THREE.Color("#ffffff"),
    new THREE.Color("#dce8ff"),
    new THREE.Color("#fff3d6"),
    new THREE.Color("#ffdce8"),
  ];

  for (let i = 0; i < starCount; i++) {
    const i3 = i * 3;
    const z = -5.5 - rand() * 24;
    const spread = Math.abs(z) * 0.95;
    starPositions[i3] = (rand() - 0.5) * 2.2 * spread;
    starPositions[i3 + 1] = 1.4 + (rand() - 0.5) * 1.8 * spread;
    starPositions[i3 + 2] = z;

    const c = starPalette[Math.floor(rand() * starPalette.length)];
    const brightness = 0.3 + rand() * 0.7;
    starColors[i3] = c.r * brightness;
    starColors[i3 + 1] = c.g * brightness;
    starColors[i3 + 2] = c.b * brightness;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute("color", new THREE.BufferAttribute(starColors, 3));

  const starMaterial = new THREE.PointsMaterial({
    size: 0.115,
    map: spriteTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });

  const starPoints = new THREE.Points(starGeo, starMaterial);
  group.add(starPoints);

  // 2. Floating luminous pollen motes drifting delicately around the lilies
  const pollenCount = config.particles.pollenCount;
  const pollenPositions = new Float32Array(pollenCount * 3);
  const pollenBase = new Float32Array(pollenCount * 3);
  const pollenColors = new Float32Array(pollenCount * 3);
  const pollenPhases = new Float32Array(pollenCount);

  const motePalette = [
    new THREE.Color("#ffe49e"),
    new THREE.Color("#ffd1dc"),
    new THREE.Color("#fff4d6"),
    new THREE.Color("#ffbe6b"),
  ];

  for (let i = 0; i < pollenCount; i++) {
    const i3 = i * 3;
    const angle = rand() * Math.PI * 2;
    const radius = 0.3 + Math.pow(rand(), 0.7) * 1.95;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius * 0.78;
    const y = -0.15 + rand() * 3.75;

    pollenPositions[i3] = x;
    pollenPositions[i3 + 1] = y;
    pollenPositions[i3 + 2] = z;

    pollenBase[i3] = x;
    pollenBase[i3 + 1] = y;
    pollenBase[i3 + 2] = z;

    pollenPhases[i] = rand() * Math.PI * 2;

    const c = motePalette[Math.floor(rand() * motePalette.length)];
    const bright = 0.55 + rand() * 0.45;
    pollenColors[i3] = c.r * bright;
    pollenColors[i3 + 1] = c.g * bright;
    pollenColors[i3 + 2] = c.b * bright;
  }

  const pollenGeo = new THREE.BufferGeometry();
  pollenGeo.setAttribute(
    "position",
    new THREE.BufferAttribute(pollenPositions, 3)
  );
  pollenGeo.setAttribute("color", new THREE.BufferAttribute(pollenColors, 3));

  const pollenMaterial = new THREE.PointsMaterial({
    size: 0.085,
    map: spriteTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });

  const pollenPoints = new THREE.Points(pollenGeo, pollenMaterial);
  group.add(pollenPoints);

  return {
    group,
    starMaterial,
    pollenMaterial,
    update: (elapsedSec: number) => {
      // Very gentle starfield shimmer rotation
      starPoints.rotation.y = Math.sin(elapsedSec * 0.04) * 0.018;

      const posAttr = pollenGeo.getAttribute(
        "position"
      ) as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < pollenCount; i++) {
        const i3 = i * 3;
        const p = pollenPhases[i];
        arr[i3] = pollenBase[i3] + Math.sin(elapsedSec * 0.35 + p) * 0.12;
        arr[i3 + 1] =
          pollenBase[i3 + 1] + Math.sin(elapsedSec * 0.28 + p * 1.4) * 0.14;
        arr[i3 + 2] =
          pollenBase[i3 + 2] + Math.cos(elapsedSec * 0.31 + p * 0.8) * 0.1;
      }
      posAttr.needsUpdate = true;
    },
    dispose: () => {
      spriteTex.dispose();
      starGeo.dispose();
      starMaterial.dispose();
      pollenGeo.dispose();
      pollenMaterial.dispose();
    },
  };
}
