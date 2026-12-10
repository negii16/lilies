import * as THREE from "three";

export interface TepalDimensions {
  length: number;
  maxWidth: number;
  isInner: boolean;
}

/**
 * Evaluates a point on a lily tepal in one of 3 botanical morph states:
 * state = 0: Closed bud (tightly cupped around +Y axis)
 * state = 1: Mid-bloom chalice (flaring outward ~50 deg)
 * state = 2: Fully bloomed lily (wide open with graceful recurved tip & ruffled edges)
 */
function sampleTepalPoint(
  u: number,
  v: number,
  state: 0 | 1 | 2,
  dims: TepalDimensions
): THREE.Vector3 {
  const s = (u - 0.5) * 2; // -1 (left edge) to +1 (right edge)
  const absS = Math.abs(s);

  // Botanical lance-ovate petal silhouette width profile
  const belly = Math.sin(Math.pow(v, 0.72) * Math.PI);
  const taper = 1 - Math.pow(v, 4.2);
  const rawWidth = dims.maxWidth * belly * (0.9 + 0.14 * Math.sin(v * Math.PI));
  const halfWidth = Math.max(0.008 * (1 - v * 0.7), rawWidth * 0.5 * taper);

  // Gentle edge ruffling along the margins (stronger on inner petals)
  const ruffleAmp = (dims.isInner ? 0.013 : 0.007) * Math.sin(v * Math.PI);
  const ruffle =
    ruffleAmp *
    Math.sin(v * Math.PI * 7.5 + (dims.isInner ? 0.5 : 0)) *
    Math.pow(absS, 1.6);

  if (state === 0) {
    // STATE 0: Closed lily bud tepal wrapping cleanly around central +Y axis
    const budLen = dims.length * 0.94;
    const baseR = dims.isInner ? 0.02 : 0.027;
    const peakR = dims.isInner ? 0.068 : 0.084;
    const budProfile = Math.sin(Math.pow(v, 0.68) * Math.PI);
    const radius =
      baseR * (1 - v) + peakR * budProfile * (1 - 0.85 * Math.pow(v, 2.5)) + 0.004;

    // Arc angle covered by each tepal around the bud circumference
    const arcHalf = (dims.isInner ? 0.52 : 0.56) * (0.4 + 0.6 * budProfile) * (1 - 0.7 * Math.pow(v, 3));
    const theta = s * arcHalf;

    const x = radius * Math.sin(theta);
    const z = radius * Math.cos(theta);
    const y = v * budLen;
    return new THREE.Vector3(x, y, z);
  }

  // Spine angle progression from vertical (+Y) toward outward (+Z) and recurved back
  // Integrate spine curve numerically in tiny steps or smooth analytical curve:
  const steps = 12;
  let sy = 0;
  let sz = 0;
  const ds = (dims.length * v) / steps;

  for (let i = 0; i < steps; i++) {
    const tv = ((i + 0.5) / steps) * v;
    let angle: number;
    if (state === 1) {
      // Mid-open chalice: 22 deg at base -> 72 deg at tip
      const startDeg = dims.isInner ? 20 : 28;
      const endDeg = dims.isInner ? 62 : 76;
      angle = THREE.MathUtils.degToRad(
        THREE.MathUtils.lerp(startDeg, endDeg, Math.pow(tv, 0.85))
      );
    } else {
      // Full bloom: flares smoothly outward, then recurves backward at tip
      const startDeg = dims.isInner ? 26 : 34;
      const midDeg = dims.isInner ? 76 : 86;
      const tipDeg = dims.isInner ? 128 : 142;
      if (tv < 0.52) {
        const k = tv / 0.52;
        angle = THREE.MathUtils.degToRad(
          THREE.MathUtils.lerp(startDeg, midDeg, Math.sin((k * Math.PI) / 2))
        );
      } else {
        const k = (tv - 0.52) / 0.48;
        angle = THREE.MathUtils.degToRad(
          THREE.MathUtils.lerp(midDeg, tipDeg, Math.pow(k, 1.35))
        );
      }
    }
    sy += Math.cos(angle) * ds;
    sz += Math.sin(angle) * ds;
  }

  // Evaluate local spine tangent to orient cross-section normal cleanly
  const tipAngle =
    state === 1
      ? THREE.MathUtils.degToRad(
          THREE.MathUtils.lerp(
            dims.isInner ? 20 : 28,
            dims.isInner ? 62 : 76,
            Math.pow(v, 0.85)
          )
        )
      : v < 0.52
        ? THREE.MathUtils.degToRad(
            THREE.MathUtils.lerp(
              dims.isInner ? 26 : 34,
              dims.isInner ? 76 : 86,
              Math.sin(((v / 0.52) * Math.PI) / 2)
            )
          )
        : THREE.MathUtils.degToRad(
            THREE.MathUtils.lerp(
              dims.isInner ? 76 : 86,
              dims.isInner ? 128 : 142,
              Math.pow((v - 0.52) / 0.48, 1.35)
            )
          );

  // Normal perpendicular to spine (pointing inward/upward toward flower center)
  const ny = Math.sin(tipAngle);
  const nz = -Math.cos(tipAngle);

  // Cross-section cupping: concave near base, gently convex (reflexed edges) in bloom
  const cupCurve =
    state === 1
      ? 0.026 * (1 - s * s) * Math.sin(v * Math.PI)
      : -0.022 * s * s * Math.sin(v * Math.PI) +
        0.012 * (1 - v) * (1 - s * s);

  // Subtle central midrib crease
  const midribRidge = -0.008 * Math.exp(-s * s * 22) * (1 - v * 0.6);

  const offsetNormal = cupCurve + midribRidge + (state === 2 ? ruffle : ruffle * 0.4);
  const widthScale = state === 1 ? 0.88 : 1.0;

  const x = s * halfWidth * widthScale;
  const y = sy + ny * offsetNormal;
  const z = sz + nz * offsetNormal;

  return new THREE.Vector3(x, y, z);
}

/**
 * Builds a single BufferGeometry for a lily tepal (outer sepal or inner petal)
 * with GPU Morph Targets for smooth 3D unfolding from closed bud -> chalice -> recurved bloom.
 */
export function createTepalGeometry(isInner: boolean): THREE.BufferGeometry {
  const segU = 18;
  const segV = 28;
  const dims: TepalDimensions = {
    length: isInner ? 0.56 : 0.58,
    maxWidth: isInner ? 0.215 : 0.168,
    isInner,
  };

  const buildPositionsForState = (state: 0 | 1 | 2): Float32Array => {
    const arr = new Float32Array((segU + 1) * (segV + 1) * 3);
    let idx = 0;
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const p = sampleTepalPoint(u, v, state, dims);
        arr[idx++] = p.x;
        arr[idx++] = p.y;
        arr[idx++] = p.z;
      }
    }
    return arr;
  };

  const uvs = new Float32Array((segU + 1) * (segV + 1) * 2);
  let uvIdx = 0;
  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      uvs[uvIdx++] = u;
      uvs[uvIdx++] = v;
    }
  }

  const indices: number[] = [];
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = (iv + 1) * (segU + 1) + iu;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const computeNormalsForPositions = (pos: Float32Array): Float32Array => {
    const temp = new THREE.BufferGeometry();
    temp.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    temp.setIndex(indices);
    temp.computeVertexNormals();
    const norm = temp.getAttribute("normal").array as Float32Array;
    const copy = new Float32Array(norm);
    temp.dispose();
    return copy;
  };

  const pos0 = buildPositionsForState(0);
  const pos1 = buildPositionsForState(1);
  const pos2 = buildPositionsForState(2);

  const norm0 = computeNormalsForPositions(pos0);
  const norm1 = computeNormalsForPositions(pos1);
  const norm2 = computeNormalsForPositions(pos2);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(pos0, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(norm0, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);

  geometry.morphTargetsRelative = false;
  geometry.morphAttributes.position = [
    new THREE.BufferAttribute(pos1, 3),
    new THREE.BufferAttribute(pos2, 3),
  ];
  geometry.morphAttributes.normal = [
    new THREE.BufferAttribute(norm1, 3),
    new THREE.BufferAttribute(norm2, 3),
  ];

  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * Sets quadratic Bezier morph weights across closed (0) -> mid-chalice (0.5) -> recurved bloom (1).
 */
export function setTepalOpenAmount(mesh: THREE.Mesh, openAmount: number): void {
  const u = THREE.MathUtils.clamp(openAmount, 0, 1);
  if (!mesh.morphTargetInfluences) return;
  mesh.morphTargetInfluences[0] = 2 * (1 - u) * u;
  mesh.morphTargetInfluences[1] = u * u;
}

/**
 * Builds a gracefully arched lanceolate lily leaf geometry.
 */
export function createLeafGeometry(): THREE.BufferGeometry {
  const segU = 10;
  const segV = 20;
  const length = 0.62;
  const maxWidth = 0.125;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const sCurveArch = Math.sin(v * Math.PI * 0.72) * 0.14;
    const droop = -Math.pow(v, 2.2) * 0.16;
    const spineY = sCurveArch + droop;
    const spineZ = v * length * 0.92;

    const widthProfile =
      Math.sin(Math.pow(v, 0.65) * Math.PI) * (1 - 0.18 * v);
    const halfW = Math.max(0.004 * (1 - v), maxWidth * 0.5 * widthProfile);

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const s = (u - 0.5) * 2;
      const x = s * halfW;
      // V-fold trough along the midrib for crisp specular catch
      const vFold = Math.abs(s) * 0.015 * Math.sin(v * Math.PI);
      const y = spineY + vFold;
      const z = spineZ;

      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = (iv + 1) * (segU + 1) + iu;
      const d = c + 1;
      indices.push(a, d, b);
      indices.push(a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a slender curved lily stamen filament geometry extending along +Y and flaring outward (+Z).
 */
export function createFilamentGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0.008),
    new THREE.Vector3(0, 0.12, 0.02),
    new THREE.Vector3(0, 0.25, 0.055),
    new THREE.Vector3(0, 0.34, 0.105),
  ]);
  return new THREE.TubeGeometry(curve, 14, 0.0055, 6, false);
}

/**
 * Creates a versatile T-shaped pollen-coated lily anther geometry.
 */
export function createAntherGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CapsuleGeometry(0.012, 0.055, 5, 10);
  geo.rotateZ(Math.PI / 2);
  geo.scale(1.0, 0.72, 0.85);
  return geo;
}

/**
 * Creates the central pistil style geometry.
 */
export function createPistilStyleGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.14, 0.004),
    new THREE.Vector3(0, 0.28, 0.018),
    new THREE.Vector3(0, 0.39, 0.042),
  ]);
  return new THREE.TubeGeometry(curve, 14, 0.008, 7, false);
}
