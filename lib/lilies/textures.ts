import * as THREE from "three";
import { LilyColorPalette } from "./config";

/** Deterministic PRNG for procedural botanical details */
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export interface PetalTextureSet {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

export interface LeafTextureSet {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

/**
 * Generates procedural botanical petal diffuse and bump textures
 * with throat-to-edge gradients, curved veins, midrib flush, and natural speckles.
 * UV convention (Three.js flipY = true): v=0 is bottom (petal base), v=1 is top (petal tip).
 */
export function createPetalTextures(
  palette: LilyColorPalette,
  seed: number
): PetalTextureSet {
  const size = 512;
  const rand = createSeededRandom(seed);

  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext("2d")!;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext("2d")!;

  // 1. Base longitudinal gradient from throat (v=0 -> y=size) to tip (v=1 -> y=0)
  const baseGrad = ctx.createLinearGradient(0, size, 0, 0);
  baseGrad.addColorStop(0.0, palette.throatColor);
  baseGrad.addColorStop(0.16, palette.primaryColor);
  baseGrad.addColorStop(0.72, palette.primaryColor);
  baseGrad.addColorStop(0.95, palette.edgeColor);
  baseGrad.addColorStop(1.0, palette.edgeColor);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // 2. Soft lateral margin lightening (gives Stargazer/Oriental lilies their delicate edged glow)
  const edgeGrad = ctx.createLinearGradient(0, 0, size, 0);
  edgeGrad.addColorStop(0.0, palette.edgeColor);
  edgeGrad.addColorStop(0.14, "rgba(255,255,255,0)");
  edgeGrad.addColorStop(0.5, "rgba(255,255,255,0)");
  edgeGrad.addColorStop(0.86, "rgba(255,255,255,0)");
  edgeGrad.addColorStop(1.0, palette.edgeColor);
  ctx.save();
  ctx.globalAlpha = 0.65;
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, size, size);
  ctx.restore();

  // 3. Central midrib flush (richer/warmer tone radiating along center)
  const midribGrad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.62,
    size * 0.02,
    size * 0.5,
    size * 0.55,
    size * 0.38
  );
  midribGrad.addColorStop(0.0, palette.midribColor);
  midribGrad.addColorStop(0.45, palette.midribColor);
  midribGrad.addColorStop(1.0, "rgba(0,0,0,0)");
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = midribGrad;
  ctx.fillRect(0, 0, size, size);
  ctx.restore();

  // Re-assert subtle chartreuse/deep nectar throat at very base
  const throatGrad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.98,
    size * 0.01,
    size * 0.5,
    size * 0.92,
    size * 0.25
  );
  throatGrad.addColorStop(0.0, palette.throatColor);
  throatGrad.addColorStop(0.5, palette.throatColor);
  throatGrad.addColorStop(1.0, "rgba(0,0,0,0)");
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = throatGrad;
  ctx.fillRect(0, 0, size, size);
  ctx.restore();

  // Bump base
  bCtx.fillStyle = "rgb(128, 128, 128)";
  bCtx.fillRect(0, 0, size, size);

  // 4. Fine longitudinal botanical veins on both diffuse and bump
  const veinCount = 26;
  for (let i = 0; i < veinCount; i++) {
    const t = (i / (veinCount - 1)) * 2 - 1; // -1 to 1 across width
    const startX = size * (0.5 + t * 0.08);
    const ctrlX = size * (0.5 + t * 0.44);
    const endX = size * (0.5 + t * 0.16);

    ctx.beginPath();
    ctx.moveTo(startX, size);
    ctx.quadraticCurveTo(ctrlX, size * 0.48, endX, 0);
    ctx.strokeStyle =
      Math.abs(t) < 0.12 ? palette.midribColor : palette.edgeColor;
    ctx.globalAlpha = 0.08 + rand() * 0.08;
    ctx.lineWidth = Math.abs(t) < 0.1 ? 3.0 : 1.3;
    ctx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(startX, size);
    bCtx.quadraticCurveTo(ctrlX, size * 0.48, endX, 0);
    bCtx.strokeStyle = "rgba(185, 185, 185, 0.28)";
    bCtx.lineWidth = Math.abs(t) < 0.1 ? 3.5 : 1.5;
    bCtx.stroke();
  }
  ctx.globalAlpha = 1.0;

  // Central midrib groove highlight on bump
  const midBump = bCtx.createLinearGradient(size * 0.44, 0, size * 0.56, 0);
  midBump.addColorStop(0.0, "rgba(128,128,128,0)");
  midBump.addColorStop(0.5, "rgba(215,215,215,0.45)");
  midBump.addColorStop(1.0, "rgba(128,128,128,0)");
  bCtx.fillStyle = midBump;
  bCtx.fillRect(size * 0.44, size * 0.12, size * 0.12, size * 0.88);

  // 5. Natural lily speckles & raised papillae near lower-middle throat
  const speckleCount = Math.round(52 * palette.speckleIntensity + 14);
  for (let i = 0; i < speckleCount; i++) {
    // Concentrate around v in [0.15, 0.58] -> y in [0.42*size, 0.85*size]
    const vPos = 0.15 + Math.pow(rand(), 1.2) * 0.46;
    const y = (1 - vPos) * size;
    // Gaussian-like spread around center u = 0.5
    const spread = (rand() + rand() - 1) * 0.24;
    const x = (0.5 + spread) * size;

    const distFromCenter = Math.abs(spread) / 0.24;
    const rx = (2.2 + rand() * 4.2) * (1 - distFromCenter * 0.45);
    const ry = rx * (1.3 + rand() * 0.7); // slightly elongated along petal axis
    const angle = spread * 0.45 + (rand() - 0.5) * 0.2;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.globalAlpha =
      palette.speckleIntensity * (0.45 + rand() * 0.45) * (1 - distFromCenter * 0.35);
    ctx.fillStyle = palette.speckleColor;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Raised papilla bump under each speckle
    bCtx.save();
    bCtx.translate(x, y);
    bCtx.rotate(angle);
    bCtx.fillStyle = `rgba(235, 235, 235, ${0.42 * palette.speckleIntensity})`;
    bCtx.beginPath();
    bCtx.ellipse(0, 0, rx * 1.15, ry * 1.15, 0, 0, Math.PI * 2);
    bCtx.fill();
    bCtx.restore();
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 4;

  return { colorMap, bumpMap };
}

/**
 * Generates procedural botanical lily leaf textures (deep emerald green + midrib + parallel veins).
 */
export function createLeafTextures(): LeafTextureSet {
  const size = 256;
  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext("2d")!;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext("2d")!;

  // Rich green longitudinal gradient (darker base, luminous mid-blade, slightly lighter tip)
  const grad = ctx.createLinearGradient(0, size, 0, 0);
  grad.addColorStop(0.0, "#163826");
  grad.addColorStop(0.25, "#1f5236");
  grad.addColorStop(0.75, "#2b6b45");
  grad.addColorStop(1.0, "#388052");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  bCtx.fillStyle = "rgb(128, 128, 128)";
  bCtx.fillRect(0, 0, size, size);

  // Parallel monocot lily leaf veins
  const veins = 14;
  for (let i = 0; i < veins; i++) {
    const t = (i / (veins - 1)) * 2 - 1;
    const sx = size * (0.5 + t * 0.1);
    const cx = size * (0.5 + t * 0.45);
    const ex = size * 0.5;

    ctx.beginPath();
    ctx.moveTo(sx, size);
    ctx.quadraticCurveTo(cx, size * 0.5, ex, 0);
    ctx.strokeStyle = Math.abs(t) < 0.09 ? "#5ba36d" : "#3a7d50";
    ctx.globalAlpha = Math.abs(t) < 0.09 ? 0.55 : 0.25;
    ctx.lineWidth = Math.abs(t) < 0.09 ? 2.5 : 1.1;
    ctx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(sx, size);
    bCtx.quadraticCurveTo(cx, size * 0.5, ex, 0);
    bCtx.strokeStyle = "rgba(180,180,180,0.35)";
    bCtx.lineWidth = Math.abs(t) < 0.09 ? 3.0 : 1.2;
    bCtx.stroke();
  }
  ctx.globalAlpha = 1.0;

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 4;

  return { colorMap, bumpMap };
}

/**
 * Generates a soft circular radial glow sprite for starfield and floating pollen sparkles.
 */
export function createGlowParticleTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    0,
    size / 2,
    size / 2,
    size / 2
  );
  grad.addColorStop(0.0, "rgba(255, 255, 255, 1.0)");
  grad.addColorStop(0.22, "rgba(255, 252, 235, 0.85)");
  grad.addColorStop(0.5, "rgba(255, 235, 190, 0.28)");
  grad.addColorStop(1.0, "rgba(255, 235, 190, 0.0)");

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
