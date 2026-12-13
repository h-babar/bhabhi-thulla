import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

import { getAppScreenSideInsets } from "../src/theme/screenSafeArea.ts";

test("landscape tab screens share the left notch inset with their navigation rail", () => {
  assert.deepEqual(getAppScreenSideInsets({ width: 917, height: 411, inTabs: true, insets: { left: 44, right: 0 } }), { left: 0, right: 0 });
  assert.deepEqual(getAppScreenSideInsets({ width: 917, height: 411, inTabs: true, insets: { left: 0, right: 44 } }), { left: 0, right: 44 });
});

test("standalone Settings and detail screens keep notch protection on either side", () => {
  for (const insets of [{ left: 44, right: 0 }, { left: 0, right: 44 }]) {
    assert.deepEqual(getAppScreenSideInsets({ width: 917, height: 411, inTabs: false, insets }), insets);
  }
});

test("portrait tabs protect both sides because navigation sits at the bottom", () => {
  const insets = { left: 12, right: 16 };
  assert.deepEqual(getAppScreenSideInsets({ width: 411, height: 917, inTabs: true, insets }), insets);
});

function renderScreen({ inTabs, insets, width = 917, height = 411 }) {
  const dependencies = {
    "@/store/language": { useT: () => label => label },
    "@expo/vector-icons": { MaterialCommunityIcons: "Icon" },
    "expo-linear-gradient": { LinearGradient: "LinearGradient" },
    "expo-router": { useRouter: () => ({}), useSegments: () => inTabs ? ["(tabs)", "play"] : ["settings"] },
    "react-native": { ScrollView: "ScrollView", Text: "Text", View: "View", useWindowDimensions: () => ({ width, height }), StyleSheet: { create: styles => styles, absoluteFill: { position: "absolute" } } },
    "react-native-safe-area-context": { SafeAreaView: "SafeAreaView", useSafeAreaInsets: () => insets },
    "@/theme/tokens": { colors: {}, arenaPalette: { screen: [], wash: [], header: [] } },
    "@/theme/screenSafeArea": { getAppScreenSideInsets },
    "@/components/game/ArenaControl": { ArenaControl: "ArenaControl" },
    "@/components/ui/ClubMotion": { ClubEntrance: "ClubEntrance" },
    "@/components/ui/ArenaAmbient": { ArenaAmbient: "ArenaAmbient" },
    "react/jsx-runtime": { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) }
  };
  const source = readFileSync(new URL("../src/components/ui/AppScreen.tsx", import.meta.url), "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(compiled, { module, exports: module.exports, require: name => {
    assert.ok(Object.hasOwn(dependencies, name), `Unexpected dependency: ${name}`);
    return dependencies[name];
  } });
  return module.exports.AppScreen({ title: "Screen", children: "Content", footer: "Actions" });
}

const childrenOf = node => [node.props.children].flat(Infinity).filter(Boolean);
const styleOf = node => Object.assign({}, ...[node.props.style].flat(Infinity).filter(Boolean));

test("tab header background meets the rail while the body protects a right-side notch", () => {
  const screen = renderScreen({ inTabs: true, insets: { left: 44, right: 24, top: 0, bottom: 0 } });
  const safe = childrenOf(screen).find(node => node.type === "SafeAreaView");
  assert.deepEqual(Array.from(safe.props.edges), ["top", "bottom"]);
  const [header, body, footer] = childrenOf(safe);
  assert.equal(styleOf(header).paddingLeft, 20);
  assert.equal(styleOf(header).paddingRight, 44);
  assert.equal(styleOf(body).paddingLeft, 0);
  assert.equal(styleOf(body).paddingRight, 24);
  assert.equal(styleOf(footer).paddingLeft, 18);
});

test("standalone header background spans the notch while controls, body and footer stay inset", () => {
  const screen = renderScreen({ inTabs: false, insets: { left: 44, right: 24, top: 0, bottom: 0 } });
  const safe = childrenOf(screen).find(node => node.type === "SafeAreaView");
  assert.deepEqual(Array.from(safe.props.edges), ["top", "bottom"]);
  const [header, body, footer] = childrenOf(safe);
  assert.equal(styleOf(header).paddingLeft, 64);
  assert.equal(styleOf(header).paddingRight, 44);
  assert.equal(childrenOf(header)[0].type, "LinearGradient");
  assert.equal(styleOf(childrenOf(header)[0]).position, "absolute");
  assert.equal(styleOf(body).paddingLeft, 44);
  assert.equal(styleOf(body).paddingRight, 24);
  assert.equal(styleOf(footer).paddingLeft, 62);
  assert.equal(styleOf(footer).paddingRight, 42);
});
