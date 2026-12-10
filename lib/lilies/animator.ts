import * as THREE from "three";
import gsap from "gsap";
import { BouquetConfig } from "./config";
import { BuiltBouquet } from "./bouquetBuilder";
import { setTepalOpenAmount } from "./geometry";

export interface SceneEffectsHandles {
  heartLight: THREE.PointLight;
  rimLight: THREE.DirectionalLight;
  pollenMaterial: THREE.PointsMaterial;
  starMaterial: THREE.PointsMaterial;
  messageLines?: (HTMLElement | null)[];
}

export interface BouquetAnimationController {
  timeline: gsap.core.Timeline;
  replay: () => void;
  setSpeed: (speed: number) => void;
  updateAmbient: (elapsedSec: number) => void;
  dispose: () => void;
}

/**
 * Builds the 4-stage progressive GSAP animation timeline:
 * Stage 1 (0 - 2s): Growing stems & emerging leaves
 * Stage 2 (2 - 3s): Flower buds appear at stem tips
 * Stage 3 (3 - 5.5s): Individual petals unfold one by one & stamens extend
 * Stage 4 (5.5 - 8s): Complete vibrant bouquet settled with warm glow
 */
export function createBouquetAnimator(
  bouquet: BuiltBouquet,
  effects: SceneEffectsHandles,
  config: BouquetConfig,
  onStageChange?: (stageIndex: number) => void
): BouquetAnimationController {
  const tl = gsap.timeline({
    defaults: { overwrite: "auto" },
    onUpdate: () => {
      if (!onStageChange) return;
      const t = tl.time();
      if (t < config.animation.budStage.start) {
        onStageChange(1);
      } else if (t < config.animation.bloomStage.start) {
        onStageChange(2);
      } else if (t < config.animation.bouquetStage.start) {
        onStageChange(3);
      } else {
        onStageChange(4);
      }
    },
  });

  tl.timeScale(config.animation.speed);

  // Subtle starfield & light fade-in from near-empty dark screen
  effects.starMaterial.opacity = 0.25;
  effects.pollenMaterial.opacity = 0.0;
  effects.heartLight.intensity = 0.05;
  effects.rimLight.intensity = 0.9;

  tl.to(
    effects.starMaterial,
    { opacity: 0.85, duration: 2.2, ease: "sine.out" },
    0
  );
  tl.to(
    effects.rimLight,
    { intensity: 1.95, duration: 3.5, ease: "sine.inOut" },
    1.5
  );
  tl.to(
    effects.heartLight,
    { intensity: 1.05, duration: 3.6, ease: "power2.inOut" },
    2.8
  );
  tl.to(
    effects.pollenMaterial,
    { opacity: 0.92, duration: 3.2, ease: "sine.inOut" },
    3.4
  );

  // Animate each flower progressively through Stages 1 -> 4
  bouquet.flowers.forEach((flower) => {
    const stemStart = config.animation.stemStage.start + flower.stemStartDelay;
    const stemDur = flower.stemGrowthDuration;

    // --- STAGE 1: Progressive stem growth along Curve ---
    const stemProxy = { progress: 0 };
    tl.to(
      stemProxy,
      {
        progress: 1,
        duration: stemDur,
        ease: "power2.out",
        onUpdate: () => {
          const segCount = Math.floor(
            stemProxy.progress * flower.stemTubularSegments
          );
          flower.stemGeo.setDrawRange(
            0,
            segCount * flower.stemRadialSegments * 6
          );
        },
      },
      stemStart
    );

    // --- STAGE 1B: Leaves emerge smoothly as the stem reaches their height ---
    flower.leaves.forEach((leaf) => {
      // Because stem growth uses power2.out, t ≈ 1 - sqrt(1 - attachT)
      const timeFrac = 1 - Math.sqrt(Math.max(0, 1 - leaf.attachT));
      const leafStart = stemStart + stemDur * timeFrac * 0.92;

      tl.to(
        leaf.mesh.scale,
        {
          x: leaf.targetScale,
          y: leaf.targetScale,
          z: leaf.targetScale,
          duration: 0.62,
          ease: "back.out(1.25)",
          onStart: () => {
            leaf.mesh.visible = true;
          },
          onReverseComplete: () => {
            leaf.mesh.visible = false;
          },
        },
        leafStart
      );
    });

    // --- STAGE 2: Flower buds appear & swell at stem tips ---
    const budStart = Math.max(
      config.animation.budStage.start,
      stemStart + stemDur * 0.86
    );
    const budDur = 0.85;

    tl.to(
      flower.budScaleGroup.scale,
      {
        x: flower.targetHeadScale,
        y: flower.targetHeadScale,
        z: flower.targetHeadScale,
        duration: budDur,
        ease: "power2.out",
        onStart: () => {
          flower.budScaleGroup.visible = true;
        },
        onReverseComplete: () => {
          flower.budScaleGroup.visible = false;
        },
      },
      budStart
    );

    // --- STAGE 3 & 4: Lilies bloom (petals unfold one by one, colors flush, stamens flare) ---
    const flowerBloomStart = Math.max(
      budStart + budDur * 0.55,
      config.animation.bloomStage.start + flower.bloomStartOffset
    );

    // Inner petals flush toward true vibrant color slightly ahead as bud cracks
    const targetTint = flower.isBudOnly ? 0.42 : 1.0;
    const white = new THREE.Color("#ffffff");
    const outerTargetColor = new THREE.Color(flower.palette.budTint).lerp(
      white,
      targetTint
    );
    const innerTargetColor = new THREE.Color(flower.palette.budTint).lerp(
      white,
      flower.isBudOnly ? 0.58 : 1.0
    );

    tl.to(
      flower.innerMaterial.color,
      {
        r: innerTargetColor.r,
        g: innerTargetColor.g,
        b: innerTargetColor.b,
        duration: flower.isBudOnly ? 1.2 : 1.35,
        ease: "sine.inOut",
      },
      flowerBloomStart + 0.1
    );

    tl.to(
      flower.outerMaterial.color,
      {
        r: outerTargetColor.r,
        g: outerTargetColor.g,
        b: outerTargetColor.b,
        duration: flower.isBudOnly ? 1.3 : 1.65,
        ease: "sine.inOut",
      },
      flowerBloomStart + 0.25
    );

    // Individual petals unfold one by one with organic morph targets
    flower.tepalHandles.forEach((tepal) => {
      const tepalProxy = { open: 0 };
      const tepalDur = flower.isBudOnly ? 1.1 : 1.85;
      tl.to(
        tepalProxy,
        {
          open: tepal.targetOpen,
          duration: tepalDur,
          ease: "power2.inOut",
          onUpdate: () => {
            setTepalOpenAmount(tepal.mesh, tepalProxy.open);
          },
        },
        flowerBloomStart + tepal.orderOffset
      );
    });

    // Stamens flare gracefully outward & extend pollen-coated anthers
    if (!flower.isBudOnly) {
      flower.stamens.forEach((stamen, idx) => {
        const sStart = flowerBloomStart + 0.22 + idx * 0.04;
        tl.to(
          stamen.pivot.rotation,
          {
            x: stamen.targetFlare,
            duration: 1.45,
            ease: "power2.out",
          },
          sStart
        );
        tl.to(
          stamen.pivot.scale,
          {
            x: 1,
            y: 1,
            z: 1,
            duration: 1.35,
            ease: "power2.out",
          },
          sStart
        );
      });

      tl.to(
        flower.pistilGroup.scale,
        {
          x: 1,
          y: 1,
          z: 1,
          duration: 1.3,
          ease: "power2.out",
        },
        flowerBloomStart + 0.2
      );
    }
  });

  // Collar foliage leaves emerge gracefully in Stage 1 -> Stage 2
  bouquet.collarLeaves.forEach((leaf, idx) => {
    const start = 0.85 + (idx / bouquet.collarLeaves.length) * 0.95;
    tl.to(
      leaf.mesh.scale,
      {
        x: leaf.targetScale,
        y: leaf.targetScale,
        z: leaf.targetScale,
        duration: 0.78,
        ease: "back.out(1.15)",
        onStart: () => {
          leaf.mesh.visible = true;
        },
        onReverseComplete: () => {
          leaf.mesh.visible = false;
        },
      },
      start
    );
  });

  // Ensure timeline cleanly spans through Stage 4 end (~8.0s at 1x speed)
  const totalEnd = config.animation.bouquetStage.end;
  if (tl.duration() < totalEnd) {
    tl.to({}, { duration: totalEnd - tl.duration() }, tl.duration());
  }

  // Reveal heartfelt lines synced to Growing Stems -> Buds Forming -> Full Bouquet
  const validLines = (effects.messageLines ?? []).filter(
    (el): el is HTMLElement => el !== null
  );
  if (validLines.length > 0) {
    const lineStartTimes = [
      config.animation.stemStage.start + 0.35,
      config.animation.budStage.start + 0.1,
      config.animation.bouquetStage.start + 0.15,
    ];
    gsap.set(validLines, { opacity: 0, y: 12, filter: "blur(5px)" });
    validLines.forEach((lineEl, idx) => {
      const startTime = lineStartTimes[idx] ?? config.animation.bouquetStage.start;
      tl.fromTo(
        lineEl,
        { opacity: 0, y: 12, filter: "blur(5px)" },
        {
          opacity: 1,
          y: 0,
          filter: "blur(0px)",
          duration: 1.05,
          ease: "power2.out",
        },
        startTime
      );
    });
  }

  const resetAllStates = () => {
    if (validLines.length > 0) {
      gsap.set(validLines, { opacity: 0, y: 12, filter: "blur(5px)" });
    }
    bouquet.flowers.forEach((flower) => {
      flower.stemGeo.setDrawRange(0, 0);
      flower.leaves.forEach((leaf) => {
        leaf.mesh.scale.setScalar(0.0001);
        leaf.mesh.visible = false;
      });
      flower.budScaleGroup.scale.setScalar(0.0001);
      flower.budScaleGroup.visible = false;
      flower.outerMaterial.color.set(flower.palette.budTint);
      flower.innerMaterial.color
        .set(flower.palette.budTint)
        .lerp(new THREE.Color("#ffffff"), 0.35);
      flower.tepalHandles.forEach((tepal) => {
        setTepalOpenAmount(tepal.mesh, 0);
      });
      flower.stamens.forEach((stamen) => {
        stamen.pivot.rotation.x = stamen.baseTilt;
        stamen.pivot.scale.set(0.45, 0.72, 0.45);
      });
      flower.pistilGroup.scale.set(0.5, 0.75, 0.5);
    });
    bouquet.collarLeaves.forEach((leaf) => {
      leaf.mesh.scale.setScalar(0.0001);
      leaf.mesh.visible = false;
    });
  };

  return {
    timeline: tl,
    replay: () => {
      tl.pause(0);
      resetAllStates();
      tl.restart();
    },
    setSpeed: (speed: number) => {
      tl.timeScale(speed);
    },
    updateAmbient: (elapsedSec: number) => {
      // Gentle living breeze sway on flower heads (subtle, preserves fixed composition)
      const breezeScale = THREE.MathUtils.clamp((tl.time() - 2.2) / 3.0, 0, 1);
      if (breezeScale <= 0) return;

      for (const flower of bouquet.flowers) {
        const sx =
          Math.sin(elapsedSec * 0.9 + flower.swayPhase) *
          flower.swayAmp *
          breezeScale;
        const sz =
          Math.cos(elapsedSec * 0.72 + flower.swayPhase * 1.3) *
          flower.swayAmp *
          0.8 *
          breezeScale;
        flower.headGroup.rotation.set(
          flower.baseHeadRot.x + sx,
          flower.baseHeadRot.y,
          flower.baseHeadRot.z + sz
        );
      }
    },
    dispose: () => {
      tl.kill();
    },
  };
}
