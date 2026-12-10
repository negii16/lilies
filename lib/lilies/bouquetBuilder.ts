import * as THREE from "three";
import { BouquetConfig, LilyColorPalette } from "./config";
import {
  createAntherGeometry,
  createFilamentGeometry,
  createLeafGeometry,
  createPistilStyleGeometry,
  createTepalGeometry,
  setTepalOpenAmount,
} from "./geometry";
import {
  createLeafTextures,
  createPetalTextures,
  createSeededRandom,
  PetalTextureSet,
} from "./textures";

export interface LeafHandle {
  mesh: THREE.Mesh;
  /** Stem curve parameter t in [0, 1] where this leaf attaches */
  attachT: number;
  targetScale: number;
}

export interface TepalHandle {
  mesh: THREE.Mesh;
  isInner: boolean;
  /** Slight per-petal asymmetry delay (seconds offset within bloom) */
  orderOffset: number;
  /** Target open amount: 1.0 for full bloom, 0.08..0.22 for accent buds */
  targetOpen: number;
}

export interface StamenHandle {
  pivot: THREE.Group;
  baseTilt: number;
  targetFlare: number;
}

export interface LilyFlowerHandle {
  id: number;
  isBudOnly: boolean;
  palette: LilyColorPalette;
  stemMesh: THREE.Mesh;
  stemGeo: THREE.TubeGeometry;
  stemTubularSegments: number;
  stemRadialSegments: number;
  stemCurve: THREE.CatmullRomCurve3;
  stemGrowthDuration: number;
  stemStartDelay: number;
  leaves: LeafHandle[];
  headGroup: THREE.Group;
  budScaleGroup: THREE.Group;
  targetHeadScale: number;
  tepalHandles: TepalHandle[];
  outerMaterial: THREE.MeshPhysicalMaterial;
  innerMaterial: THREE.MeshPhysicalMaterial;
  stamens: StamenHandle[];
  pistilGroup: THREE.Group;
  bloomStartOffset: number;
  swayPhase: number;
  swayAmp: number;
  baseHeadRot: THREE.Euler;
}

export interface BuiltBouquet {
  root: THREE.Group;
  flowers: LilyFlowerHandle[];
  collarLeaves: LeafHandle[];
  dispose: () => void;
}

interface FlowerPlacement {
  targetPos: THREE.Vector3;
  facingDir: THREE.Vector3;
  scale: number;
  isBudOnly: boolean;
  tier: "crown" | "mid" | "skirt" | "bud";
  colorIndex: number;
}

/**
 * Generates curated, balanced 3D dome placements for blooming lilies and accent buds.
 */
function generatePlacements(
  config: BouquetConfig,
  rand: () => number
): FlowerPlacement[] {
  const placements: FlowerPlacement[] = [];
  const totalBlooms = config.flowerCount;
  const totalBuds = config.budCount;
  const colorCount = config.colors.length;

  // Distribute blooming lilies across 3 natural floral tiers
  const crownCount = Math.max(2, Math.round(totalBlooms * 0.23));
  const midCount = Math.max(3, Math.round(totalBlooms * 0.42));
  const skirtCount = Math.max(1, totalBlooms - crownCount - midCount);

  // Interleaved color order for rich visual contrast across tiers
  const colorOrder = [0, 3, 1, 2, 4]; // red, yellow, pink, white, orange
  let colorCursor = 0;
  const nextColor = () => {
    const idx = colorOrder[colorCursor % colorOrder.length] % colorCount;
    colorCursor++;
    return idx;
  };

  // Tier 1: Crown (upper focal lilies)
  for (let i = 0; i < crownCount; i++) {
    const t = crownCount === 1 ? 0.5 : i / (crownCount - 1);
    const angle = THREE.MathUtils.lerp(-Math.PI * 0.38, Math.PI * 0.38, t) + (rand() - 0.5) * 0.22;
    const radius = 0.24 + rand() * 0.26;
    const x = Math.sin(angle) * radius * 1.15;
    const z = Math.cos(angle) * radius * 0.72 + (rand() - 0.5) * 0.18;
    const y = 2.48 + (1 - Math.abs(t - 0.5) * 1.2) * 0.24 + (rand() - 0.5) * 0.14;

    const facingDir = new THREE.Vector3(
      x * 0.52 + (rand() - 0.5) * 0.12,
      0.85 + rand() * 0.15,
      0.42 + z * 0.45
    ).normalize();

    placements.push({
      targetPos: new THREE.Vector3(x, y, z),
      facingDir,
      scale: 0.96 + rand() * 0.14,
      isBudOnly: false,
      tier: "crown",
      colorIndex: nextColor(),
    });
  }

  // Tier 2: Mid-dome (heart of the bouquet, lush forward-facing hemisphere)
  for (let i = 0; i < midCount; i++) {
    const frac = (i + 0.5) / midCount;
    // Arc spanning front hemisphere (-105 deg to +105 deg around +Z)
    const theta = THREE.MathUtils.lerp(-Math.PI * 0.62, Math.PI * 0.62, frac) + (rand() - 0.5) * 0.16;
    const radius = 0.62 + rand() * 0.22;
    const x = Math.sin(theta) * radius;
    const z = Math.cos(theta) * radius * 0.78 + 0.08;
    const y = 1.92 + Math.cos(theta * 0.6) * 0.18 + (rand() - 0.5) * 0.18;

    const facingDir = new THREE.Vector3(
      x * 0.72,
      0.62 + rand() * 0.18,
      Math.max(0.22, z * 0.78 + 0.36)
    ).normalize();

    placements.push({
      targetPos: new THREE.Vector3(x, y, z),
      facingDir,
      scale: 0.94 + rand() * 0.16,
      isBudOnly: false,
      tier: "mid",
      colorIndex: nextColor(),
    });
  }

  // Tier 3: Lower framing skirt (left, right, and lower front fullness)
  for (let i = 0; i < skirtCount; i++) {
    const frac = skirtCount === 1 ? 0.5 : i / (skirtCount - 1);
    const theta = THREE.MathUtils.lerp(-Math.PI * 0.7, Math.PI * 0.7, frac) + (rand() - 0.5) * 0.14;
    const radius = 0.88 + rand() * 0.2;
    const x = Math.sin(theta) * radius;
    const z = Math.cos(theta) * radius * 0.7 + 0.05;
    const y = 1.38 + (rand() - 0.5) * 0.22;

    const facingDir = new THREE.Vector3(
      x * 0.82,
      0.42 + rand() * 0.16,
      Math.max(0.18, z * 0.75 + 0.32)
    ).normalize();

    placements.push({
      targetPos: new THREE.Vector3(x, y, z),
      facingDir,
      scale: 0.88 + rand() * 0.15,
      isBudOnly: false,
      tier: "skirt",
      colorIndex: nextColor(),
    });
  }

  // Tier 4: Accent buds (botanical asymmetry peeking between and above shoulders)
  for (let i = 0; i < totalBuds; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const ring = Math.floor(i / 2);
    const x = side * (0.42 + ring * 0.44 + rand() * 0.16);
    const z = 0.12 - ring * 0.22 + (rand() - 0.5) * 0.22;
    const y = ring === 0 ? 2.66 + rand() * 0.22 : 1.72 + rand() * 0.28;

    const facingDir = new THREE.Vector3(
      x * 0.65,
      0.75 + rand() * 0.18,
      Math.max(0.15, z * 0.6 + 0.28)
    ).normalize();

    placements.push({
      targetPos: new THREE.Vector3(x, y, z),
      facingDir,
      scale: 0.72 + rand() * 0.14,
      isBudOnly: true,
      tier: "bud",
      colorIndex: nextColor(),
    });
  }

  return placements;
}

/**
 * Builds the entire 3D bouquet procedurally with shared geometries and cached palette textures.
 */
export function buildLilyBouquet(config: BouquetConfig): BuiltBouquet {
  const rand = createSeededRandom(config.seed);
  const root = new THREE.Group();
  root.name = "LilyBouquetRoot";

  // Shared geometries (disposed cleanly on unmount)
  const outerTepalGeo = createTepalGeometry(false);
  const innerTepalGeo = createTepalGeometry(true);
  const leafGeo = createLeafGeometry();
  const filamentGeo = createFilamentGeometry();
  const antherGeo = createAntherGeometry();
  const pistilStyleGeo = createPistilStyleGeometry();
  const stigmaLobeGeo = new THREE.SphereGeometry(0.015, 8, 8);
  const receptacleGeo = new THREE.CylinderGeometry(0.022, 0.014, 0.08, 10);
  receptacleGeo.translate(0, 0.02, 0);

  // Shared botanical foliage material & textures
  const leafTex = createLeafTextures();
  const stemMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#2b613d"),
    roughness: 0.58,
    metalness: 0.02,
  });

  const leafMaterial = new THREE.MeshPhysicalMaterial({
    map: leafTex.colorMap,
    bumpMap: leafTex.bumpMap,
    bumpScale: 0.012,
    roughness: 0.48,
    metalness: 0.0,
    sheen: 0.25,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color("#4f9c68"),
    side: THREE.DoubleSide,
  });

  const pistilMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#a8cf74"),
    roughness: 0.52,
    metalness: 0.0,
  });

  const stigmaMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#b5d67e"),
    roughness: 0.75,
    metalness: 0.0,
  });

  // Pre-generate procedural petal texture sets once per configured color palette
  const paletteTextures = new Map<string, PetalTextureSet>();
  config.colors.forEach((palette, idx) => {
    paletteTextures.set(
      palette.id,
      createPetalTextures(palette, config.seed + idx * 9973)
    );
  });

  const disposables: { dispose: () => void }[] = [
    outerTepalGeo,
    innerTepalGeo,
    leafGeo,
    filamentGeo,
    antherGeo,
    pistilStyleGeo,
    stigmaLobeGeo,
    receptacleGeo,
    leafTex.colorMap,
    leafTex.bumpMap,
    stemMaterial,
    leafMaterial,
    pistilMaterial,
    stigmaMaterial,
  ];
  paletteTextures.forEach((t) => {
    disposables.push(t.colorMap, t.bumpMap);
  });

  const placements = generatePlacements(config, rand);
  const flowers: LilyFlowerHandle[] = [];
  const upVec = new THREE.Vector3(0, 1, 0);
  const stemTubularSegments = 92;
  const stemRadialSegments = 8;

  placements.forEach((placement, index) => {
    const palette = config.colors[placement.colorIndex];
    const texSet = paletteTextures.get(palette.id)!;

    // 1. Create natural curved stem path from gathered bottom center through waist to flower tip
    const baseSpreadX = (rand() - 0.5) * 0.06;
    const baseSpreadZ = (rand() - 0.5) * 0.06;
    const p0 = new THREE.Vector3(baseSpreadX, -0.35, baseSpreadZ);

    // Bouquet gathered waist around y = 0.28..0.42
    const waistX = placement.targetPos.x * 0.14 + (rand() - 0.5) * 0.04;
    const waistZ = placement.targetPos.z * 0.14 + (rand() - 0.5) * 0.04;
    const p1 = new THREE.Vector3(waistX, 0.34, waistZ);

    // Mid-arch fanning gracefully outward
    const midX = placement.targetPos.x * 0.58 + (rand() - 0.5) * 0.08;
    const midZ = placement.targetPos.z * 0.58 + (rand() - 0.5) * 0.08;
    const midY = THREE.MathUtils.lerp(0.34, placement.targetPos.y, 0.54);
    const p2 = new THREE.Vector3(midX, midY, midZ);

    // Pedicel bend right below the flower receptacle
    const neckOffset = placement.facingDir.clone().multiplyScalar(-0.14);
    const p3 = placement.targetPos.clone().add(neckOffset);
    const p4 = placement.targetPos.clone();

    const stemCurve = new THREE.CatmullRomCurve3([p0, p1, p2, p3, p4]);
    const stemRadius = placement.isBudOnly ? 0.015 : 0.019;
    const stemGeo = new THREE.TubeGeometry(
      stemCurve,
      stemTubularSegments,
      stemRadius,
      stemRadialSegments,
      false
    );
    // Start hidden (drawRange 0) for Stage 1 growth animation
    stemGeo.setDrawRange(0, 0);

    const stemMesh = new THREE.Mesh(stemGeo, stemMaterial);
    stemMesh.castShadow = true;
    stemMesh.receiveShadow = true;
    root.add(stemMesh);
    disposables.push(stemGeo);

    // 2. Attach lanceolate leaves along the middle & upper stem
    const leaves: LeafHandle[] = [];
    const leafCount = placement.isBudOnly ? 3 : 4;
    const baseAzimuth = rand() * Math.PI * 2;

    for (let l = 0; l < leafCount; l++) {
      const attachT = 0.34 + (l / leafCount) * 0.44 + (rand() - 0.5) * 0.04;
      const pos = stemCurve.getPointAt(attachT);
      const tangent = stemCurve.getTangentAt(attachT).normalize();

      const leafMesh = new THREE.Mesh(leafGeo, leafMaterial);
      leafMesh.castShadow = true;
      leafMesh.receiveShadow = true;
      leafMesh.position.copy(pos);

      // Orient leaf outward from stem tangent with spiral phyllotaxis
      const yaw = baseAzimuth + l * 2.35 + (rand() - 0.5) * 0.25;
      const pitchOut = 0.58 + rand() * 0.35;

      const alignQuat = new THREE.Quaternion().setFromUnitVectors(upVec, tangent);
      const twistQuat = new THREE.Quaternion().setFromAxisAngle(upVec, yaw);
      const pitchQuat = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(1, 0, 0),
        pitchOut
      );
      leafMesh.quaternion.copy(alignQuat).multiply(twistQuat).multiply(pitchQuat);

      const targetScale = (0.72 + rand() * 0.34) * (1 - attachT * 0.18);
      leafMesh.scale.setScalar(0.0001);
      leafMesh.visible = false;
      root.add(leafMesh);

      leaves.push({
        mesh: leafMesh,
        attachT,
        targetScale,
      });
    }

    // 3. Build Flower Head at stem tip
    const headGroup = new THREE.Group();
    headGroup.position.copy(p4);

    // Align flower +Y axis to placement.facingDir with slight natural roll
    const headQuat = new THREE.Quaternion().setFromUnitVectors(
      upVec,
      placement.facingDir
    );
    const rollQuat = new THREE.Quaternion().setFromAxisAngle(
      upVec,
      rand() * Math.PI * 2
    );
    headGroup.quaternion.copy(headQuat).multiply(rollQuat);
    const baseHeadRot = headGroup.rotation.clone();

    // Inner wrapper scaled from 0 -> placement.scale in Stage 2 (Buds appear)
    const budScaleGroup = new THREE.Group();
    budScaleGroup.scale.setScalar(0.0001);
    budScaleGroup.visible = false;
    headGroup.add(budScaleGroup);

    // Green receptacle / calyx cup at flower base
    const receptacleMesh = new THREE.Mesh(receptacleGeo, stemMaterial);
    receptacleMesh.castShadow = true;
    budScaleGroup.add(receptacleMesh);

    // Per-flower materials (start tinted green in Stage 2 bud, tween to #ffffff in Stage 3 bloom)
    const outerMaterial = new THREE.MeshPhysicalMaterial({
      map: texSet.colorMap,
      bumpMap: texSet.bumpMap,
      bumpScale: 0.015,
      color: new THREE.Color(palette.budTint),
      roughness: 0.42,
      metalness: 0.0,
      sheen: 0.65,
      sheenRoughness: 0.45,
      sheenColor: new THREE.Color(palette.edgeColor),
      clearcoat: 0.08,
      clearcoatRoughness: 0.55,
      side: THREE.DoubleSide,
    });

    const innerMaterial = new THREE.MeshPhysicalMaterial({
      map: texSet.colorMap,
      bumpMap: texSet.bumpMap,
      bumpScale: 0.015,
      color: new THREE.Color(palette.budTint).lerp(new THREE.Color("#ffffff"), 0.35),
      roughness: 0.38,
      metalness: 0.0,
      sheen: 0.72,
      sheenRoughness: 0.42,
      sheenColor: new THREE.Color(palette.edgeColor),
      clearcoat: 0.1,
      clearcoatRoughness: 0.5,
      side: THREE.DoubleSide,
    });

    const filamentMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(palette.filamentColor),
      roughness: 0.45,
      metalness: 0.0,
    });

    const antherMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(palette.antherColor),
      emissive: new THREE.Color(palette.pollenGlow),
      emissiveIntensity: 0.18,
      roughness: 0.85,
      metalness: 0.0,
    });

    disposables.push(outerMaterial, innerMaterial, filamentMat, antherMat);

    // 4. Create 6 Tepals (3 outer sepals + 3 inner petals alternating by 60 deg)
    const tepalHandles: TepalHandle[] = [];
    // Order so outer sepals open slightly ahead, staggered organically one by one
    const tepalIndices = [0, 2, 4, 1, 3, 5];
    tepalIndices.forEach((slotIdx, orderRank) => {
      const isInner = slotIdx % 2 === 1;
      const geo = isInner ? innerTepalGeo : outerTepalGeo;
      const mat = isInner ? innerMaterial : outerMaterial;

      const tepalMesh = new THREE.Mesh(geo, mat);
      tepalMesh.castShadow = true;
      tepalMesh.receiveShadow = true;

      const angleY = (slotIdx * Math.PI) / 3 + (rand() - 0.5) * 0.06;
      tepalMesh.rotation.y = angleY;
      tepalMesh.position.y = isInner ? 0.036 : 0.028;

      // Slight organic scale asymmetry per petal
      const asym = 0.96 + rand() * 0.08;
      tepalMesh.scale.set(asym, 0.97 + rand() * 0.07, asym);

      setTepalOpenAmount(tepalMesh, 0);
      budScaleGroup.add(tepalMesh);

      tepalHandles.push({
        mesh: tepalMesh,
        isInner,
        orderOffset: orderRank * 0.11 + (rand() - 0.5) * 0.04,
        targetOpen: placement.isBudOnly ? 0.0 : 0.94 + rand() * 0.06,
      });
    });

    // 5. Create 6 Stamens (curved filaments + T-shaped pollen-coated anthers)
    const stamens: StamenHandle[] = [];
    for (let s = 0; s < 6; s++) {
      const pivot = new THREE.Group();
      pivot.position.y = 0.035;
      pivot.rotation.y = (s * Math.PI) / 3 + Math.PI / 6 + (rand() - 0.5) * 0.08;

      // Tucked upright when closed; flares outward in Stage 3
      const baseTilt = -0.14;
      const targetFlare = 0.14 + rand() * 0.09;
      pivot.rotation.x = baseTilt;
      pivot.scale.set(0.45, 0.72, 0.45);

      const filamentMesh = new THREE.Mesh(filamentGeo, filamentMat);
      filamentMesh.castShadow = true;
      pivot.add(filamentMesh);

      const antherMesh = new THREE.Mesh(antherGeo, antherMat);
      antherMesh.position.set(0, 0.345, 0.108);
      antherMesh.rotation.x = 0.35 + (rand() - 0.5) * 0.3;
      antherMesh.rotation.z = (rand() - 0.5) * 0.25;
      antherMesh.castShadow = true;
      pivot.add(antherMesh);

      budScaleGroup.add(pivot);
      stamens.push({ pivot, baseTilt, targetFlare });
    }

    // 6. Central Pistil (curved style + 3-lobed stigma)
    const pistilGroup = new THREE.Group();
    pistilGroup.position.y = 0.032;
    pistilGroup.scale.set(0.5, 0.75, 0.5);

    const styleMesh = new THREE.Mesh(pistilStyleGeo, pistilMaterial);
    styleMesh.castShadow = true;
    pistilGroup.add(styleMesh);

    for (let lobe = 0; lobe < 3; lobe++) {
      const lobeAngle = (lobe * Math.PI * 2) / 3;
      const lobeMesh = new THREE.Mesh(stigmaLobeGeo, stigmaMaterial);
      lobeMesh.position.set(
        Math.sin(lobeAngle) * 0.011,
        0.395,
        0.043 + Math.cos(lobeAngle) * 0.011
      );
      pistilGroup.add(lobeMesh);
    }
    budScaleGroup.add(pistilGroup);

    root.add(headGroup);

    // Compute natural staggered animation timing
    const tierDelay =
      placement.tier === "crown"
        ? 0.0
        : placement.tier === "mid"
          ? 0.08
          : placement.tier === "skirt"
            ? 0.16
            : 0.24;

    const bloomOrderDelay =
      placement.tier === "crown"
        ? rand() * 0.45
        : placement.tier === "mid"
          ? 0.28 + rand() * 0.65
          : placement.tier === "skirt"
            ? 0.55 + rand() * 0.75
            : 0.9 + rand() * 0.5;

    flowers.push({
      id: index,
      isBudOnly: placement.isBudOnly,
      palette,
      stemMesh,
      stemGeo,
      stemTubularSegments,
      stemRadialSegments,
      stemCurve,
      stemGrowthDuration: 1.55 + rand() * 0.3,
      stemStartDelay: tierDelay + rand() * 0.14,
      leaves,
      headGroup,
      budScaleGroup,
      targetHeadScale: placement.scale,
      tepalHandles,
      outerMaterial,
      innerMaterial,
      stamens,
      pistilGroup,
      bloomStartOffset: bloomOrderDelay,
      swayPhase: rand() * Math.PI * 2,
      swayAmp: 0.012 + rand() * 0.01,
      baseHeadRot,
    });
  });

  // 7. Add lush basal foliage collar (arching green lily leaves emerging beneath & between stems)
  const collarLeaves: LeafHandle[] = [];
  const collarCount = 12;
  for (let i = 0; i < collarCount; i++) {
    const angle = (i / collarCount) * Math.PI * 2 + (rand() - 0.5) * 0.22;
    const height = 0.48 + (i % 3) * 0.24 + rand() * 0.14;
    const radialOut = 0.09 + (i % 3) * 0.05;

    const leafMesh = new THREE.Mesh(leafGeo, leafMaterial);
    leafMesh.castShadow = true;
    leafMesh.receiveShadow = true;
    leafMesh.position.set(
      Math.sin(angle) * radialOut,
      height,
      Math.cos(angle) * radialOut
    );

    // Point outward radially and arch gracefully downward
    leafMesh.rotation.order = "YXZ";
    leafMesh.rotation.y = angle;
    leafMesh.rotation.x = 0.35 + (i % 3) * 0.18 + rand() * 0.12;
    leafMesh.rotation.z = (rand() - 0.5) * 0.16;

    const targetScale = 1.05 + rand() * 0.45;
    leafMesh.scale.setScalar(0.0001);
    leafMesh.visible = false;
    root.add(leafMesh);

    collarLeaves.push({
      mesh: leafMesh,
      attachT: 0.25 + (height / 2.2) * 0.35,
      targetScale,
    });
  }

  return {
    root,
    flowers,
    collarLeaves,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
