// Exact architectural coordinates for Joe Lancor's Levy House ("The Lanai at Velzyland", Pupukea, Oahu)
// Coordinate system: Origin Grid 5/B over Ground, +Y up, +X toward family wing, +Z inland (mauka), -Z ocean (makai)

export const LEVELS = {
  GROUND: 0.0,        // +14.5 ft
  MAIN: 2.4384,       // +22.5 ft (F)
  GUEST: 2.7432,      // +23.5 ft (G, two 152.4 mm rises above F)
  UPPER: 5.6388,      // +33.0 ft (U, 3.2004 m above F)
  MAIN_CEIL: 5.45,
  UPPER_CEIL: 8.65,
} as const;

export const EYE = {
  JOE: 1.64,
  NANCY: 1.607,
} as const;

export type TimePreset = 'midday' | 'golden' | 'bluehour';
export type ViewMode = 'walk' | 'dollhouse' | 'photo';
export type FloorLevel = 'main' | 'upper' | 'ground';

export interface Viewpoint {
  id: string;
  label: string;
  shortLabel: string;
  level: FloorLevel;
  // Floor hotspot coordinate (where the glowing ring sits)
  floorPos: [number, number, number];
  // Camera eye position
  pos: [number, number, number];
  // Camera look-at target
  target: [number, number, number];
  // Optional mode override
  mode?: ViewMode;
  description: string;
}

export const VIEWPOINTS: Viewpoint[] = [
  {
    id: 'lanai-joe-nancy',
    label: "Joe & Nancy's Lanai",
    shortLabel: 'Ocean Lanai',
    level: 'main',
    floorPos: [-1.4, LEVELS.MAIN + 0.02, -9.2],
    pos: [-1.35, LEVELS.MAIN + EYE.JOE, -8.85],
    target: [6.2, LEVELS.MAIN + 1.35, -13.6],
    description: 'Diagonal-mitered honey-teak lanai, concrete corner column, infinity pool & Velzyland surf',
  },
  {
    id: 'ystair-atrium',
    label: 'Y-Staircase Atrium',
    shortLabel: 'Y-Stair Atrium',
    level: 'main',
    floorPos: [1.3, LEVELS.MAIN + 0.02, 4.9],
    pos: [0.95, LEVELS.MAIN + EYE.JOE, 4.95],
    target: [4.6, LEVELS.MAIN + 2.15, -3.2],
    description: 'Sculpted Y-staircase, vaulted cedar rafters, coral-stone columns & ocean sightline',
  },
  {
    id: 'living-kitchen',
    label: 'Living 22 & Kitchen 18',
    shortLabel: 'Living & Kitchen',
    level: 'main',
    floorPos: [3.2, LEVELS.MAIN + 0.02, -3.8],
    pos: [2.8, LEVELS.MAIN + EYE.JOE, -4.1],
    target: [10.8, LEVELS.MAIN + 1.25, 1.85],
    description: 'Living 22 plush linen sectional looking across to double curly-koa kitchen islands',
  },
  {
    id: 'kitchen-islands',
    label: 'Double Koa Islands',
    shortLabel: 'Kitchen 18',
    level: 'main',
    floorPos: [7.4, LEVELS.MAIN + 0.02, -1.6],
    pos: [7.1, LEVELS.MAIN + EYE.JOE, -1.7],
    target: [11.6, LEVELS.MAIN + 1.25, 2.25],
    description: 'Double curly-koa islands, waterfall quartzite slabs & floating backlit cedar coffers',
  },
  {
    id: 'dining-ocean',
    label: 'Dining & Ocean Bay',
    shortLabel: 'Dining Bay',
    level: 'main',
    floorPos: [9.4, LEVELS.MAIN + 0.02, -3.6],
    pos: [9.2, LEVELS.MAIN + EYE.JOE, -2.5],
    target: [6.8, LEVELS.MAIN + 1.35, -14.5],
    description: 'Monkeypod dining bay opening through pocketing glass sliders to the North Shore',
  },
  {
    id: 'guest-wing',
    label: 'Guest Suite 14',
    shortLabel: 'Guest 14',
    level: 'main',
    floorPos: [-11.55, LEVELS.GUEST + 0.02, 0.05],
    pos: [-11.65, LEVELS.GUEST + EYE.NANCY, 0.18],
    target: [-10.35, LEVELS.GUEST + 1.05, -5.2],
    description: 'West oceanfront Guest Suite 14 framing D24 sliders, 11\'-0" south pool arm & Velzyland surf',
  },
  {
    id: 'upper-loft',
    label: 'Upper Gallery & Library',
    shortLabel: 'Upper Loft',
    level: 'upper',
    floorPos: [7.5, LEVELS.UPPER + 0.02, 2.8],
    pos: [7.6, LEVELS.UPPER + EYE.JOE, 3.2],
    target: [3.2, LEVELS.UPPER + 0.4, -2.4],
    description: 'Second-level glass gallery overlooking the Y-stair atrium and full-height cedar bookcase',
  },
  {
    id: 'primary-suite',
    label: 'Primary Suite 33',
    shortLabel: 'Primary 33',
    level: 'upper',
    floorPos: [12.4, LEVELS.UPPER + 0.02, 1.4],
    pos: [11.7, LEVELS.UPPER + EYE.JOE, 1.45],
    target: [13.1, LEVELS.UPPER + 1.15, -5.8],
    description: 'Upper oceanfront Primary Suite 33 with teak platform bed & private North Shore balcony',
  },
  {
    id: 'upper-study-32',
    label: 'Upper Study 32',
    shortLabel: 'Study 32',
    level: 'upper',
    floorPos: [8.2, LEVELS.UPPER + 0.02, -1.6],
    pos: [7.65, LEVELS.UPPER + EYE.JOE, -1.1],
    target: [8.75, LEVELS.UPPER + 1.15, -5.2],
    description: 'Oceanfront Upper Study 32 with executive desk, curly-koa credenza & Velzyland view',
  },
  {
    id: 'bath31-primary',
    label: 'Primary Bath 31',
    shortLabel: 'Bath 31',
    level: 'upper',
    floorPos: [15.55, LEVELS.UPPER + 0.02, 0.35],
    pos: [15.45, LEVELS.UPPER + EYE.JOE, 0.25],
    target: [17.25, LEVELS.UPPER + 0.95, 2.35],
    description: 'Sculpted hollow oval freestanding tub angled +30°, dual curly-koa vanities & 3-leaf slider D27',
  },
  {
    id: 'lanai-summer-kitchen',
    label: 'Lanai Summer Kitchen',
    shortLabel: 'Summer Kitchen',
    level: 'main',
    floorPos: [15.2, LEVELS.MAIN + 0.02, -9.2],
    pos: [14.6, LEVELS.MAIN + EYE.JOE, -9.5],
    target: [16.85, LEVELS.MAIN + 1.15, -6.75],
    description: 'East oceanfront lanai built-in marine-grade BBQ, prep sink & teak outdoor rinse shower',
  },
  {
    id: 'pool-deck',
    label: 'Lower Pool Terrace',
    shortLabel: 'Pool Terrace',
    level: 'main',
    floorPos: [5.2, LEVELS.MAIN - 0.56, -12.2],
    pos: [8.4, LEVELS.MAIN - 0.56 + EYE.JOE, -12.35],
    target: [-2.5, LEVELS.MAIN + 1.25, -9.8],
    description: 'Honed-coral Lower Pool Terrace beside the 75\'-0" multi-arm infinity pool & Velzyland horizon',
  },
  {
    id: 'garden-entry',
    label: 'Garden Entry & Motor Court',
    shortLabel: 'Garden Entry',
    level: 'ground',
    floorPos: [-2.0, LEVELS.GROUND + 0.05, 14.8],
    pos: [-4.5, LEVELS.GROUND + EYE.JOE + 0.5, 16.5],
    target: [0.5, LEVELS.MAIN + 1.8, 3.0],
    description: 'Organic coral stepping stones, 5 cedar garage doors & coral-stone garden stair',
  },
  {
    id: 'ground-surf-alcove',
    label: 'Ground Surf Alcove',
    shortLabel: 'Surf Alcove',
    level: 'ground',
    floorPos: [-8.0, LEVELS.GROUND + 0.05, -3.2],
    pos: [-8.4, LEVELS.GROUND + EYE.JOE, -3.4],
    target: [-8.0, LEVELS.GROUND + 1.35, -0.34],
    description: 'Sheltered Velzyland surfboard rack, longboard quiver & beach-gear breezeway',
  },
];

// Dedicated showcase camera angles (used for Dollhouse / Photo Match / verification)
export const SHOWCASE_CAMERAS = {
  // Exact match to Joe & Nancy's photo: standing on diagonal-mitered lanai deck, pool left, column center, open interior right, ocean & palms left
  lanaiJoeNancy: {
    pos: [6.4, LEVELS.MAIN + 1.58, -10.5] as [number, number, number],
    target: [-3.8, LEVELS.MAIN + 1.48, -9.2] as [number, number, number],
  },
  ystairAtrium: {
    pos: [0.35, LEVELS.MAIN + 1.62, 5.45] as [number, number, number],
    target: [4.45, LEVELS.MAIN + 1.75, -1.8] as [number, number, number],
  },
  livingKitchen: {
    pos: [2.15, LEVELS.MAIN + 1.64, -4.65] as [number, number, number],
    target: [10.9, LEVELS.MAIN + 1.32, 1.95] as [number, number, number],
  },
  bath31Primary: {
    pos: [15.98, LEVELS.UPPER + 1.58, 0.28] as [number, number, number],
    target: [17.42, LEVELS.UPPER + 1.02, 3.45] as [number, number, number],
  },
  dollhouseOcean: {
    pos: [29.0, 22.0, -43.0] as [number, number, number],
    target: [0.5, 2.6, -4.5] as [number, number, number],
  },
  arrivalGardenGarage: {
    pos: [-16.2, LEVELS.GROUND + 3.5, 27.0] as [number, number, number],
    target: [-4.8, LEVELS.MAIN + 1.4, 5.2] as [number, number, number],
  },
  // Round 30 verification & showcase cameras: True-North Velzyland sunset + Upper Primary 33 & Study 32
  sunsetVelzyland: {
    pos: [10.8, LEVELS.MAIN + 1.66, -9.1] as [number, number, number],
    target: [2.4, LEVELS.MAIN + 1.35, -42.0] as [number, number, number],
  },
  primarySuite33: {
    pos: [11.35, LEVELS.UPPER + 1.56, -4.65] as [number, number, number],
    target: [12.95, LEVELS.UPPER + 0.95, -0.85] as [number, number, number],
  },
  study32: {
    pos: [7.05, LEVELS.UPPER + 1.56, -1.05] as [number, number, number],
    target: [8.85, LEVELS.UPPER + 1.05, -3.55] as [number, number, number],
  },
  // Round 31 verification camera: Guest Suite 14 looking diagonally across curly-koa bed, stitched rug, D24 sliders & south pool arm
  guestSuite14: {
    pos: [-11.38, LEVELS.GUEST + 1.52, -3.22] as [number, number, number],
    target: [-10.65, LEVELS.GUEST + 1.00, 0.35] as [number, number, number],
  },
  // Round 32 verification camera: Family Bay stitched rug, styled sofa & fluted coffee table looking into Library 21 reading lounge & glowing koa shelving
  libraryFamilyBay: {
    pos: [14.15, LEVELS.MAIN + 1.56, -4.35] as [number, number, number],
    target: [16.72, LEVELS.MAIN + 1.06, 1.95] as [number, number, number],
  },
  // Round 36 verification camera: Blue Hour twilight showcase over glowing 75' multi-arm infinity pool, Lower Terrace LEDs & warm 2700K oceanfront pavilion
  blueHourPool: {
    pos: [13.2, LEVELS.MAIN + 2.15, -17.6] as [number, number, number],
    target: [-3.8, LEVELS.MAIN + 1.05, -8.2] as [number, number, number],
  },
};
