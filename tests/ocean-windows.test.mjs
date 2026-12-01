import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { Object3D } from "three";
import {
  bindWindowPanes,
  applyWindowPane,
} from "../custom_components/ocean_pulse/frontend/ocean-windows.js";
const asset = readFileSync(
  new URL(
    "../custom_components/ocean_pulse/frontend/ocean-lite.glb",
    import.meta.url,
  ),
);
const gltf = JSON.parse(
  asset.subarray(20, 20 + asset.readUInt32LE(12)).toString(),
);
const contract = gltf.asset.extras.digitalTwin;
function fixture() {
  const objects = gltf.nodes.map((node) => {
    const o = new Object3D();
    o.name = node.name;
    o.position.fromArray(node.translation || [0, 0, 0]);
    const morphs = gltf.meshes[node.mesh]?.extras?.targetNames;
    if (morphs) {
      o.morphTargetDictionary = Object.fromEntries(
        morphs.map((name, i) => [name, i]),
      );
      o.morphTargetInfluences = morphs.map(() => 0);
    }
    return o;
  });
  gltf.nodes.forEach((node, i) =>
    node.children?.forEach((child) => objects[i].add(objects[child])),
  );
  const nodes = new Map(objects.map((o) => [o.name, o]));
  const rests = new Map(
    objects.map((o) => [o.name, { p: o.position.clone() }]),
  );
  return { nodes, panes: bindWindowPanes(contract, nodes, rests) };
}
test("bundled model matches the pinned build checksum and exposes all seven panes", () => {
  const script = readFileSync(
    new URL("../scripts/build-ocean-frontend.sh", import.meta.url),
    "utf8",
  );
  assert.ok(script.includes(createHash("sha256").update(asset).digest("hex")));
  assert.deepEqual(
    Object.keys(contract.windows.panes).sort(),
    ["FL", "FR", "RL", "RR", "Quarter_L", "Quarter_R", "Tailgate"].sort(),
  );
});
test("every pane applies rest-relative translation and matching morph at 101 positions", () => {
  const { panes } = fixture();
  for (const pane of panes)
    for (let i = 0; i <= 100; i++) {
      const f = i / 100;
      applyWindowPane(pane, f);
      assert.deepEqual(
        pane.slider.position.toArray(),
        pane.rest.toArray().map((v, axis) => v + pane.translation[axis] * f),
      );
      for (const { mesh, index } of pane.morphs)
        assert.equal(mesh.morphTargetInfluences[index], f);
    }
});
test("pane poses are independent, do not drift, and preserve fixed glazing and frames", () => {
  const { panes, nodes } = fixture();
  const fixed = [
    "Glass_Windscreen",
    "Frame_Door_FL",
    "Frame_Door_FR",
    "Frame_Door_RL",
    "Frame_Door_RR",
  ].map((name) => ({
    node: nodes.get(name),
    position: nodes.get(name).position.clone(),
  }));
  panes.forEach((pane, i) => applyWindowPane(pane, i / 7));
  const before = panes.map((p) => p.slider.position.clone());
  for (let iteration = 0; iteration < 30; iteration++)
    panes.forEach((pane, i) => applyWindowPane(pane, i / 7));
  panes.forEach((pane, i) => assert.ok(pane.slider.position.equals(before[i])));
  for (const { node, position } of fixed)
    assert.ok(node.position.equals(position));
  panes.forEach((pane) => {
    applyWindowPane(pane, 0);
    assert.ok(pane.slider.position.equals(pane.rest));
  });
});
test("unknown values retain the last pose; finite out-of-range values are clamped", () => {
  const { panes } = fixture(),
    pane = panes[0];
  applyWindowPane(pane, 0.5);
  const half = pane.slider.position.clone();
  for (const value of [null, undefined, NaN, Infinity, "1"])
    applyWindowPane(pane, value);
  assert.ok(pane.slider.position.equals(half));
  applyWindowPane(pane, -10);
  assert.equal(pane.morphs[0].mesh.morphTargetInfluences[0], 0);
  applyWindowPane(pane, 10);
  assert.equal(pane.morphs[0].mesh.morphTargetInfluences[0], 1);
});
test("missing morph or incorrect parent fails binding rather than showing incomplete motion", () => {
  const { nodes } = fixture();
  nodes.get("Glass_Window_FL").morphTargetDictionary = {};
  const rests = new Map(
    [...nodes].map(([name, node]) => [name, { p: node.position.clone() }]),
  );
  assert.throws(
    () => bindWindowPanes(contract, nodes, rests),
    /Missing window morph/,
  );
});
