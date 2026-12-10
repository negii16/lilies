"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import * as THREE from "three";
import { RotateCcw } from "lucide-react";
import { BouquetConfig, DEFAULT_BOUQUET_CONFIG } from "@/lib/lilies/config";
import { buildLilyBouquet } from "@/lib/lilies/bouquetBuilder";
import { createMagicalParticles } from "@/lib/lilies/particles";
import {
  BouquetAnimationController,
  createBouquetAnimator,
} from "@/lib/lilies/animator";

interface LilyBouquetSceneProps {
  config?: BouquetConfig;
}

const STAGE_LABELS: Record<number, string> = {
  1: "Growing stems",
  2: "Buds forming",
  3: "Lilies blooming",
  4: "Full bouquet",
};

const DEDICATION_LINES = [
  "life is HARD but atleast i have you",
  "Thannnkyouuuu from bottom of my heart for always being there for meee!!!!!",
  "i would always choose you in every lifetime again and againnnn❤️...",
];

export default function LilyBouquetScene({
  config = DEFAULT_BOUQUET_CONFIG,
}: LilyBouquetSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<(HTMLParagraphElement | null)[]>([]);
  const animatorRef = useRef<BouquetAnimationController | null>(null);
  const [stage, setStage] = useState<number>(1);
  const [speed, setSpeed] = useState<number>(config.animation.speed);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: "high-performance",
        alpha: false,
      });
    } catch {
      const msg = document.createElement("div");
      msg.className =
        "flex h-full w-full items-center justify-center bg-black p-6 text-center text-sm text-neutral-300";
      msg.textContent = "WebGL is unavailable in this browser.";
      container.appendChild(msg);
      return () => {
        if (msg.parentNode === container) container.removeChild(msg);
      };
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 1);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;

    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#020205");
    scene.fog = new THREE.Fog("#020205", 16, 36);

    const camera = new THREE.PerspectiveCamera(
      config.camera.fov,
      width / Math.max(1, height),
      0.1,
      60
    );

    const updateCameraFraming = (w: number, h: number) => {
      const aspect = w / Math.max(1, h);
      const fovRad = THREE.MathUtils.degToRad(config.camera.fov);
      const halfTan = Math.tan(fovRad / 2);

      const dVertical =
        config.camera.bouquetWorldHeight /
        (2 * config.camera.targetHeightFraction * halfTan);
      const dHorizontal =
        config.camera.bouquetWorldWidth /
        (2 * config.camera.maxWidthFraction * halfTan * aspect);

      const dist = Math.max(dVertical, dHorizontal);
      const elevRad = THREE.MathUtils.degToRad(config.camera.elevationDeg);
      const targetY = config.camera.bouquetCenterY;

      camera.aspect = aspect;
      camera.position.set(
        0,
        targetY + dist * Math.sin(elevRad),
        dist * Math.cos(elevRad)
      );
      camera.lookAt(0, targetY, 0);
      camera.updateProjectionMatrix();
    };

    updateCameraFraming(width, height);

    // Lighting rig for rich 3D depth, soft shadows, and luminous petals
    const hemiLight = new THREE.HemisphereLight(0xe4ebff, 0x101c13, 0.65);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e8, 2.35);
    keyLight.position.set(3.6, 5.8, 4.8);
    keyLight.target.position.set(0, 1.45, 0);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 1.0;
    keyLight.shadow.camera.far = 16.0;
    keyLight.shadow.camera.left = -2.8;
    keyLight.shadow.camera.right = 2.8;
    keyLight.shadow.camera.top = 3.6;
    keyLight.shadow.camera.bottom = -2.2;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.022;
    scene.add(keyLight);
    scene.add(keyLight.target);

    const rimLight = new THREE.DirectionalLight(0xcadfff, 1.9);
    rimLight.position.set(-2.8, 4.4, -4.2);
    rimLight.target.position.set(0, 1.6, 0);
    scene.add(rimLight);
    scene.add(rimLight.target);

    const fillLight = new THREE.DirectionalLight(0xf3d5ff, 0.72);
    fillLight.position.set(-4.2, 1.4, 3.2);
    scene.add(fillLight);

    const heartLight = new THREE.PointLight(0xffdfb0, 0.05, 6.5, 1.4);
    heartLight.position.set(0, 1.85, 1.55);
    scene.add(heartLight);

    // Build procedural 3D bouquet & magical particle backdrop
    const bouquet = buildLilyBouquet(config);
    scene.add(bouquet.root);

    const particles = createMagicalParticles(config);
    scene.add(particles.group);

    // Build GSAP 4-stage progressive animation timeline
    const animator = createBouquetAnimator(
      bouquet,
      {
        heartLight,
        rimLight,
        pollenMaterial: particles.pollenMaterial,
        starMaterial: particles.starMaterial,
        messageLines: lineRefs.current,
      },
      config,
      (nextStage) => setStage(nextStage)
    );
    animatorRef.current = animator;

    // Resize responsiveness for desktop & mobile
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h);
      updateCameraFraming(w, h);
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);
    window.addEventListener("resize", handleResize);

    // Main render loop
    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();
      particles.update(elapsed);
      animator.updateAmbient(elapsed);
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      resizeObserver.disconnect();
      animator.dispose();
      animatorRef.current = null;
      particles.dispose();
      bouquet.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [config]);

  const handleReplay = useCallback(() => {
    setStage(1);
    animatorRef.current?.replay();
  }, []);

  const handleSpeedCycle = useCallback(() => {
    const speeds = [0.75, 1.0, 1.5];
    const next = speeds[(speeds.indexOf(speed) + 1) % speeds.length];
    setSpeed(next);
    animatorRef.current?.setSpeed(next);
  }, [speed]);

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-black select-none">
      {/* Subtle radial atmosphere behind the WebGL canvas */}
      <div
        ref={containerRef}
        className="h-full w-full"
        aria-label="Animated 3D bouquet of blooming lilies"
      />

      {/* Heartfelt dedication lines animated below the bouquet */}
      <div className="pointer-events-none fixed inset-x-0 bottom-16 z-10 flex justify-center px-5 sm:bottom-18">
        <div className="max-w-xl space-y-1.5 text-center font-serif italic tracking-wide">
          {DEDICATION_LINES.map((line, index) => (
            <p
              key={index}
              ref={(el) => {
                lineRefs.current[index] = el;
              }}
              style={{ opacity: 0 }}
              className={
                index === 0
                  ? "text-xs leading-relaxed text-amber-50/95 drop-shadow-[0_2px_12px_rgba(255,215,170,0.3)] sm:text-sm"
                  : index === 1
                    ? "text-xs leading-relaxed text-rose-100/90 drop-shadow-[0_2px_12px_rgba(255,190,210,0.28)] sm:text-sm"
                    : "text-xs leading-relaxed text-amber-100/90 drop-shadow-[0_2px_14px_rgba(255,220,165,0.35)] sm:text-sm"
              }
            >
              {line}
            </p>
          ))}
        </div>
      </div>

      {/* Minimal, non-intrusive floating playback bar */}
      <div className="pointer-events-none fixed inset-x-0 bottom-3.5 z-10 flex items-center justify-center px-4">
        <div className="pointer-events-auto flex items-center gap-3 rounded-full border border-white/10 bg-black/55 px-4 py-2 text-xs text-white/80 backdrop-blur-md transition-opacity duration-500">
          <span className="flex items-center gap-2 tracking-wide">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                stage === 4
                  ? "bg-amber-300 shadow-[0_0_8px_rgba(252,211,77,0.8)]"
                  : "animate-pulse bg-emerald-400"
              }`}
            />
            <span className="font-light text-white/75">
              {STAGE_LABELS[stage]}
            </span>
          </span>

          <span className="h-3 w-px bg-white/15" />

          <button
            type="button"
            onClick={handleSpeedCycle}
            className="cursor-pointer rounded-full px-2 py-0.5 font-mono text-[11px] text-white/70 transition hover:bg-white/10 hover:text-white"
            title="Toggle animation speed"
          >
            {speed}x
          </button>

          <button
            type="button"
            onClick={handleReplay}
            className="flex cursor-pointer items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-medium text-white transition hover:bg-white/20"
          >
            <RotateCcw className="h-3 w-3" />
            Replay
          </button>
        </div>
      </div>
    </div>
  );
}
