// Exercise the shipped GLB through the dashboard's actual Three.js adapter.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { writeFile, mkdir } from "node:fs/promises";
const browser = await chromium.launch({
  headless: true,
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 1000 },
  });
  await page.goto(
    (process.env.OCEAN_PREVIEW_URL || "http://127.0.0.1:8766") + "/demo.html",
  );
  await page.waitForFunction(
    () => document.querySelector("#card")?.twin?.windowPanes?.length === 7,
  );
  const result = await page.evaluate(() => {
    const t = document.querySelector("#card").twin;
    t.renderer.setAnimationLoop(null);
    t.visible = true;
    t.reduced = { matches: true };
    const assert = (condition, message) => {
      if (!condition) throw Error(message);
    };
    for (const fraction of [0, 0.5, 1]) {
      t.update({
        ...t.values,
        windows: Object.fromEntries(
          t.windowPanes.map((p) => [p.key, fraction]),
        ),
        FL: 0.7,
        FR: 0.3,
        hatch: 0.6,
      });
      t.frame(t.renderedAt + 40);
      for (const p of t.windowPanes) {
        const actual = p.slider.position.toArray();
        assert(
          actual.every(
            (value, i) =>
              Math.abs(
                value - p.rest.toArray()[i] - p.translation[i] * fraction,
              ) < 1e-6,
          ),
          "Wrong translation: " + p.key,
        );
        for (const { mesh, index } of p.morphs)
          assert(
            mesh.morphTargetInfluences[index] === fraction,
            "Wrong morph: " + p.key,
          );
        assert(
          p.slider.parent.name === t.contract.windows.panes[p.key].parent,
          "Wrong parent: " + p.key,
        );
      }
    }
    const mixed = {
      FL: 0.63,
      FR: 0.38,
      RL: 0.6,
      RR: 0,
      Quarter_L: 1,
      Quarter_R: 0.5,
      Tailgate: 0.7,
    };
    t.update({ ...t.values, windows: mixed });
    t.frame(t.renderedAt + 40);
    const before = t.windowPanes.map((p) => ({
      position: p.slider.position.toArray(),
      morphs: p.morphs.map(
        ({ mesh, index }) => mesh.morphTargetInfluences[index],
      ),
    }));
    t.update({ ...t.values, windows: {} });
    t.frame(t.renderedAt + 40);
    t.captureTopView();
    const after = t.windowPanes.map((p) => ({
      position: p.slider.position.toArray(),
      morphs: p.morphs.map(
        ({ mesh, index }) => mesh.morphTargetInfluences[index],
      ),
    }));
    assert(
      JSON.stringify(before) === JSON.stringify(after),
      "Unknown values or top-view capture changed the live window pose",
    );
    t.update({ ...t.values, colour: "#e7e8e3", wheel: "F3A_22" });
    const snapshot = t.topSnapshot;
    return { panes: t.windowPanes.length, snapshot };
  });
  assert.equal(result.panes, 7);
  assert.equal(
    await page
      .locator("ocean-control-centre canvas")
      .getAttribute("data-model-revision"),
    "3.1.0",
  );
  if (process.env.OCEAN_REGENERATE_TOP === "1")
    await writeFile(
      new URL(
        "../custom_components/ocean_pulse/frontend/ocean-top.png",
        import.meta.url,
      ),
      Buffer.from(result.snapshot.split(",")[1], "base64"),
    );
  await mkdir("test-results", { recursive: true });
  await page
    .locator("ocean-control-centre canvas")
    .screenshot({ path: "test-results/model-v310-windows.png" });
  console.log(
    "v3.1.0 GLB: seven panes, translation+morph, open doors/hatch, unknown values and neutral snapshot checks passed",
  );
  await page.close();
} finally {
  await browser.close();
}
