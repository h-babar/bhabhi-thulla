import {royalCatalog} from "../../../packages/shared/src/royal.ts";
import {allowedEffect,CARD_EFFECTS} from "../src/game/cardEffects.ts";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

import { DEFAULT_ATMOSPHERE, getAtmosphereBackdrop, getAtmosphereRenderProfile, getSceneControlTheme, getSimpleAtmosphereId, getTableAtmosphere, normalizeAtmosphereId, TABLE_ATMOSPHERES, TABLE_ATMOSPHERE_CATEGORIES } from "../src/theme/tableAtmosphere.ts";

function appearanceStore() {
  let persistence;
  const create = () => initializer => {
    let state;
    const store = selector => selector(state);
    store.getState = () => state;
    store.setState = patch => { state = { ...state, ...patch }; };
    state = initializer(store.setState, store.getState, store);
    return store;
  };
  const source = readFileSync(new URL("../src/store/appearanceStore.ts", import.meta.url), "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  const module = { exports: {} };
  const modules = {
    "@/game/cardEffects":{allowedEffect},
    "@react-native-async-storage/async-storage": {}, zustand: { create },
    "zustand/middleware": { persist: (initializer, options) => { persistence = options; return initializer; }, createJSONStorage: () => ({}) },
    "@/theme/tableAtmosphere": { DEFAULT_ATMOSPHERE, getSimpleAtmosphereId, getTableAtmosphere, normalizeAtmosphereId }
  };
  vm.runInNewContext(compiled, { module, exports: module.exports, require: name => {
    assert.ok(Object.hasOwn(modules, name), `Unexpected dependency ${name}`); return modules[name];
  } }, { filename: "appearanceStore.test.cjs" });
  return { store: module.exports.useAppearanceStore, persistence };
}

function existingFeltThemes() {
  const source = readFileSync(new URL("../src/theme/gameAppearance.ts", import.meta.url), "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(compiled, { module, exports: module.exports, require: () => ({royalCatalog}) });
  for(const item of royalCatalog.filter(i=>i.kind==="back")){
    assert.equal(module.exports.getCardBackTheme(item.id).name,item.name);
    assert.ok(!module.exports.MOBILE_CARD_BACK_THEMES.some(t=>t.id===item.id));
  }
  return module.exports.MOBILE_TABLE_THEMES;
}

test("the gallery contains exactly 15 scenic tables, five Art Deco and five Classic felt tables", () => {
  assert.equal(TABLE_ATMOSPHERES.length, 25);
  assert.equal(new Set(TABLE_ATMOSPHERES.map(preset => preset.id)).size, 25);
  assert.equal(TABLE_ATMOSPHERE_CATEGORIES.length, 2);
  const scenes = TABLE_ATMOSPHERES.filter(preset => preset.category === "scene");
  const deco = TABLE_ATMOSPHERES.filter(preset => preset.category === "deco");
  const simple = TABLE_ATMOSPHERES.filter(preset => preset.category === "classic");
  assert.equal(scenes.length, 15); assert.equal(deco.length, 5); assert.equal(simple.length, 5);
  assert.equal(new Set(scenes.map(preset => preset.scene)).size, 15);
  assert.equal(scenes.filter(s=>s.membersOnly).length,5);
  for (const scene of scenes) {
    assert.equal(scene.surfaceMode, "scene");
    assert.ok(scene.scene?.endsWith(".png"));
    assert.equal(scene.tableThemeId, undefined, "illustrated floors are the playing surface");
  }
  assert.deepEqual([...simple,...deco].map(preset => preset.tableThemeId).sort(), Array.from(existingFeltThemes(), theme => theme.id).sort());
  for (const preset of simple) {
    assert.equal(preset.id, `simple-${preset.tableThemeId}`);
    assert.equal(preset.surfaceMode, "felt");
    assert.equal(getAtmosphereBackdrop(preset.id).asset, preset.id + ".png");
  }
  assert.equal(getTableAtmosphere("none").name, "Classic");
  assert.equal(getAtmosphereBackdrop("none").asset, undefined);
  assert.equal(getTableAtmosphere("arena").name, "Casino");
  assert.match(getAtmosphereBackdrop("arena").asset, /sanctum/);
});

test("fresh installs default to Bamboo Retreat while all explicit previous atmosphere IDs remain valid", () => {
  assert.equal(DEFAULT_ATMOSPHERE, "bamboo");
  assert.equal(appearanceStore().store.getState().atmosphereId, DEFAULT_ATMOSPHERE);
  for (const input of [undefined, null, "", "retired-smoke", {}, 12]) {
    assert.equal(normalizeAtmosphereId(input), DEFAULT_ATMOSPHERE);
    assert.equal(getTableAtmosphere(input).id, DEFAULT_ATMOSPHERE);
  }
  for (const preset of TABLE_ATMOSPHERES) assert.equal(normalizeAtmosphereId(preset.id), preset.id);
  for (const id of ["none", "arena", "mist", "aurora", "embers"]) {
    const { store, persistence } = appearanceStore();
    assert.equal(persistence.merge({ atmosphereId: id }, store.getState()).atmosphereId, id);
  }
});

test("effects off disables every decorative loop without changing the selected scenery or floor", () => {
  for (const preset of TABLE_ATMOSPHERES) {
    assert.deepEqual(getAtmosphereBackdrop(preset.id, "off"), getAtmosphereBackdrop(preset.id, "high"));
    const profile = getAtmosphereRenderProfile(preset.id, "off", false);
    assert.equal(profile.enabled, false); assert.equal(profile.animated, false);
    assert.equal(profile.mistCount + profile.sparkCount + profile.particleCount + profile.ribbonCount, 0);
    if (preset.category === "scene") assert.equal(getAtmosphereBackdrop(preset.id, "off").artOpacity, 1);
  }
});

test("reduced motion and low quality keep each selected look still within a bounded native budget", () => {
  for (const preset of TABLE_ATMOSPHERES) {
    const high = getAtmosphereRenderProfile(preset.id, "high", false);
    const low = getAtmosphereRenderProfile(preset.id, "low", false);
    const still = getAtmosphereRenderProfile(preset.id, "high", true);
    assert.equal(low.animated, false); assert.equal(still.animated, false);
    assert.equal(still.enabled, high.enabled);
    assert.equal(high.animated, preset.kind !== "none");
    assert.ok(low.mistCount + low.sparkCount <= 3);
    assert.ok(high.mistCount + high.sparkCount <= 8);
    assert.ok(high.particleCount <= 14); assert.ok(low.particleCount <= 3);
    assert.equal(still.particleCount, high.particleCount);
    assert.ok(high.ribbonCount <= 3);
    assert.ok(low.intensity < high.intensity);
  }
});

test("a legacy felt-only save migrates to its matching simple table and retains cards, back and effects quality", () => {
  const { store, persistence } = appearanceStore();
  const current = store.getState();
  const old = { tableThemeId: "crimson", cardFaceThemeId: "galaxy", cardBackThemeId: "silver-bt", effectsQuality: "off" };
  const restored = persistence.merge(old, current);
  for (const key of Object.keys(old)) assert.equal(restored[key], old[key]);
  assert.equal(restored.atmosphereId, "simple-crimson");
  assert.equal(restored.setAtmosphere, current.setAtmosphere);
  assert.equal(restored.setTableTheme, current.setTableTheme);
});

test("table choices update their felt atomically and never change card-face or card-back preferences", () => {
  const { store } = appearanceStore();
  store.getState().setCardFaceTheme("galaxy"); store.getState().setCardBackTheme("silver-bt");
  for (const preset of TABLE_ATMOSPHERES) {
    const previousFelt = store.getState().tableThemeId;
    store.getState().setAtmosphere(preset.id);
    const state = store.getState();
    assert.equal(state.atmosphereId, preset.id);
    assert.equal(state.tableThemeId, preset.tableThemeId ?? previousFelt);
    assert.equal(state.cardFaceThemeId, "galaxy"); assert.equal(state.cardBackThemeId, "silver-bt");
  }
  store.getState().setTableTheme("royal");
  assert.equal(store.getState().atmosphereId, "simple-royal");
  assert.equal(store.getState().tableThemeId, "royal");
});

test("restoring every scenic choice retains its actual art at effects off and leaves stored cards untouched", () => {
  const { store, persistence } = appearanceStore();
  for (const preset of TABLE_ATMOSPHERES.filter(item => item.category === "scene")) {
    const restored = persistence.merge({ atmosphereId: preset.id, effectsQuality: "off", tableThemeId: "platinum", cardFaceThemeId: "galaxy", cardBackThemeId: "ruby-bt" }, store.getState());
    assert.equal(restored.atmosphereId, preset.id); assert.equal(restored.tableThemeId, "platinum");
    assert.equal(restored.cardFaceThemeId, "galaxy"); assert.equal(restored.cardBackThemeId, "ruby-bt");
    assert.equal(getAtmosphereBackdrop(restored.atmosphereId, restored.effectsQuality).asset, preset.scene);
  }
});

test("invalid saved state recovers safe table choices without replacing live controls", () => {
  const { store, persistence } = appearanceStore();
  const current = store.getState();
  for (const saved of [null, [], "old-value", { atmosphereId: "removed", effectsQuality: "ultra", setAtmosphere: null }]) {
    const restored = persistence.merge(saved, current);
    assert.equal(restored.atmosphereId, DEFAULT_ATMOSPHERE); assert.equal(restored.effectsQuality, "high");
    assert.equal(typeof restored.setAtmosphere, "function");
  }
  store.getState().setAtmosphere("obsolete");
  assert.equal(store.getState().atmosphereId, DEFAULT_ATMOSPHERE);
});

function luminance(hex) {
  const channels = [1, 3, 5].map(offset => parseInt(hex.slice(offset, offset + 2), 16) / 255).map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}
function contrast(first, second) {
  const pair = [luminance(first), luminance(second)].sort((a, b) => a - b);
  return (pair[1] + 0.05) / (pair[0] + 0.05);
}
function polish(hex) {
  return `#${[1, 3, 5].map(offset => Math.round(parseInt(hex.slice(offset, offset + 2), 16) * 0.94 + 255 * 0.06).toString(16).padStart(2, "0")).join("")}`;
}

test("all 25 control palettes preserve readable small text under the white polish and primary button ink", () => {
  for (const preset of TABLE_ATMOSPHERES) {
    const theme = getSceneControlTheme(preset.id);
    for (const stop of theme.base) for (const surface of [stop, polish(stop)]) for (const text of [theme.foreground, theme.muted, theme.accent]) {
      assert.ok(contrast(text, surface) >= 4.5, `${preset.id} small text ${text} over ${surface}`);
    }
    for (const stop of theme.seat) for (const text of [theme.foreground, theme.muted]) assert.ok(contrast(text, polish(stop)) >= 4.5, `${preset.id} seat text`);
    for (const stop of theme.primary) assert.ok(contrast(theme.primaryInk, stop) >= 4.5, `${preset.id} primary button ink`);
    assert.ok(["carved", "crystal", "circuit", "classic", "natural"].includes(theme.motif));
    assert.ok(theme.radius >= 4 && theme.radius <= 20);
    for (const material of Object.values(theme.seatMaterial)) assert.match(material, /^#[A-Fa-f0-9]{6}$/);
  }
  assert.ok(new Set(TABLE_ATMOSPHERES.filter(preset => preset.category === "scene").map(preset => JSON.stringify(getSceneControlTheme(preset.id).seatMaterial))).size === 10);
});

test("Bamboo, Vintage and one tap apply on first launch and upgrade, then respect explicit preferences", () => {
  const { store, persistence } = appearanceStore();
  const initial = store.getState();
  const settings = s => [s.atmosphereId, s.cardFaceThemeId, s.playTaps];
  const old = { atmosphereId: "simple-casino", cardFaceThemeId: "classic" };
  assert.deepEqual(settings(initial), ["bamboo", "vintage", 1]);
  assert.deepEqual(settings(persistence.merge(old, initial)), settings(initial));
  initial.setAtmosphere("simple-casino");
  initial.setCardFaceTheme("classic");
  initial.setPlayTaps(2);
  const saved = JSON.parse(JSON.stringify(store.getState()));
  assert.deepEqual(settings(persistence.merge(saved, initial)), ["simple-casino", "classic", 2]);
});

test("laser selection survives a restart and older installs use mint",()=>{
  const {store,persistence}=appearanceStore();
  const fresh=store.getState();
  assert.equal(fresh.laser,"Mint");
  fresh.setLaser("Rose");
  assert.equal(persistence.merge({laser:store.getState().laser},fresh).laser,"Rose");
  assert.equal(persistence.merge({laser:"invalid"},fresh).laser,"Mint");
  assert.equal(persistence.merge({},fresh).laser,"Mint");
});

test("member effects survive restart but guests always see ordinary cards",()=>{
  const {store,persistence}=appearanceStore();
  const fresh=store.getState();
  assert.equal(fresh.cardEffect,"Off");
  for(const cardEffect of CARD_EFFECTS){
    const saved=persistence.merge({cardEffect},fresh);
    assert.equal(allowedEffect(saved.cardEffect,true),cardEffect);
    assert.equal(allowedEffect(saved.cardEffect,false),"Off");
  }
  assert.equal(persistence.merge({cardEffect:"invalid"},fresh).cardEffect,"Off");
});

test("member scenery follows sign-in state even after restoring saved preferences",()=>{
  const source=readFileSync(new URL("../src/store/useTableAccess.ts",import.meta.url),"utf8");
  const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  let auth={}, atmosphereId;
  const module={exports:{}};
  const mocks={
    "./authStore":{useNativeAuthStore:pick=>pick(auth)},
    "./appearanceStore":{useAppearanceStore:pick=>pick({atmosphereId})},
    "@/theme/tableAtmosphere":{DEFAULT_ATMOSPHERE,getTableAtmosphere}
  };
  vm.runInNewContext(compiled,{module,exports:module.exports,require:name=>mocks[name]});
  for(const preset of TABLE_ATMOSPHERES){
    atmosphereId=preset.id;
    auth={status:"registered",profile:{},authToken:"test"};
    assert.equal(module.exports.useTableAccess().id,preset.id);
    for(auth of [{status:"guest"},{status:"registered",profile:{}}]){
      assert.equal(module.exports.useTableAccess().id,preset.membersOnly?"bamboo":preset.id);
    }
  }
});

test("retired styles retain their colour in the combined gallery",()=>{
  for(const theme of existingFeltThemes()){
    for(const prefix of ["simple-","deco-"]){
      assert.equal(getTableAtmosphere(prefix+theme.id).tableThemeId,theme.id);
    }
  }
});
