import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import * as React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

import { getSceneControlTheme, TABLE_ATMOSPHERES } from "../src/theme/tableAtmosphere.ts";

function loadSceneControls() {
  const source = readFileSync(new URL("../src/components/game/SceneControls.tsx", import.meta.url), "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX }
  }).outputText;
  const module = { exports: {} };
  const dependencies = {
    react: React,
    "react/jsx-runtime": jsxRuntime,
    "@/theme/tableAtmosphere": { getSceneControlTheme }
  };
  vm.runInNewContext(compiled, { module, exports: module.exports, require: name => {
    assert.ok(Object.hasOwn(dependencies, name), `Unexpected dependency ${name}`);
    return dependencies[name];
  } }, { filename: "SceneControls.test.cjs" });
  return module.exports;
}

test("match materials reach descendants and nested scenes without leaking into sibling Home controls", () => {
  const { SceneControlsProvider, useSceneControls } = loadSceneControls();
  const observed = new Map();
  function Probe({ location }) {
    observed.set(location, useSceneControls());
    return null;
  }
  renderToStaticMarkup(React.createElement(React.Fragment, null,
    React.createElement(Probe, { location: "home-before" }),
    ...TABLE_ATMOSPHERES.filter(preset => preset.category === "scene").map(preset =>
      React.createElement(SceneControlsProvider, { id: preset.id, key: preset.id },
        React.createElement(Probe, { location: preset.id }),
        React.createElement(SceneControlsProvider, { id: "simple-casino" },
          React.createElement(Probe, { location: `${preset.id}-nested` })),
        React.createElement(Probe, { location: `${preset.id}-restored` }))),
    React.createElement(Probe, { location: "home-after" })));

  assert.equal(observed.get("home-before"), null);
  assert.equal(observed.get("home-after"), null);
  for (const preset of TABLE_ATMOSPHERES.filter(item => item.category === "scene")) {
    assert.equal(observed.get(preset.id), getSceneControlTheme(preset.id));
    assert.equal(observed.get(`${preset.id}-nested`), getSceneControlTheme("simple-casino"));
    assert.equal(observed.get(`${preset.id}-restored`), getSceneControlTheme(preset.id));
  }
});
