import {royalCatalog} from "@getaway-cards/shared";
export type TableEffectsQuality = "off" | "low" | "high";
export { TABLE_ATMOSPHERES, DEFAULT_ATMOSPHERE, getTableAtmosphere, normalizeAtmosphereId } from "./tableAtmosphere";
export type { TableAtmosphereId, TableAtmospherePreset } from "./tableAtmosphere";

export interface MobileTableTheme {
  id: string;
  name: string;
  description: string;
  body: [string, string, string, string];
  bodyEdge: string;
  rail: [string, string, string];
  railHighlight: string;
  metal: [string, string, string, string];
  metalSoft: string;
  surface: [string, string, string, string];
  surfaceEdge: string;
  surfaceHighlight: string;
  innerBorder: string;
  ambient: string;
  watermark: string;
  environment: [string, string, string];
  texture: "felt" | "speck" | "ornament" | "circuit" | "clean";
}

export const MOBILE_TABLE_THEMES: MobileTableTheme[] = [
  {
    id: "casino",
    name: "Emerald Royale",
    description: "Woven emerald velvet, burgundy lacquer and antique brass",
    body: ["#080F0D", "#321E21", "#180D13", "#070E0C"],
    bodyEdge: "#070C0A",
    rail: ["#241418", "#58303A", "#1B1115"],
    railHighlight: "rgba(238,200,155,0.2)",
    metal: ["#665037", "#E8C589", "#B18C54", "#4B3623"],
    metalSoft: "rgba(232,197,137,0.2)",
    surface: ["#07392F", "#105B47", "#1B6A50", "#093A31"],
    surfaceEdge: "#082D26",
    surfaceHighlight: "rgba(173,228,191,0.045)",
    innerBorder: "rgba(232,197,137,0.3)",
    ambient: "rgba(124,204,170,0.04)",
    watermark: "rgba(199,232,210,0.06)",
    environment: ["#061411", "#112B24", "#100D13"],
    texture: "felt"
  },
  {
    id: "royal",
    name: "Royal Blue",
    description: "Royal navy cloth with ebony and brass",
    body: ["#030509", "#111a29", "#050912", "#010204"],
    bodyEdge: "#020409",
    rail: ["#080d18", "#263550", "#060a11"],
    railHighlight: "rgba(165,203,255,0.28)",
    metal: ["#66440f", "#e7c45e", "#987019", "#3e2907"],
    metalSoft: "rgba(238,204,108,0.34)",
    surface: ["#081630", "#123d78", "#1e56a0", "#071832"],
    surfaceEdge: "#040d20",
    surfaceHighlight: "rgba(135,191,255,0.12)",
    innerBorder: "rgba(242,210,124,0.52)",
    ambient: "rgba(75,149,255,0.12)",
    watermark: "rgba(3,11,32,0.28)",
    environment: ["#010207", "#071126", "#020309"],
    texture: "felt"
  },
  {
    id: "crimson",
    name: "Ruby Red",
    description: "Burgundy felt with black lacquer and rose gold",
    body: ["#070204", "#261017", "#0c0407", "#020102"],
    bodyEdge: "#070204",
    rail: ["#16070c", "#54202c", "#100408"],
    railHighlight: "rgba(255,164,170,0.24)",
    metal: ["#6d321d", "#e6a27e", "#9b5032", "#3d160d"],
    metalSoft: "rgba(245,172,137,0.34)",
    surface: ["#310817", "#75112d", "#9b1a3c", "#380918"],
    surfaceEdge: "#22050f",
    surfaceHighlight: "rgba(255,150,174,0.11)",
    innerBorder: "rgba(242,166,133,0.5)",
    ambient: "rgba(255,72,120,0.1)",
    watermark: "rgba(41,2,14,0.28)",
    environment: ["#040102", "#17050b", "#040102"],
    texture: "felt"
  },
  {
    id: "amethyst",
    name: "Purple Galaxy",
    description: "Deep violet cloth with restrained starlight",
    body: ["#050307", "#1d1029", "#0a0610", "#020103"],
    bodyEdge: "#050207",
    rail: ["#100719", "#3c2055", "#0b0511"],
    railHighlight: "rgba(205,157,255,0.26)",
    metal: ["#342048", "#b58ae7", "#68438c", "#20132f"],
    metalSoft: "rgba(196,142,255,0.32)",
    surface: ["#160824", "#3c1760", "#54237d", "#170a29"],
    surfaceEdge: "#0d0617",
    surfaceHighlight: "rgba(220,170,255,0.11)",
    innerBorder: "rgba(196,143,255,0.46)",
    ambient: "rgba(166,84,255,0.12)",
    watermark: "rgba(12,3,24,0.3)",
    environment: ["#020103", "#0e0618", "#020103"],
    texture: "speck"
  },
  {
    id: "obsidian",
    name: "Midnight Black",
    description: "Obsidian cloth with quiet platinum trim",
    body: ["#030405", "#1c2227", "#090b0e", "#010203"],
    bodyEdge: "#010203",
    rail: ["#07090b", "#282f35", "#050607"],
    railHighlight: "rgba(255,255,255,0.22)",
    metal: ["#3e4449", "#d8e0e5", "#777f85", "#292d31"],
    metalSoft: "rgba(230,239,244,0.3)",
    surface: ["#080b0d", "#191f23", "#252c30", "#090c0e"],
    surfaceEdge: "#040607",
    surfaceHighlight: "rgba(255,255,255,0.075)",
    innerBorder: "rgba(220,230,236,0.38)",
    ambient: "rgba(206,230,242,0.07)",
    watermark: "rgba(0,0,0,0.32)",
    environment: ["#010102", "#080a0d", "#010102"],
    texture: "clean"
  },
  {
    id: "sapphire",
    name: "Ocean Deep",
    description: "Dark teal felt, navy rail and silver accents",
    body: ["#020609", "#0c2430", "#041017", "#010304"],
    bodyEdge: "#02070a",
    rail: ["#06141b", "#123d4b", "#041017"],
    railHighlight: "rgba(117,240,255,0.24)",
    metal: ["#38545b", "#bce2e6", "#678b90", "#23373b"],
    metalSoft: "rgba(155,237,244,0.32)",
    surface: ["#033038", "#076273", "#078094", "#04323d"],
    surfaceEdge: "#021e25",
    surfaceHighlight: "rgba(129,247,255,0.12)",
    innerBorder: "rgba(166,235,240,0.46)",
    ambient: "rgba(58,221,238,0.11)",
    watermark: "rgba(0,29,36,0.29)",
    environment: ["#010304", "#04151d", "#010405"],
    texture: "felt"
  },
  {
    id: "championship",
    name: "Golden Legacy",
    description: "Bronze cloth, walnut body and heirloom gold",
    body: ["#090503", "#512d11", "#211006", "#030201"],
    bodyEdge: "#100704",
    rail: ["#2a1408", "#74401b", "#1c0c04"],
    railHighlight: "rgba(255,205,107,0.34)",
    metal: ["#69400a", "#f2cd5d", "#aa7015", "#4b2b06"],
    metalSoft: "rgba(255,217,116,0.38)",
    surface: ["#3a2108", "#765016", "#936921", "#3c260a"],
    surfaceEdge: "#281603",
    surfaceHighlight: "rgba(255,225,145,0.1)",
    innerBorder: "rgba(255,218,106,0.55)",
    ambient: "rgba(255,176,65,0.1)",
    watermark: "rgba(40,20,1,0.27)",
    environment: ["#030201", "#160d04", "#030201"],
    texture: "ornament"
  },
  {
    id: "jungle",
    name: "Jade Dragon",
    description: "Rich jade, black lacquer and antique gold",
    body: ["#020604", "#101c15", "#050a07", "#010201"],
    bodyEdge: "#010302",
    rail: ["#050c08", "#1c3829", "#040806"],
    railHighlight: "rgba(126,255,188,0.22)",
    metal: ["#51420d", "#d3b957", "#82701c", "#312707"],
    metalSoft: "rgba(220,194,91,0.32)",
    surface: ["#043822", "#08724b", "#079360", "#043b28"],
    surfaceEdge: "#022719",
    surfaceHighlight: "rgba(135,255,201,0.11)",
    innerBorder: "rgba(218,192,91,0.5)",
    ambient: "rgba(55,238,158,0.1)",
    watermark: "rgba(0,36,21,0.28)",
    environment: ["#010302", "#06130c", "#010302"],
    texture: "ornament"
  },
  {
    id: "platinum",
    name: "Silver Elite",
    description: "Cool silver cloth with graphite and chrome",
    body: ["#080a0c", "#353b40", "#15191d", "#030405"],
    bodyEdge: "#090b0d",
    rail: ["#1c2125", "#555d63", "#161a1e"],
    railHighlight: "rgba(255,255,255,0.32)",
    metal: ["#4e555b", "#eef3f5", "#959da3", "#34393d"],
    metalSoft: "rgba(240,248,250,0.36)",
    surface: ["#858f96", "#c0c8cb", "#aeb8bc", "#747f86"],
    surfaceEdge: "#606a70",
    surfaceHighlight: "rgba(255,255,255,0.14)",
    innerBorder: "rgba(255,255,255,0.55)",
    ambient: "rgba(226,245,255,0.1)",
    watermark: "rgba(54,64,70,0.15)",
    environment: ["#020304", "#101417", "#020304"],
    texture: "clean"
  },
  {
    id: "neon",
    name: "Neon Cyber",
    description: "Dark navy cloth with controlled cyan circuitry",
    body: ["#010306", "#07151d", "#02080c", "#010203"],
    bodyEdge: "#010306",
    rail: ["#02080c", "#0a2630", "#02070a"],
    railHighlight: "rgba(73,234,255,0.29)",
    metal: ["#093a43", "#45e2ec", "#148695", "#06262d"],
    metalSoft: "rgba(62,226,239,0.34)",
    surface: ["#03101d", "#062c43", "#06405a", "#031320"],
    surfaceEdge: "#020a12",
    surfaceHighlight: "rgba(72,224,255,0.12)",
    innerBorder: "rgba(61,230,244,0.48)",
    ambient: "rgba(35,217,244,0.12)",
    watermark: "rgba(0,7,17,0.31)",
    environment: ["#010204", "#031019", "#010204"],
    texture: "circuit"
  }
];

export interface MobileCardTheme {
  id: string;
  name: string;
  description: string;
  face: [string, string, string];
  red: string;
  black: string;
  border: string;
  accent: string;
  court: string;
  courtInk: string;
  indexScale: number;
  pipScale: number;
  doubleIndex: boolean;
  ornament: "classic" | "clean" | "regal" | "prestige" | "digital" | "jade" | "vintage" | "sunset" | "ocean" | "galaxy" | "minimal" | "elite";
}

export const MOBILE_CARD_THEMES: MobileCardTheme[] = [
  { id: "classic", name: "Royal Ivory", description: "Clean numbers. Original royal faces.", face: ["#FFFDF8", "#FFFBF1", "#F3EBDC"], red: "#B5263E", black: "#172D2A", border: "rgba(74,64,44,0.28)", accent: "#C49A53", court: "#F5EAD1", courtInk: "#172D2A", indexScale: 1.08, pipScale: 1, doubleIndex: true, ornament: "classic" },
  { id: "modern", name: "Modern Clean", description: "Oversized sans-serif ranks and a single suit", face: ["#fffef9", "#f8faf8", "#e9eeeb"], red: "#c82f3b", black: "#101923", border: "rgba(19,31,38,0.2)", accent: "#2b8d6c", court: "#edf4f0", courtInk: "#162a26", indexScale: 1.12, pipScale: 0.94, doubleIndex: false, ornament: "clean" },
  { id: "royal", name: "Royal Gold", description: "Traditional pip layouts and gold filigree", face: ["#fff9e8", "#f5e8c4", "#dfc986"], red: "#9e2030", black: "#201a14", border: "rgba(139,95,18,0.58)", accent: "#b98417", court: "#ead191", courtInk: "#33220b", indexScale: 1, pipScale: 0.96, doubleIndex: true, ornament: "regal" },
  { id: "black", name: "Black Prestige", description: "Near-black stock with ivory and gold", face: ["#202020", "#0e1011", "#050607"], red: "#ff7882", black: "#f2e9d0", border: "rgba(235,193,82,0.76)", accent: "#e5bc54", court: "#292515", courtInk: "#fff0bd", indexScale: 1.04, pipScale: 0.98, doubleIndex: true, ornament: "prestige" },
  { id: "midnight", name: "Neo Midnight", description: "Monospaced ranks and cyan corner brackets", face: ["#17263b", "#091525", "#030912"], red: "#ff8994", black: "#d9f5ff", border: "rgba(95,211,236,0.66)", accent: "#6ee7f2", court: "#102c3a", courtInk: "#dcfaff", indexScale: 1.08, pipScale: 0.94, doubleIndex: false, ornament: "digital" },
  { id: "jade", name: "Jade", description: "Mint enamel with a diamond seal", face: ["#e3ffdd", "#a0e7c1", "#64c8a0"], red: "#a72c37", black: "#093c2c", border: "rgba(20,105,72,0.52)", accent: "#b19331", court: "#d8eadb", courtInk: "#104c38", indexScale: 1, pipScale: 0.98, doubleIndex: true, ornament: "jade" },
  { id: "vintage", name: "Vintage", description: "Aged ivory with refined printed character", face: ["#f8edcf", "#ead9af", "#d8c18e"], red: "#982e32", black: "#2e2922", border: "rgba(93,67,30,0.4)", accent: "#8b6a31", court: "#dec590", courtInk: "#40311e", indexScale: 0.96, pipScale: 0.96, doubleIndex: true, ornament: "vintage" },
  { id: "sunset", name: "Sunset", description: "Coral dunes on warm apricot", face: ["#fff4cb", "#ffd09b", "#ffac84"], red: "#90202b", black: "#253141", border: "rgba(185,92,53,0.42)", accent: "#c47738", court: "#f2c5a0", courtInk: "#54322e", indexScale: 1.03, pipScale: 1, doubleIndex: true, ornament: "sunset" },
  { id: "ocean", name: "Ocean", description: "Counted pips on layered blue waves", face: ["#e6fbff", "#ade4ff", "#81c4ea"], red: "#971434", black: "#07394b", border: "rgba(31,126,150,0.46)", accent: "#248ca2", court: "#d1e9ed", courtInk: "#0b5163", indexScale: 1.03, pipScale: 0.98, doubleIndex: true, ornament: "ocean" },
  { id: "galaxy", name: "Galaxy", description: "Purple-black stock with subtle stellar detail", face: ["#2b183d", "#160b24", "#09040f"], red: "#ff8db1", black: "#eadcff", border: "rgba(187,124,255,0.62)", accent: "#c399ff", court: "#301a48", courtInk: "#f4e9ff", indexScale: 1.04, pipScale: 0.94, doubleIndex: true, ornament: "galaxy" },
  { id: "minimal", name: "Minimal", description: "Accessibility-first rank and suit clarity", face: ["#ffffff", "#f7f8f6", "#e9ece8"], red: "#c12631", black: "#0d1417", border: "rgba(13,20,23,0.26)", accent: "#66716d", court: "transparent", courtInk: "#111918", indexScale: 1.2, pipScale: 1.06, doubleIndex: false, ornament: "minimal" },
  { id: "elite", name: "Elite White", description: "Large serif ranks and silver corner brackets", face: ["#ffffff", "#f2f5f6", "#dfe5e7"], red: "#ad2734", black: "#17212a", border: "rgba(119,135,145,0.58)", accent: "#8f9ba3", court: "#e6ecee", courtInk: "#26333c", indexScale: 1.06, pipScale: 0.98, doubleIndex: true, ornament: "elite" }
];

export interface MobileCardBackTheme {
  id: string;
  name: string;
  face: [string, string, string];
  edge: string;
  inner: string;
  mark: string;
  pattern: string;
}

export const MOBILE_CARD_BACK_THEMES: MobileCardBackTheme[] = [
  { id: "emerald-bt", name: "Royal Engraving", face: ["#63253A", "#361625", "#1A0E17"], edge: "#D0AA68", inner: "rgba(232,197,137,0.3)", mark: "#F4D8A4", pattern: "#9B5B62" },
  { id: "royal-blue-bt", name: "Royal Blue BT", face: ["#174f98", "#0a2b5d", "#03152f"], edge: "#d9b84f", inner: "rgba(129,190,255,0.34)", mark: "#f0d373", pattern: "#286fbd" },
  { id: "ruby-bt", name: "Ruby BT", face: ["#941f43", "#571128", "#270713"], edge: "#e0aa66", inner: "rgba(255,137,165,0.28)", mark: "#f0c27d", pattern: "#ba3159" },
  { id: "purple-bt", name: "Purple BT", face: ["#633094", "#32164f", "#160824"], edge: "#c69ae8", inner: "rgba(209,153,255,0.28)", mark: "#ead4ff", pattern: "#7f48ad" },
  { id: "black-gold-bt", name: "Black Gold BT", face: ["#232323", "#0d0e0e", "#030404"], edge: "#e1bb53", inner: "rgba(224,187,83,0.26)", mark: "#f1d474", pattern: "#51431e" },
  { id: "teal-bt", name: "Teal BT", face: ["#087583", "#03434d", "#021f25"], edge: "#a9e7e9", inner: "rgba(91,231,240,0.28)", mark: "#d2f8f8", pattern: "#1198a7" },
  { id: "gold-bt", name: "Gold BT", face: ["#a87818", "#63420b", "#2e1c04"], edge: "#fff0a0", inner: "rgba(255,230,132,0.32)", mark: "#fff2ac", pattern: "#c89c32" },
  { id: "silver-bt", name: "Silver BT", face: ["#73808a", "#3d474e", "#1b2125"], edge: "#edf5f7", inner: "rgba(229,244,248,0.3)", mark: "#ffffff", pattern: "#909ca4" }
];

export const getTableTheme = (id?: string) => MOBILE_TABLE_THEMES.find((theme) => theme.id === id) ?? MOBILE_TABLE_THEMES[0]!;
export const getCardTheme = (id?: string) => MOBILE_CARD_THEMES.find((theme) => theme.id === id) ?? MOBILE_CARD_THEMES[0]!;
const collectorBacks:MobileCardBackTheme[]=royalCatalog.filter(i=>i.kind==="back").map(i=>({id:i.id,name:i.name,face:[i.base,"#191435","#080e1e"],edge:i.color,inner:i.color+"66",mark:i.color,pattern:i.base}));
export const getCardBackTheme = (id?: string) => collectorBacks.find(t=>t.id===id) ?? MOBILE_CARD_BACK_THEMES.find((theme) => theme.id === id) ?? MOBILE_CARD_BACK_THEMES[0]!;

export function cardThemeForServer(id: string): string {
  if (["classic", "royal", "midnight", "minimal"].includes(id)) return id;
  if (id === "modern" || id === "elite") return "minimal";
  if (id === "black") return "carbon";
  if (id === "galaxy") return "neon";
  if (id === "vintage" || id === "sunset") return "heritage";
  return "championship";
}
