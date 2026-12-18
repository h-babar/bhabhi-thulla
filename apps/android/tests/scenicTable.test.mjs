import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

import { getSeatPlan } from "../src/game/seatLayout.ts";
import { getCompactTableLayout, getCompactTrickPoint } from "../src/game/tableLayout.ts";
import { getSceneControlTheme, getTableAtmosphere, TABLE_ATMOSPHERES } from "../src/theme/tableAtmosphere.ts";

const children = node => [node?.props?.children].flat(Infinity).filter(value => value && typeof value === "object");
const style = node => Object.assign({}, ...[node.props.style].flat(Infinity).filter(Boolean));
function all(node) { return [node, ...children(node).flatMap(all)]; }
function expand(node) {
  if (!node || typeof node !== "object") return node;
  if (typeof node.type === "function") return expand(node.type(node.props));
  return { ...node, props: { ...node.props, children: [node.props.children].flat(Infinity).map(expand) } };
}

function components() {
  const themeCalls = [];
  const themes = new Map();
  const theme = id => {
    themeCalls.push(id);
    if (!themes.has(id)) themes.set(id, {
      id, bodyEdge: "#112233", body: ["#112233", "#223344", "#334455", "#445566"], rail: ["#112233", "#223344", "#334455"], innerBorder: "#334455", metalSoft: "#556677", metal: ["#112233", "#334455", "#556677", "#778899"],
      surfaceEdge: "#113344", surface: ["#114455", "#225566", "#336677", "#447788"], surfaceHighlight: "rgba(255,255,255,.05)", watermark: "rgba(255,255,255,.1)", texture: "clean"
    });
    return themes.get(id);
  };
  const react = { memo: value => value, useMemo: callback => callback(), useEffect: () => {}, useRef: value => ({ current: value }), useState: value => [typeof value === "function" ? value() : value, () => {}] };
  const modules = {
    react,
    "react/jsx-runtime": { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }), Fragment: "Fragment" },
    "@expo/vector-icons": { MaterialCommunityIcons: "Icon" },
    "expo-linear-gradient": { LinearGradient: "LinearGradient" },
    "@/store/appearanceStore":{LASERS:{Mint:"#89efdd"},useAppearanceStore:select=>select({laser:"Mint",entrance:"Crown"})},
    "./SalonInlay": { SalonInlay:"SalonInlay",inlays:{} },
    "react-native": { View: "View", Text: "Text", Image: "Image", StyleSheet: { create: styles => styles, absoluteFill: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 } }, Animated: { View: "AnimatedView", Value: class { interpolate() { return 0; } } } },
    "react-native-reanimated": { default: { View: "AnimatedView" }, FadeIn: { duration: () => ({}) }, useReducedMotion: () => false },
    "@/game/seatLayout": { getSeatPlan }, "@/game/tableLayout": { getCompactTableLayout },
    "@/theme/gameAppearance": { getTableTheme: theme },
    "@/theme/tableAtmosphere": { getTableAtmosphere, getSceneControlTheme },
    "@/components/game/CenterTrick": { CenterTrick: "CenterTrick" },
    "@/components/game/DealAnimationLayer": { DealAnimationLayer: "DealAnimationLayer" },
    "@/components/game/PlayerHand": { PlayerHand: "PlayerHand" },
    "@/components/game/PlayerSeat": { PlayerSeat: "PlayerSeat" },
    "@/components/game/TableAtmosphere": { TableAtmosphere: "TableAtmosphere" },
    "@/components/game/OpponentHand": { OpponentHand: "OpponentHand" },
    "@/components/ui/PlayerAvatar": { PlayerAvatar: "PlayerAvatar" },
    "@/components/game/PlayerWinCelebration": { PlayerWinCelebration: "PlayerWinCelebration" }
  };
  function load(name) {
    const source = readFileSync(new URL(`../src/components/game/${name}.tsx`, import.meta.url), "utf8");
    const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
    const module = { exports: {} };
    vm.runInNewContext(compiled, { module, exports: module.exports, require: id => {
      if (id.endsWith(".webp")) return id;
      assert.ok(Object.hasOwn(modules, id), `Unexpected dependency ${id}`);
      return modules[id];
    } });
    return module.exports[name];
  }
  return { table: load("LandscapeGameTable"), seat: load("PlayerSeat"), themeCalls };
}

const { table, seat, themeCalls } = components();
const scenes = TABLE_ATMOSPHERES.filter(preset => preset.surfaceMode === "scene");
const makeState = count => ({ status: "playing", matchId: "match", round: 1, players: Array.from({ length: count }, (_, i) => ({ id: `p${i}`, username: `Player ${i + 1}`, isYou: i === 0, handCount: 7, connectionState: "online", controlState: "human" })), escapeOrder: [], trick: [], activePlayerId: "p0" });

test("every scenic table exposes the illustrated centre without painted felt, hardware or wordmarks", () => {
  assert.equal(scenes.length, 15);
  for (const preset of scenes) for (const effectsQuality of ["high", "off"]) {
    const tree = table({ state: makeState(6), hand: [], width: 800, height: 330, compact: true, atmosphereId: preset.id, effectsQuality, onSelectCard() {} });
    assert.equal(tree.props.testID, "scene-table-layout");
    assert.equal(style(tree).backgroundColor, "transparent");
    assert.equal(style(tree).borderColor, "transparent");
    assert.equal(style(tree).elevation, 0);
    const nodes = all(tree);
    assert.equal(nodes.filter(node => node.type === "Image" || node.type === "TableAtmosphere" || node.type === "Text").length, 0);
    assert.equal(nodes.filter(node => node.type === "LinearGradient").length, 0, "the illustrated floor stays unobstructed");
    assert.equal(nodes.filter(n=>n.props?.testID==="scenic-inlaid-edge").length,preset.membersOnly?1:0);
    const frame = nodes.find(node => node.props?.testID === "table-coordinate-frame");
    assert.equal(style(frame).borderColor, "transparent");
    assert.equal(style(frame).margin, 17);
    assert.equal(style(frame).borderWidth, 1, "retain the original coordinate box");
  }
});

test("felt presets still paint a real table and honour their selected table theme", () => {
  for (const preset of TABLE_ATMOSPHERES.filter(preset => preset.surfaceMode === "felt")) {
    const tree = table({ state: makeState(4), hand: [], width: 900, height: 400, compact: true, atmosphereId: preset.id, themeId: "royal", onSelectCard() {} });
    assert.equal(tree.props.testID, "felt-table-layout");
    assert.equal(themeCalls.at(-1), preset.tableThemeId ?? "royal");
    assert.ok(all(tree).filter(node => node.type === "LinearGradient").length > 4);
    assert.equal(all(tree).filter(node => node.props?.testID === "scene-hand-underlay").length, 0);
  }
});

for (const count of [4, 5, 6]) for (const [width, height] of [[620, 280], [860, 350], [1180, 510]]) {
  test(`${count} scenic seats at ${width}x${height} preserve card geometry and hand actions`, () => {
    const state = makeState(count);
    const select = () => {};
    const play = () => {};
    const props = { state, hand: [{ id: "AS" }], width, height, compact: true, selectedCardId: "AS", onSelectCard: select, onDoublePlayCard: play };
    const felt = all(table({ ...props, atmosphereId: "none" }));
    const scenic = all(table({ ...props, atmosphereId: "mist" }));
    const seats = scenic.filter(node => node.type === "PlayerSeat");
    const classicSeats = felt.filter(node => node.type === "PlayerSeat");
    assert.equal(seats.length, count);
    assert.equal(new Set(seats.map(node => node.props.seat.slot)).size, count);
    seats.forEach((node, index) => {
      assert.deepEqual(node.props.seat, classicSeats[index].props.seat);
      assert.equal(node.props.localTop, classicSeats[index].props.localTop);
      const decorated = expand(seat(node.props));
      const plain = expand(seat({ ...node.props, scenePalette: undefined }));
      assert.deepEqual(style(decorated), style(plain), "chairs do not move player seats");
      const decoratedNodes = all(decorated);
      assert.equal(decoratedNodes.filter(item => item.props?.testID === "scenic-player-chair").length, 1);
      const avatar = decoratedNodes.find(item => item.type === "PlayerAvatar");
      const back = decoratedNodes.find(item => item.props?.testID === "scenic-chair-back");
      const plinth = decoratedNodes.find(item => item.props?.testID === "scenic-chair-plinth");
      assert.ok(style(back).width <= avatar.props.size + 12);
      assert.ok(style(plinth).width <= avatar.props.size + 19, "chair furniture stays within the existing podium footprint");
      const opponent = decoratedNodes.find(item => item.type === "OpponentHand");
      if (!node.props.isLocal) assert.deepEqual(opponent.props, all(plain).find(item => item.type === "OpponentHand").props);
    });
    const trick = scenic.find(node => node.type === "CenterTrick");
    assert.equal(trick.props.tableWidth, width - 36);
    assert.equal(trick.props.tableHeight, height - 36);
    assert.deepEqual(trick.props.assignments, felt.find(node => node.type === "CenterTrick").props.assignments);
    const layout = getCompactTableLayout(width - 36, height - 36);
    for (const { seat } of trick.props.assignments) {
      const point = getCompactTrickPoint(seat.slot, count, layout);
      assert.ok(point.y + layout.trickCardWidth * 0.7 < layout.handSafeTop);
      assert.ok(point.x - layout.trickCardWidth / 2 > 0 && point.x + layout.trickCardWidth / 2 < width - 36);
    }
    const hand = scenic.find(node => node.type === "PlayerHand");
    assert.equal(hand.props.width, width - 36);
    assert.equal(hand.props.onSelect, select);
    assert.equal(hand.props.onDoublePlay, play);
    assert.equal(hand.props.selectedCardId, "AS");
  });
}

const luminance = hex => hex.slice(1).match(/../g).reduce((sum, channel, index) => {
  const value = parseInt(channel, 16) / 255;
  return sum + (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4) * [0.2126, 0.7152, 0.0722][index];
}, 0);
const contrast = (a, b) => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05);

test("scenic player names, status and counts remain readable for every material", () => {
  for (const preset of scenes) {
    const palette = getSceneControlTheme(preset.id);
    for (const foreground of [palette.foreground, palette.muted]) for (const background of palette.seat) {
      assert.ok(contrast(foreground, background) >= 4.5, `${preset.id}: ${foreground} on ${background} needs 4.5:1 for small seat text`);
    }
    const player = makeState(4).players[0];
    for (const extra of [{}, { active: true }, { turnAttention: true }, { escapeRank: 1 }, { player: { ...player, handCount: 2 } }]) {
      const tree = expand(seat({ player, seat: getSeatPlan(4).local, active: false, compact: true, crowded: false, isLocal: true, localTop: 240, scenePalette: palette, ...extra }));
      const plate = children(tree)[0];
      const backgrounds = children(plate).find(node => node.type === "LinearGradient").props.colors;
      const text = all(plate).filter(node => node.type === "Text");
      for (const label of text) for (const background of backgrounds) assert.ok(contrast(style(label).color, background) >= 4.5, `${preset.id}: rendered seat label fails contrast`);
      const badge = all(tree).find(node => node.type === "LinearGradient" && children(node).some(child => child.type === "Text"));
      const badgeText = children(badge).find(node => node.type === "Text");
      for (const background of badge.props.colors) assert.ok(contrast(style(badgeText).color, background) >= 4.5, `${preset.id}: rendered card-count badge fails contrast`);
    }
  }
});

test("new rooms centre the side seats and keep the upper row clear of the corners",()=>{
  for(const {id} of scenes.filter(s=>s.membersOnly))for(const width of [560,800,1080]){
    const nodes=all(table({state:makeState(6),hand:[],width,height:320,compact:true,atmosphereId:id,onSelectCard(){}}));
    const seats=nodes.filter(n=>n.type==="PlayerSeat").map(n=>n.props.seat);
    const seatAt=slot=>seats.find(s=>s.slot===slot);
    assert.equal(seatAt("right").y,50);
    assert.equal(seatAt("left").y,50);
    assert.ok(seatAt("topLeft").x>25);
    assert.ok(seatAt("topRight").x<75);
    assert.ok((50-seatAt("topLeft").x)*(width-36)/100>=115);
  }
});
