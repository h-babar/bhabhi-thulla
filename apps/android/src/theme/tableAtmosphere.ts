export type SimpleTableThemeId = "casino" | "royal" | "crimson" | "amethyst" | "obsidian" | "sapphire" | "championship" | "jungle" | "platinum" | "neon";
export type SceneAtmosphereId = "lotus" | "reef" | "dune" | "frost" | "jade" | "mist" | "aurora" | "embers" | "palace" | "island" | "library" | "bamboo" | "sky" | "rooftop" | "cosmos";
export type TableAtmosphereId = "none" | "arena" | `deco-${SimpleTableThemeId}` | SceneAtmosphereId | `simple-${SimpleTableThemeId}`;
export type AtmosphereCategory = "scene" | "classic" | "deco";
export type ArenaEnvironmentId = "calm" | "sanctum" | "garden" | "observatory" | "terrace" | "palace" | "island" | "library" | "bamboo" | "sky" | "rooftop" | "cosmos" | `simple-${SimpleTableThemeId}`;
export type ArenaSceneAsset = "arena-lotus.png" | "arena-reef.png" | "arena-dune.png" | "arena-frost.png" | "arena-jade.png" | "arena-sanctum-v6.png" | "arena-garden-v7.png" | "arena-aurora-v7.png" | "arena-terrace-v9.png" | "arena-palace-v8.png" | "arena-island-v8.png" | "arena-library-v8.png" | "arena-bamboo-v8.png" | "arena-sky-v8.png" | "arena-rooftop-v8.png" | "arena-cosmos-v8.png";
export type AtmosphereMotionKind = "none" | "lights" | "mist" | "aurora" | "embers" | "glints" | "waves" | "dust" | "leaves" | "clouds" | "rain" | "stars";

export interface ArenaRailMaterial {
  body: [string, string, string, string];
  rail: [string, string, string];
  trim: [string, string, string, string];
  padded: [string, string, string];
  edge: string;
  accent: string;
}

export interface SceneControlTheme {
  base: [string, string, string];
  primary: [string, string, string];
  primaryInk: string;
  radius: number;
  motif: "carved" | "crystal" | "circuit" | "classic" | "natural";
  foreground: string;
  muted: string;
  accent: string;
  border: string;
  seat: [string, string];
  seatBorder: string;
  activeSeat: string;
  seatMaterial: { back: string; edge: string; cushion: string; plinth: string; glow: string };
}

export interface TableAtmospherePreset {
  membersOnly?: boolean;
  inlaidEdge?: boolean;
  id: TableAtmosphereId;
  name: string;
  description: string;
  caption: string;
  category: AtmosphereCategory;
  surfaceMode: "scene" | "felt";
  scene?: ArenaSceneAsset;
  tableThemeId?: SimpleTableThemeId;
  environment: ArenaEnvironmentId;
  primary: string;
  secondary: string;
  kind: AtmosphereMotionKind;
  rail: ArenaRailMaterial;
  controlTheme: SceneControlTheme;
  background: [string, string, string];
}

const sanctumRail: ArenaRailMaterial = {
  body: ["#6C777B", "#1C2C38", "#08111C", "#03070D"], rail: ["#182A36", "#091621", "#314651"],
  trim: ["#4C371F", "#DCC08D", "#6D552E", "#2B241A"], padded: ["#09131D", "#20313F", "#07111A"], edge: "#3E5661", accent: "#88E1DF"
};
const gardenRail: ArenaRailMaterial = {
  body: ["#668777", "#213F34", "#0E2019", "#050D09"], rail: ["#304C3C", "#102B20", "#3E5C46"], trim: ["#67522C", "#D0C39B", "#8D7D48", "#39321D"], padded: ["#15291E", "#304D36", "#112317"], edge: "#66806A", accent: "#CCE2AD"
};
const iceRail: ArenaRailMaterial = {
  body: ["#9AADB9", "#344759", "#152235", "#070E19"], rail: ["#344C60", "#142235", "#54667B"], trim: ["#536576", "#D4E6EC", "#8998AE", "#2C3D54"], padded: ["#162637", "#334760", "#122132"], edge: "#8A9EB6", accent: "#C3EAF2"
};
const terraceRail: ArenaRailMaterial = {
  body: ["#A17A58", "#4A3026", "#25170F", "#0F0906"], rail: ["#604531", "#2C1D14", "#79543B"], trim: ["#7B5029", "#F0D2A0", "#B0844D", "#4F321E"], padded: ["#352019", "#614032", "#2A1913"], edge: "#9A7351", accent: "#F3CA89"
};

function mixColor(hex: string, target: string, amount: number): string {
  const channels = [1, 3, 5].map(offset => Math.round(parseInt(hex.slice(offset, offset + 2), 16) * (1 - amount) + parseInt(target.slice(offset, offset + 2), 16) * amount));
  return `#${channels.map(channel => channel.toString(16).padStart(2, "0")).join("")}`;
}
function luminance(hex: string): number {
  const channels = [1, 3, 5].map(offset => parseInt(hex.slice(offset, offset + 2), 16) / 255).map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return channels[0]! * 0.2126 + channels[1]! * 0.7152 + channels[2]! * 0.0722;
}
function darkTextSurface(hex: string, text: string[]): string {
  let surface = hex;
  for (let step = 0; step < 24 && text.some(color => (luminance(color) + 0.05) / (luminance(mixColor(surface, "#FFFFFF", 0.06)) + 0.05) < 4.6); step++) surface = mixColor(surface, "#000000", 0.06);
  return surface;
}
function controls(base: [string, string, string], accent: string, muted: string, seat: [string, string], edge: string, cushion: string, plinth: string, motif: SceneControlTheme["motif"] = "classic"): SceneControlTheme {
  const foreground = "#FFF8EB";
  return { base: base.map(color => darkTextSurface(color, [foreground, muted, accent])) as [string, string, string], foreground, muted, accent, border: edge,
    primary: [mixColor(accent, "#FFFFFF", 0.12), accent, mixColor(accent, "#000000", 0.08)], primaryInk: "#1B2C37", motif, radius: motif === "crystal" || motif === "circuit" ? 5 : motif === "natural" ? 17 : motif === "carved" ? 11 : 13,
    seat: seat.map(color => darkTextSurface(color, [foreground, muted])) as [string, string], seatBorder: edge, activeSeat: accent,
    seatMaterial: { back: seat[0], edge, cushion, plinth, glow: accent } };
}
const calmControls = controls(["#387789", "#245A6E", "#193F53"], "#F0D099", "#D5E7E8", ["#315B61", "#183F4B"], "#B9C6AA", "#35665D", "#26444B");
const sceneControls = {
  garden: controls(["#476D50", "#2C4E3A", "#1D392B"], "#E6D4A1", "#D7E5CA", ["#A3B797", "#52795D"], "#C4CDA3", "#52775B", "#506A52", "natural"),
  observatory: controls(["#526D8C", "#354D6B", "#22364F"], "#D7EEFF", "#D7E8F4", ["#B3CFDC", "#6086A1"], "#D3EBEF", "#7B9BB7", "#496A88", "crystal"),
  terrace: controls(["#A1714C", "#754A31", "#4D2E21"], "#FFE0A0", "#F2DAC0", ["#BA8D5C", "#795239"], "#E8C28A", "#A56542", "#8C6547", "carved"),
  palace: controls(["#536C8B", "#354A68", "#24344F"], "#FFE5AD", "#F4E9CE", ["#E4D1A1", "#8798B7"], "#F1DBA9", "#526E9B", "#B69A6A", "carved"),
  island: controls(["#3F8586", "#286267", "#19454F"], "#FFDFAC", "#D5EDE3", ["#A9875B", "#70543C"], "#D5C297", "#C1DFCF", "#65877D", "natural"),
  library: controls(["#7C5945", "#543A2E", "#36261F"], "#F1C78A", "#E8DAC4", ["#936845", "#5C3E2C"], "#C99B62", "#84494D", "#624733", "carved"),
  bamboo: controls(["#708255", "#4A6240", "#2E4531"], "#EAD9A0", "#E2E6CB", ["#B3AE79", "#777B4D"], "#D5CF9D", "#66805D", "#7D835A", "natural"),
  sky: controls(["#819DB4", "#567991", "#35566E"], "#FFF0C2", "#EAF3F4", ["#D9E2E3", "#9DB5C5"], "#F0DFB5", "#ABB9D7", "#9FAFBD", "crystal"),
  rooftop: controls(["#536C7D", "#364B5B", "#223340"], "#BDE9E8", "#DDE8EC", ["#738996", "#3E5567"], "#A9C4CC", "#547485", "#3D5665", "circuit"),
  cosmos: controls(["#77618D", "#503B68", "#332649"], "#E6D3FF", "#E9DFF2", ["#A18FBC", "#68557E"], "#D4BEEA", "#7E669F", "#594A73", "crystal")
};

const SCENIC_TABLES: TableAtmospherePreset[] = [
  { id: "mist", name: "Jade Garden", description: "A waterfall garden with a jade stone playing area, morning light and drifting petals.", caption: "Waterfalls & blossom", category: "scene", surfaceMode: "scene", scene: "arena-garden-v7.png", environment: "garden", primary: "#B7E7AA", secondary: "#E8D4B1", kind: "mist", rail: gardenRail, controlTheme: sceneControls.garden, background: ["#3C6247", "#284C3C", "#19392E"] },
  { id: "aurora", name: "Aurora Observatory", description: "Play directly on the icy observatory floor beneath moonlit peaks and slow northern lights.", caption: "Moonlight & ice", category: "scene", surfaceMode: "scene", scene: "arena-aurora-v7.png", environment: "observatory", primary: "#A5E9E9", secondary: "#B9A4F0", kind: "aurora", rail: iceRail, controlTheme: sceneControls.observatory, background: ["#4D6582", "#2F4564", "#1D304C"] },
  { id: "embers", name: "Lantern Terrace", description: "An inlaid sandstone court framed by lanterns and carved pillars above the dunes.", caption: "Dunes & lanterns", category: "scene", surfaceMode: "scene", scene: "arena-terrace-v9.png", environment: "terrace", primary: "#F9C884", secondary: "#E69769", kind: "embers", rail: terraceRail, controlTheme: sceneControls.terrace, background: ["#9D7554", "#6F4A34", "#4B3025"] },
  { id: "palace", name: "Royal Palace", description: "An ivory palace opens onto a lapis playing floor with gold trim and regal details.", caption: "Lapis, ivory & gold", category: "scene", surfaceMode: "scene", scene: "arena-palace-v8.png", environment: "palace", primary: "#F9DEA1", secondary: "#B7C9EA", kind: "glints", rail: iceRail, controlTheme: sceneControls.palace, background: ["#7288A6", "#485F80", "#2D4264"] },
  { id: "island", name: "Paradise Island", description: "An island playing deck opens onto turquoise water and palms beneath a soft pink sunset.", caption: "Sunset & palms", category: "scene", surfaceMode: "scene", scene: "arena-island-v8.png", environment: "island", primary: "#ACF3E8", secondary: "#FFD3BD", kind: "waves", rail: gardenRail, controlTheme: sceneControls.island, background: ["#4E9F9B", "#317B7E", "#215D67"] },
  { id: "library", name: "Grand Library", description: "A quiet walnut library with a broad wooden playing desk, tall shelves and warm reading lamps.", caption: "Books & walnut", category: "scene", surfaceMode: "scene", scene: "arena-library-v8.png", environment: "library", primary: "#EBC898", secondary: "#C58E67", kind: "dust", rail: terraceRail, controlTheme: sceneControls.library, background: ["#80634B", "#594130", "#3A2B23"] },
  { id: "bamboo", name: "Bamboo Retreat", description: "A peaceful bamboo pavilion with a natural timber playing floor and leaves at the edges.", caption: "Bamboo & still water", category: "scene", surfaceMode: "scene", scene: "arena-bamboo-v8.png", environment: "bamboo", primary: "#C9DB9A", secondary: "#E8D7A3", kind: "leaves", rail: gardenRail, controlTheme: sceneControls.bamboo, background: ["#7E8D60", "#566E47", "#354E37"] },
  { id: "sky", name: "Cloud Kingdom", description: "A pale stone sky pavilion floats above cloud banks, with an open, sunlit playing area.", caption: "Clouds & sunlight", category: "scene", surfaceMode: "scene", scene: "arena-sky-v8.png", environment: "sky", primary: "#F2F5EF", secondary: "#EBDAB0", kind: "clouds", rail: iceRail, controlTheme: sceneControls.sky, background: ["#9CB9C7", "#7194AD", "#4E728E"] },
  { id: "rooftop", name: "City Rooftop", description: "A modern rooftop playing deck overlooks a glowing city skyline beneath a blue evening sky.", caption: "Skyline & evening rain", category: "scene", surfaceMode: "scene", scene: "arena-rooftop-v8.png", environment: "rooftop", primary: "#B3DEEC", secondary: "#E8BFA3", kind: "rain", rail: sanctumRail, controlTheme: sceneControls.rooftop, background: ["#617A8F", "#3E5A72", "#2B435B"] },
  { id: "cosmos", name: "Cosmic Sanctuary", description: "A celestial stone platform opens onto nebulae and distant stars, with a quiet central playing area.", caption: "Nebulae & starlight", category: "scene", surfaceMode: "scene", scene: "arena-cosmos-v8.png", environment: "cosmos", primary: "#DCC6FF", secondary: "#B8E2EF", kind: "stars", rail: iceRail, controlTheme: sceneControls.cosmos, background: ["#6D5786", "#47345F", "#2A2041"] }
];

const SIMPLE_TABLES: readonly { id: SimpleTableThemeId; name: string; primary: string; secondary: string; background: [string, string, string] }[] = [
  { id: "casino", name: "Emerald", primary: "#91C8A4", secondary: "#E3C995", background: ["#235F52", "#174B41", "#10382F"] },
  { id: "royal", name: "Royal Blue", primary: "#97BDEB", secondary: "#DEC78C", background: ["#2A4E78", "#1C395F", "#142A49"] },
  { id: "crimson", name: "Ruby Red", primary: "#E5A2AD", secondary: "#E4C398", background: ["#773C4B", "#592B3B", "#40212F"] },
  { id: "amethyst", name: "Purple Galaxy", primary: "#C8AFE9", secondary: "#E6C4A2", background: ["#65497D", "#4B3561", "#352746"] },
  { id: "obsidian", name: "Midnight Black", primary: "#B7C6CB", secondary: "#D8C793", background: ["#404F57", "#2E3D46", "#22313B"] },
  { id: "sapphire", name: "Ocean Deep", primary: "#9DDDE5", secondary: "#B9DEDD", background: ["#276575", "#1D4E62", "#153B50"] },
  { id: "championship", name: "Golden Legacy", primary: "#EFCF91", secondary: "#FFE4B0", background: ["#80613C", "#624B31", "#493827"] },
  { id: "jungle", name: "Jade Dragon", primary: "#ABDCB6", secondary: "#DCCE91", background: ["#3C6D50", "#2C553D", "#20422F"] },
  { id: "platinum", name: "Silver Elite", primary: "#D4E4E9", secondary: "#EFF4ED", background: ["#7B909A", "#5D7683", "#425F71"] },
  { id: "neon", name: "Neon Cyber", primary: "#91E9EC", secondary: "#B5D5F1", background: ["#245669", "#1B4258", "#143449"] }
];

export const TABLE_ATMOSPHERE_CATEGORIES: readonly { id: AtmosphereCategory; name: string; description: string }[] = [
  { id: "scene", name: "Scenic", description: "Illustrated worlds. The scenery is your playing surface." },
  { id: "classic", name: "Classic & Art", description: "Five tailored felt tables and five gilded Art Deco salons." }
];

const LEGACY: TableAtmospherePreset[] = [
  { id: "none", name: "Classic", description: "A traditional emerald playing table in a clean, quiet space. No scene or ambient motion.", caption: "The quiet original", category: "classic", surfaceMode: "felt", tableThemeId: "casino", environment: "calm", primary: "#94BCAA", secondary: "#D5C29A", kind: "none", rail: { ...sanctumRail, accent: "#9AA9A9" }, controlTheme: calmControls, background: ["#315E5D", "#244B50", "#193A44"] },
  { id: "arena", name: "Casino", description: "The original tournament table in an obsidian casino room with gold architecture and cool lights.", caption: "Original casino room", category: "classic", surfaceMode: "felt", tableThemeId: "casino", scene: "arena-sanctum-v6.png", environment: "sanctum", primary: "#F4C77F", secondary: "#67DDE9", kind: "lights", rail: sanctumRail, controlTheme: calmControls, background: ["#314D60", "#20394C", "#152C40"] },
];
const DECO_NAMES = ["Palm Court", "Blue Gatsby", "Ruby Cabaret", "Violet Prism", "Onyx Ballroom", "Ocean Pearl", "Sunburst", "Jade Pagoda", "Silver Screen", "Electric Arcade"];

export const TABLE_ATMOSPHERES: readonly TableAtmospherePreset[] = [
  ...SCENIC_TABLES,
  { ...SCENIC_TABLES.find(p=>p.id==="embers")!, id:"lotus", membersOnly:true, inlaidEdge:true, name:"Sakura Bridge", scene:"arena-lotus.png", caption:"Rosewood & blossoms", description:"Sakura Bridge · Sign in to unlock." },
  { ...SCENIC_TABLES.find(p=>p.id==="island")!, id:"reef", membersOnly:true, inlaidEdge:true, name:"Coral Kingdom", scene:"arena-reef.png", caption:"Undersea palace", description:"Coral Kingdom · Sign in to unlock." },
  { ...SCENIC_TABLES.find(p=>p.id==="palace")!, id:"dune", membersOnly:true, inlaidEdge:true, name:"Amber Oasis", scene:"arena-dune.png", caption:"Desert sunset", description:"Amber Oasis · Sign in to unlock." },
  { ...SCENIC_TABLES.find(p=>p.id==="aurora")!, id:"frost", membersOnly:true, inlaidEdge:true, name:"Alpine Lanterns", scene:"arena-frost.png", caption:"Snowbound chalet", description:"Alpine Lanterns · Sign in to unlock." },
  { ...SCENIC_TABLES.find(p=>p.id==="bamboo")!, id:"jade", membersOnly:true, inlaidEdge:true, name:"Jade Falls", scene:"arena-jade.png", caption:"Temple garden", description:"Jade Falls · Sign in to unlock." },
  ...(["classic", "deco"] as const).flatMap(category => SIMPLE_TABLES.map((item, index): TableAtmospherePreset => ({
    id: category === "deco" ? `deco-${item.id}` : `simple-${item.id}`,
    name: category === "deco" ? DECO_NAMES[index]! : item.name,
    description: category === "deco" ? "A luminous glass mosaic with a hand-cut gold border." : item.name + " felt with a tailored surround.",
    caption: category === "deco" ? "Art Deco salon" : "Classic club", category, surfaceMode: "felt", tableThemeId: item.id, environment: `simple-${item.id}`, primary: item.primary, secondary: item.secondary, kind: category==="deco" ? "glints" : item.id==="jungle" ? "leaves" : "lights", rail: { ...sanctumRail, accent: item.primary }, controlTheme: controls(item.background, item.secondary, "#E0EBE8", [item.background[0], item.background[2]], item.primary, item.background[1], item.background[2], item.id === "neon" ? "circuit" : item.id === "jungle" ? "natural" : "classic"), background: item.background })).filter(p=>["casino","royal","crimson","jungle","sapphire"].includes(p.tableThemeId!) === (category==="classic")))
];

export const DEFAULT_ATMOSPHERE: TableAtmosphereId = "bamboo";

export function atmosphereTint(hex: string, alpha: number): string {
  const value = parseInt(hex.slice(1), 16);
  return `rgba(${value >> 16},${(value >> 8) & 255},${value & 255},${Math.max(0, Math.min(1, alpha))})`;
}
export function normalizeAtmosphereId(value: unknown): TableAtmosphereId {
  if (value === "none" || value === "arena") return value;
  const current=TABLE_ATMOSPHERES.find(preset=>preset.id===value);
  if(current)return current.id;
  if(typeof value==="string" && /^(simple|deco)-/.test(value))return getSimpleAtmosphereId(value.split("-")[1]);
  return DEFAULT_ATMOSPHERE;
}
export function getTableAtmosphere(value: unknown): TableAtmospherePreset {
  const id = normalizeAtmosphereId(value);
  return TABLE_ATMOSPHERES.find(preset => preset.id === id) ?? LEGACY.find(preset => preset.id === id)!;
}
export function getSceneControlTheme(value: unknown): SceneControlTheme {
  return getTableAtmosphere(value).controlTheme;
}
export function getSimpleAtmosphereId(tableThemeId: unknown): TableAtmosphereId {
  return TABLE_ATMOSPHERES.find(preset => preset.surfaceMode === "felt" && preset.tableThemeId === tableThemeId)?.id ?? "simple-casino";
}

/** Quality affects decoration, never the user's selected scene or playing floor. */
export function getAtmosphereBackdrop(id: unknown, _quality: "off" | "low" | "high" = "high") {
  const preset = getTableAtmosphere(id);
  const asset = preset.scene ?? (preset.id === "none" ? undefined : preset.id + ".png");
  return {
    environment: preset.environment,
    asset,
    base: preset.background[2],
    background: preset.background,
    shade: (preset.surfaceMode === "scene" ? ["rgba(0,0,0,0)", "rgba(0,0,0,0)", "rgba(0,0,0,0.035)"] : ["rgba(0,0,0,0.04)", "rgba(0,0,0,0)", "rgba(0,0,0,0.12)"]) as [string, string, string],
    artOpacity: asset ? 1 : 0
  };
}

export function getAtmosphereRenderProfile(id: unknown, quality: "off" | "low" | "high", reducedMotion: boolean) {
  const preset = getTableAtmosphere(id);
  const enabled = preset.kind !== "none" && quality !== "off";
  return {
    enabled,
    animated: enabled && quality === "high" && !reducedMotion,
    mistCount: enabled && ["mist", "aurora", "clouds"].includes(preset.kind) ? quality === "high" ? 6 : 3 : 0,
    sparkCount: enabled && ["embers", "dust", "glints"].includes(preset.kind) ? quality === "high" ? 8 : 3 : 0,
    particleCount: enabled && preset.kind !== "lights" ? quality === "high" ? preset.kind === "embers" ? 14 : 10 : 3 : 0,
    ribbonCount: enabled && ["aurora", "clouds"].includes(preset.kind) ? quality === "high" ? 3 : 1 : 0,
    intensity: quality === "high" ? 1 : 0.65
  };
}
