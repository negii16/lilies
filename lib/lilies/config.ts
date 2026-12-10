export interface LilyColorPalette {
  id: string;
  name: string;
  /** Color at the very base/throat of the petal */
  throatColor: string;
  /** Main body color of the petal */
  primaryColor: string;
  /** Highlight color toward the petal margins and tips */
  edgeColor: string;
  /** Subtle central midrib stripe color */
  midribColor: string;
  /** Natural lily spots/papillae color */
  speckleColor: string;
  /** Opacity/intensity of speckles (0 to 1) */
  speckleIntensity: number;
  /** Filament (stamen stalk) base-to-tip tint */
  filamentColor: string;
  /** Pollen-covered anther color */
  antherColor: string;
  /** Emissive hint on pollen for subtle warmth */
  pollenGlow: string;
  /** Outer sepal tint while still a closed bud */
  budTint: string;
}

export interface BouquetConfig {
  /** Number of full blooming lilies in the bouquet */
  flowerCount: number;
  /** Number of smaller unopened/partially opening accent buds */
  budCount: number;
  /** Palette pool cycled and balanced across the bouquet */
  colors: LilyColorPalette[];
  animation: {
    /** Global playback speed multiplier (1.0 = ~8s total bloom sequence) */
    speed: number;
    /** Stage 1: Stems grow upward and leaves emerge */
    stemStage: { start: number; end: number };
    /** Stage 2: Lily buds appear and swell at stem tips */
    budStage: { start: number; end: number };
    /** Stage 3: Individual petals unfold one by one and stamens extend */
    bloomStage: { start: number; end: number };
    /** Stage 4: Final lilies finish recurving and bouquet settles */
    bouquetStage: { start: number; end: number };
  };
  camera: {
    fov: number;
    /** Slight downward viewing angle in degrees (elevated front-facing view) */
    elevationDeg: number;
    /** Target fraction of screen height occupied by the finished bouquet (0.55 - 0.65) */
    targetHeightFraction: number;
    /** Maximum fraction of viewport width on narrow mobile screens */
    maxWidthFraction: number;
    /** World-space bounds used for exact responsive centering */
    bouquetCenterY: number;
    bouquetWorldHeight: number;
    bouquetWorldWidth: number;
  };
  particles: {
    /** Subtle background stars */
    starCount: number;
    /** Floating magical pollen motes around the bouquet */
    pollenCount: number;
  };
  /** Seed for deterministic balanced bouquet layout */
  seed: number;
}

export const DEFAULT_BOUQUET_CONFIG: BouquetConfig = {
  flowerCount: 15,
  budCount: 4,
  colors: [
    {
      id: "bright-red",
      name: "Bright Red Lily",
      throatColor: "#590814",
      primaryColor: "#d91636",
      edgeColor: "#ff5c77",
      midribColor: "#ff7a8f",
      speckleColor: "#2d0208",
      speckleIntensity: 0.78,
      filamentColor: "#ffd6dc",
      antherColor: "#8f2d14",
      pollenGlow: "#ffb703",
      budTint: "#6e9654",
    },
    {
      id: "soft-pink",
      name: "Soft Pink Stargazer Lily",
      throatColor: "#dce8b0",
      primaryColor: "#f285ab",
      edgeColor: "#ffeef4",
      midribColor: "#e63973",
      speckleColor: "#8c0f42",
      speckleIntensity: 0.85,
      filamentColor: "#d4e8b4",
      antherColor: "#9c3b1e",
      pollenGlow: "#f4a261",
      budTint: "#7ea664",
    },
    {
      id: "creamy-white",
      name: "Creamy White Casablanca Lily",
      throatColor: "#c8df8c",
      primaryColor: "#fcf8ee",
      edgeColor: "#ffffff",
      midribColor: "#eef5d8",
      speckleColor: "#cbb98b",
      speckleIntensity: 0.4,
      filamentColor: "#d7e8a7",
      antherColor: "#b85d19",
      pollenGlow: "#f6ae2d",
      budTint: "#88b06d",
    },
    {
      id: "golden-yellow",
      name: "Golden Yellow Lily",
      throatColor: "#8f4200",
      primaryColor: "#ffbe0b",
      edgeColor: "#ffea85",
      midribColor: "#ffd94a",
      speckleColor: "#541c00",
      speckleIntensity: 0.72,
      filamentColor: "#fff0b3",
      antherColor: "#7c2d12",
      pollenGlow: "#ff9f1c",
      budTint: "#7fa858",
    },
    {
      id: "vibrant-orange",
      name: "Vibrant Orange Lily",
      throatColor: "#781d00",
      primaryColor: "#fa5c14",
      edgeColor: "#ffa86b",
      midribColor: "#ff7e38",
      speckleColor: "#380900",
      speckleIntensity: 0.8,
      filamentColor: "#ffd9b8",
      antherColor: "#6e220b",
      pollenGlow: "#ffb703",
      budTint: "#789e52",
    },
  ],
  animation: {
    speed: 1.0,
    stemStage: { start: 0.0, end: 2.0 },
    budStage: { start: 1.85, end: 3.1 },
    bloomStage: { start: 2.85, end: 5.75 },
    bouquetStage: { start: 5.5, end: 8.0 },
  },
  camera: {
    fov: 36,
    elevationDeg: 13,
    targetHeightFraction: 0.6,
    maxWidthFraction: 0.86,
    bouquetCenterY: 1.48,
    bouquetWorldHeight: 3.75,
    bouquetWorldWidth: 3.15,
  },
  particles: {
    starCount: 950,
    pollenCount: 120,
  },
  seed: 20260618,
};
