import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import * as moments from "../src/game/tableMoments.ts";
import ts from "typescript";
import { atmosphereTint, DEFAULT_ATMOSPHERE, getAtmosphereBackdrop, getAtmosphereRenderProfile, getTableAtmosphere, TABLE_ATMOSPHERES } from "../src/theme/tableAtmosphere.ts";

// Exercise the actual component effects with a small hook/native-animation
// harness. No renderer or real clock is needed to verify compositor cleanup.
function component(file, { atmosphereId=DEFAULT_ATMOSPHERE, clock = {}, systemReducedMotion = false, viewport = { width: 900, height: 400 } } = {}) {
  const state = [];
  const refs = [];
  const effects = [];
  const listeners = new Set();
  const stats = { starts: 0, stops: 0, interaction: [], timings: [] };
  let stateIndex = 0, refIndex = 0, effectIndex = 0;
  let focused = true, focusCallback, focusCleanup;
  let latestProps;
  const equal = (a, b) => a && b && a.length === b.length && a.every((value, index) => Object.is(value, b[index]));
  const react = {
    memo: value => value,
    useCallback: value => value,
    useRef: value => refs[refIndex++] ?? (refs[refIndex - 1] = { current: value }),
    useState: initial => {
      const index = stateIndex++;
      if (!(index in state)) state[index] = typeof initial === "function" ? initial() : initial;
      return [state[index], value => { state[index] = typeof value === "function" ? value(state[index]) : value; }];
    },
    useEffect: (callback, dependencies) => {
      const index = effectIndex++;
      if (equal(effects[index]?.dependencies, dependencies)) return;
      effects[index]?.cleanup?.();
      effects[index] = { dependencies, cleanup: callback() };
    }
  };
  const dependencies = {
    react,
    "react/jsx-runtime": { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }), Fragment: "Fragment" },
    "expo-linear-gradient": { LinearGradient: "LinearGradient" },
    "expo-router": { useFocusEffect: callback => {
      focusCleanup?.(); focusCleanup = undefined;
      focusCallback = callback;
      if (focused) focusCleanup = callback();
    } },
    "react-native-reanimated": { useReducedMotion: () => systemReducedMotion },
    "./SalonInlay": { SalonInlay:"SalonInlay",inlays:{"deco-obsidian":99} },
    "react-native": {
      View: "View", Image: "Image", useWindowDimensions: () => viewport,
      AppState: { currentState: "active", addEventListener: (_event, callback) => {
        listeners.add(callback); return { remove: () => listeners.delete(callback) };
      } },
      StyleSheet: { create: value => value, absoluteFill: {} }, Easing: { sin: value => value, linear: value => value, inOut: value => value },
      Animated: { View: "AnimatedView", Value: class { setValue() {} stopAnimation() {} interpolate(value) { return {...value,interpolate:next=>next}; } },
        timing: (_value, options) => { stats.interaction.push(options.isInteraction); stats.timings.push(options); return { start() {} }; },
        loop: () => ({ start: () => { stats.starts++; }, stop: () => { stats.stops++; } }) }
    },
    "@expo/vector-icons": { MaterialCommunityIcons: "Icon" },
    "@/game/tableMoments": moments,
    "@/theme/tokens": { colors: {} },
    "@/components/game/CelebrationFireworks": { CelebrationFireworks: "Fireworks" },
    "./ArenaBackdrop": { tableArtwork: id => getAtmosphereBackdrop(id).asset },
    "@/store/useTableAccess": { useTableAccess:()=>({id:atmosphereId,member:true}) },
    "@/store/appearanceStore": { useAppearanceStore: selector => selector({ atmosphereId }) },
    "@/theme/tableAtmosphere": { DEFAULT_ATMOSPHERE, getTableAtmosphere, getAtmosphereBackdrop, getAtmosphereRenderProfile, atmosphereTint },
    "@/components/game/ArenaEnvironment": { ArenaEnvironment: "ArenaEnvironment" }
  };
  const source = readFileSync(new URL(`../src/components/game/${file}.tsx`, import.meta.url), "utf8");
  const module = { exports: {} };
  const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
  vm.runInNewContext(compiled, { ...clock, module, exports: module.exports, require: name => {
    if (name.endsWith(".png")) return name;
    assert.ok(Object.hasOwn(dependencies, name), `Unexpected dependency: ${name}`);
    return dependencies[name];
  } });
  return {
    stats,
    child(node) { return node.type(node.props); },
    render(props = latestProps) { latestProps = props; stateIndex = refIndex = effectIndex = 0; return module.exports[file](props); },
    focus(value) {
      focused = value; focusCleanup?.(); focusCleanup = undefined;
      if (focused) focusCleanup = focusCallback?.();
    },
    app(value) { for (const listener of listeners) listener(value); },
    unmount() { focusCleanup?.(); focusCleanup = undefined; for (const effect of effects) effect?.cleanup?.(); }
  };
}

test("room motion stops when its route blurs and only resumes while focused and foreground", () => {
  const room = component("ArenaEnvironment");
  room.render({ id: "arena", quality: "high" });
  assert.equal(room.stats.starts, 1);
  room.focus(false);
  assert.equal(room.stats.stops, 1);
  room.app("background"); room.render();
  room.focus(true);
  assert.equal(room.stats.starts, 1);
  room.app("active"); room.render();
  assert.equal(room.stats.starts, 2);
  room.unmount();
  assert.equal(room.stats.stops, 2);
  assert.ok(room.stats.interaction.every(value => value === false));
});

function nodes(tree) {
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  if (!tree || typeof tree !== "object" || !tree.props) return [];
  return [tree, ...nodes(tree.props.children)];
}
const flattenStyle = style => Object.assign({}, ...(Array.isArray(style) ? style.flat(Infinity).filter(Boolean) : [style]));

test("all scenic motions release native loops on opt-out, quality change and unmount", () => {
  const durations = new Set();
  for (const id of ["mist", "aurora", "embers", "palace", "island", "library", "bamboo", "sky", "rooftop", "cosmos"]) {
    const room = component("ArenaEnvironment");
    room.render({ id, quality: "high" });
    assert.equal(room.stats.starts, 1);
    durations.add(room.stats.timings[0].duration);
    assert.equal(room.stats.timings[0].useNativeDriver, true);
    room.render({ id, quality: "high", active: false });
    assert.equal(room.stats.stops, 1);
    room.render({ id, quality: "high", reducedMotion: true });
    room.render({ id, quality: "low" });
    room.render({ id, quality: "off" });
    assert.equal(room.stats.starts, 1);
    room.render({ id, quality: "high" });
    assert.equal(room.stats.starts, 2);
    room.unmount();
    assert.equal(room.stats.stops, 2);
  }
  assert.equal(durations.size, 10, "each scene has a different pace");
});

test("system reduced motion leaves every scene still and classic calm allocates no loop", () => {
  for (const { id, kind } of TABLE_ATMOSPHERES) {
    const room = component("ArenaEnvironment", { systemReducedMotion: true });
    const tree = room.render({ id, quality: "high" });
    assert.equal(room.stats.starts, 0);
    assert.equal(tree === null, kind === "none");
    room.unmount();
  }
});

test("garden petals, observatory snow and terrace lanterns remain within clipped edge bands", () => {
  for (const [id, shapes] of [["mist", ["petal", "firefly"]], ["aurora", ["snow", "star"]], ["embers", ["lantern", "fleck"]]]) {
    const room = component("ArenaEnvironment");
    const tree = room.render({ id, quality: "high" });
    const all = nodes(tree);
    const edges = all.filter(node => node.props.testID?.startsWith("arena-edge-"));
    assert.equal(edges.length, 2);
    for (const edge of edges) {
      const style = flattenStyle(edge.props.style);
      assert.equal(style.overflow, "hidden");
      assert.ok(parseFloat(style.width) <= 20, "the quiet centre remains clear of particles");
    }
    for (const shape of shapes) {
      const particles = all.filter(node => node.props.testID?.startsWith(`arena-${shape}-`));
      assert.ok(particles.length > 0, `missing distinct ${shape} shapes`);
      assert.ok(particles.every(particle => edges.some(edge => nodes(edge).includes(particle))), "every particle is clipped to an edge");
    }
    room.unmount();
  }
});

test("match and thumbnail backdrops resolve the same actual scenery without a color wash", () => {
  for (const { id } of TABLE_ATMOSPHERES) {
    const backdrop = component("ArenaBackdrop");
    for (const preview of [false, true]) {
      const tree = backdrop.render({ id, quality: "high", preview, active: false });
      const image = nodes(tree).find(node => node.type === "Image");
      const asset = getAtmosphereBackdrop(id).asset;
      assert.equal(Boolean(image), Boolean(asset));
      if (asset) {
        assert.ok(image.props.source.endsWith(asset));
        assert.equal(image.props.blurRadius ?? 0, 0);
      }
      assert.equal(tree.props.testID, `arena-backdrop-${getTableAtmosphere(id).environment}`);
    }
    const off = backdrop.render({ id, quality: "off" });
    assert.equal(off.props.testID, `arena-backdrop-${getTableAtmosphere(id).environment}`);
    backdrop.unmount();
  }
});

test("standalone rail motion respects active, background and reduced-motion changes without navigation", () => {
  const rail = component("TableAtmosphere");
  rail.render({ id: "arena", width: 800, height: 300, quality: "high" });
  assert.equal(rail.stats.starts, 1);
  rail.app("background"); rail.render();
  assert.equal(rail.stats.stops, 1);
  rail.app("active"); rail.render({ id: "arena", width: 800, height: 300, quality: "high", active: false });
  assert.equal(rail.stats.starts, 1);
  rail.render({ id: "arena", width: 800, height: 300, quality: "high", reducedMotion: true });
  assert.equal(rail.stats.starts, 1);
  rail.render({ id: "arena", width: 800, height: 300, quality: "high", active: true });
  assert.equal(rail.stats.starts, 2);
  rail.unmount();
  assert.equal(rail.stats.stops, 2);
  assert.ok(rail.stats.interaction.every(value => value === false));
});

test("enabling the user's reduced-motion preference immediately stops an already running room and rail", () => {
  for (const file of ["ArenaEnvironment", "TableAtmosphere"]) {
    for (const id of file === "TableAtmosphere" ? ["arena"] : TABLE_ATMOSPHERES.filter(preset => preset.kind !== "none").map(preset => preset.id)) {
      const decoration = component(file);
      const props = { id, width: 800, height: 300, quality: "high" };
      decoration.render(props);
      assert.equal(decoration.stats.starts, 1);
      decoration.render({ ...props, reducedMotion: true });
      assert.equal(decoration.stats.stops, 1, `${file}/${id} must stop in the preference update`);
      assert.equal(decoration.stats.starts, 1);
      decoration.render(props);
      assert.equal(decoration.stats.starts, 2);
      decoration.unmount();
      assert.equal(decoration.stats.stops, 2);
    }
  }
});

test("inactive and background app transitions stop running room and rail loops before resuming", () => {
  for (const file of ["ArenaEnvironment", "TableAtmosphere"]) {
    const decoration = component(file);
    decoration.render({ id: file === "TableAtmosphere" ? "arena" : "aurora", width: 800, height: 300, quality: "high" });
    assert.equal(decoration.stats.starts, 1);
    decoration.app("inactive"); decoration.render();
    assert.equal(decoration.stats.stops, 1);
    decoration.app("background"); decoration.render();
    assert.equal(decoration.stats.starts, 1);
    decoration.app("active"); decoration.render();
    assert.equal(decoration.stats.starts, 2);
    decoration.app("inactive"); decoration.render();
    assert.equal(decoration.stats.stops, 2);
    decoration.unmount();
  }
});

test("illustrated playing floors never allocate an oval rail overlay or its animation", () => {
  for (const preset of TABLE_ATMOSPHERES.filter(item => item.surfaceMode === "scene")) {
    const rail = component("TableAtmosphere");
    assert.equal(rail.render({ id: preset.id, width: 800, height: 300, quality: "high" }), null);
    assert.equal(rail.stats.starts, 0);
    rail.unmount();
  }
});

test("phone aurora ribbons stay within shallow sky strips using current screen dimensions", () => {
  for (const viewport of [{ width: 640, height: 360 }, { width: 803, height: 360 }, { width: 917, height: 411 }]) {
    const room = component("ArenaEnvironment", { viewport });
    const tree = room.render({ id: "aurora", quality: "high" });
    const sky = nodes(tree).filter(node => node.props.testID?.startsWith("arena-sky-"));
    assert.ok(sky.length > 0);
    for (const strip of sky) {
      const style = flattenStyle(strip.props.style);
      assert.equal(style.overflow, "hidden");
      assert.equal(style.left, 0);
      assert.equal(style.right, 0);
      assert.ok(style.height <= viewport.height * 0.2, "ribbons must not extend across the central play area");
      assert.ok(style.top === 0 || style.bottom === 0);
    }
    room.unmount();
  }
});

test("table preparation waits for both art loads and the minimum display, then starts only once", () => {
  const timers = new Map();
  const clock = { setTimeout(fn, ms) { timers.set(ms, fn); return ms; }, clearTimeout(ms) { timers.delete(ms); } };
  const loading = component("TablePreparation", {clock});
  let calls = 0;
  const images = nodes(loading.render({onReady: () => calls++})).filter(node => node.type === "Image");
  assert.equal(images.length, 2);
  images[0].props.onLoadEnd();
  images[0].props.onLoadEnd();
  timers.get(650)();
  loading.render();
  assert.equal(calls, 0);
  images[1].props.onLoadEnd();
  loading.render();
  assert.equal(calls, 1);
  timers.get(2300)();
  loading.render();
  assert.equal(calls, 1);
  loading.unmount();
  assert.equal(timers.size, 0);
});

test("slow assets cannot strand a player, and online warmup schedules no timers", () => {
  const timers = new Map();
  const clock = { setTimeout(fn, ms) { timers.set(ms, fn); return ms; }, clearTimeout(ms) { timers.delete(ms); } };
  const loading = component("TablePreparation", {clock});
  let calls = 0;
  loading.render({ onReady: () => calls++ });
  timers.get(2300)();
  loading.render();
  assert.equal(calls, 1);
  loading.unmount();
  const online = component("TablePreparation", {clock});
  assert.equal(nodes(online.render({})).filter(node => node.type === "Image").length, 2);
  assert.equal(timers.size, 0);
  online.unmount();
});

test("the Thulla overlay waits for landing, then uses a single nonblocking native fade", () => {
  const timers = new Map();
  const clock = { Date: {now: () => 10000}, setTimeout(fn, ms) {timers.set(ms, fn); return ms;}, clearTimeout(ms) {timers.delete(ms);} };
  const screen = component("TableMoments", {clock});
  const props = {localPlayerId:"local", compact:true, state:{roomCode:"A",matchId:"B",round:1,escapeOrder:[],history:[],
    players:[{id:"local",username:"Alex"},{id:"other",username:"Sam"}]}};
  screen.render(props);
  screen.render({...props,state:{...props.state,lastTrick:{id:"pickup",pickedUpById:"other",hasThulla:true,cardCount:3}},
    lastThulla:{roomId:"A",eventId:"event1",trickId:"pickup",giverPlayerId:"local",receiverPlayerId:"other",at:10000}});
  const notice = nodes(screen.render()).find(n => n.props.moment?.kind === "thulla");
  assert.ok(notice);
  const view = screen.child(notice);
  assert.equal(view.props.pointerEvents,"none");
  assert.ok(nodes(view).some(node => node.type === "Fireworks"));
  assert.match(view.props.accessibilityLabel,/You gave Thulla.*Sam picked up 3 cards/);
  assert.equal(screen.stats.timings.length,0);
  timers.get(340)();
  assert.equal(screen.stats.timings.length,1);
  assert.equal(screen.stats.timings[0].useNativeDriver,true);
  assert.equal(screen.stats.timings[0].isInteraction,false);
  assert.equal(screen.stats.timings[0].duration,2560);
  screen.unmount();
  assert.equal(timers.size,0);
});

test("Classic lighting and Art Deco inlay stop when switching quality",()=>{
  for (const id of ["simple-casino","deco-obsidian","bamboo","rooftop"]){
    const room=component("ArenaEnvironment");
    const tree=room.render({id,quality:"high"});
    assert.equal(room.stats.starts,1);
    const pattern=id==="simple-casino"?"edge-bloom":id==="bamboo"?"bamboo-sprig":id==="deco-obsidian"?"deco-inlay":"arena-rain-0";
    assert.ok(nodes(tree).some(n=>n.props.testID===pattern),pattern);
    assert.equal(room.render({id,quality:"off"}),null);
    assert.equal(room.stats.stops,1);
    room.unmount();
  }
});

test("art tables wait for the inlay decode before starting",()=>{
  const timers=new Map();
  const clock={setTimeout(fn,ms){timers.set(ms,fn);return ms;},clearTimeout(ms){timers.delete(ms);}};
  const loading=component("TablePreparation",{clock,atmosphereId:"deco-obsidian"});
  let calls=0;
  const images=nodes(loading.render({onReady:()=>calls++})).filter(n=>n.type==="Image");
  assert.equal(images.length,3);
  timers.get(650)();
  for(const image of images)if(image.props.source!==99)image.props.onLoadEnd();
  loading.render();
  assert.equal(calls,0);
  images.find(image=>image.props.source===99).props.onLoadEnd();
  loading.render();
  assert.equal(calls,1);
  loading.unmount();
});
