const previewBase = process.env.OCEAN_PREVIEW_URL || "http://127.0.0.1:8766";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
async function freshVehicleFrame(page, card) {
  await card.locator("canvas").scrollIntoViewIfNeeded();
  const after = await page.evaluate(() => performance.now());
  await page.waitForFunction((after) => {
    const t = document.querySelector("#card").twin;
    return t?.visible && t.renderedAt > after;
  }, after);
}
async function checkSeatColours(card) {
  const seats = await card.locator(".climate .seat").evaluateAll((seats) =>
    seats.map((s) => ({
      expected: { Off: 0, Low: 1, Medium: 2, High: 3 }[
        s.querySelector(".seat-readout select")?.value ||
          s.querySelector(".seat-readout strong")?.textContent
      ],
      waves: [...s.querySelectorAll(".heat-wave")].map(
        (p) => getComputedStyle(p).stroke,
      ),
    })),
  );
  for (const seat of seats) {
    assert.equal(seat.waves.length, 3);
    assert.equal(
      seat.waves.filter((c) => c === "rgb(220, 156, 81)").length,
      seat.expected,
      "Heating intensity is shown by lit waves",
    );
  }
  assert.equal(
    await card.locator(".heat-bars").count(),
    0,
    "No separate bar indicators remain",
  );
}
const browser = await chromium.launch({
  headless: true,
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});
try {
  await mkdir("test-results", { recursive: true });
  for (const viewport of [
    { width: 1440, height: 1050 },
    { width: 768, height: 1024 },
    { width: 390, height: 844 },
  ]) {
    const page = await browser.newPage({ viewport });
    const errors = [],
      external = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      if (/^https?:/.test(r.url()) && !r.url().startsWith(`${previewBase}/`))
        external.push(r.url());
    });
    await page.goto(`${previewBase}/demo.html`);
    await page.waitForFunction(() => !!customElements.get("ocean-control-centre"));
    const card = page.locator("ocean-control-centre");
    await card.getByText("72 %", { exact: true }).first().waitFor();
    await page.waitForFunction(
      () => {
        const c = document.querySelector("#card");
        return c?.twin?.asset && !c.twinHost.hidden;
      },
      {},
      { timeout: 30000 },
    );
    assert.equal(
      await page.evaluate(() =>
        document.querySelector("#card").twin.nodes.has("Hinge_Door_FL"),
      ),
      true,
    );
    assert.equal(
      await page.evaluate(() => {
        const twin = document.querySelector("#card").twin;
        const signal = (time) => {
          twin.applySignals(time, 0);
          return [...twin.materials.get("Mat_Indicator_L")][0]
            .emissiveIntensity;
        };
        const values = { ...twin.values, handles: 0 };
        twin.update(values);
        twin.lockFlash = null;
        twin.flashLocks(2);
        let start = twin.lockFlash.start;
        const unlock = [50, 300, 490, 750, 950].map((ms) => signal(start + ms));
        twin.flashLocks(1);
        start = twin.lockFlash.start;
        const lock = [50, 300, 490].map((ms) => signal(start + ms));
        twin.update({ ...values, handles: null });
        twin.update(values);
        return (
          JSON.stringify(unlock) === JSON.stringify([4, 0, 4, 0, 0]) &&
          JSON.stringify(lock) === JSON.stringify([4, 0, 0]) &&
          twin.lockFlash === null
        );
      }),
      true,
      "Two unlock flashes, one lock flash, no animation inferred from unknown state",
    );
    await freshVehicleFrame(page, card);
    await page.screenshot({
      path: "test-results/demo-" + viewport.width + ".png",
      fullPage: true,
    });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
      "No horizontal page overflow",
    );
    assert.equal(await card.locator(".chart svg").count(), 4);
    assert.equal(await card.locator(".chart-axis").count(), 12);
    assert.equal(await card.locator(".chart-legend").count(), 4);
    const boxes = await card.locator(".grid > .section").evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, bottom: r.bottom };
      }),
    );
    if (viewport.width > 680) {
      const columns = [...new Set(boxes.map((r) => Math.round(r.x)))];
      assert.equal(columns.length, 2);
      for (const x of columns) {
        const stack = boxes
          .filter((r) => Math.round(r.x) === x)
          .sort((a, b) => a.y - b.y);
        for (let i = 1; i < stack.length; i++)
          assert.ok(
            stack[i].y - stack[i - 1].bottom >= 15 &&
              stack[i].y - stack[i - 1].bottom <= 18,
            "Each column stacks cards without row-height gaps",
          );
      }
    } else assert.equal(new Set(boxes.map((r) => Math.round(r.x))).size, 1);
    assert.deepEqual(
      await card
        .locator(".grid > .section")
        .evaluateAll((els) => els.map((el) => el.getAttribute("aria-label"))),
      ["Energy", "Security", "Climate", "Location", "Journeys", "Diagnostics"],
    );
    assert.equal(
      await card
        .locator(".battery-summary .summary-status .action-icon")
        .count(),
      5,
    );
    assert.equal(
      await card
        .locator(".energy")
        .evaluate(
          (el) =>
            el.querySelector(".history").getBoundingClientRect().bottom <=
            el.querySelector(".energy-details").getBoundingClientRect().top,
        ),
      true,
    );
    await card.locator(".security-model").evaluate((img) => img.decode());
    assert.equal(
      await card
        .locator(".security-model")
        .evaluate((img) => img.naturalHeight > img.naturalWidth),
      true,
    );
    assert.equal(await card.locator(".security canvas").count(), 0);
    assert.equal(
      await card.locator(".battery-summary").evaluate((el) => {
        const a = el.querySelector(".soc").getBoundingClientRect(),
          b = el.querySelector(".summary-statuses").getBoundingClientRect();
        return a.right <= b.left + 1 && a.top < b.bottom && b.top < a.bottom;
      }),
      true,
    );

    assert.equal(await card.locator(".demo-map").count(), 1);
    await checkSeatColours(card);
    assert.equal(
      await card.locator(".cabin-airflow .cabin-temperature").count(),
      1,
    );
    assert.equal(
      await card
        .locator('.climate-temperatures [data-symbol="outside"]')
        .count(),
      1,
    );
    assert.equal(
      await card.locator('.climate-temperatures [data-symbol="power"]').count(),
      1,
    );
    assert.equal(
      await card
        .locator(".cabin-airflow .climate-systems .visual-readout")
        .count(),
      3,
    );
    assert.equal(
      await card
        .locator('[data-iso="7000-0635A"], [data-iso="7000-0636A"]')
        .count(),
      2,
    );
    assert.equal(
      await card.locator(".climate .metrics, .security .metrics").count(),
      0,
      "Visual panels do not repeat a sensor list",
    );
    assert.equal(await card.locator(".security .visual-readout").count(), 6);
    assert.equal(
      await card.locator(".climate .visual-readout .action-icon").count(),
      16,
    );
    const quickClimate = card.locator(".quick-controls");
    await quickClimate
      .getByRole("button", { name: "Stop climate", exact: true })
      .click();
    await card.locator("#panel-climate-start").selectOption("30 min");
    await page.evaluate(() => {
      const c = document.querySelector("#card");
      c.setConfig(c.cfg);
    });
    await quickClimate
      .getByRole("button", { name: "Stop climate", exact: true })
      .click();
    assert.equal(
      await card
        .locator("#quick-climate-start option")
        .nth(1)
        .getAttribute("value"),
      "30 min",
    );
    await card.locator("#quick-climate-start").selectOption("15 min");
    for (const side of ["rear-left", "rear-right"]) {
      const seat = card.locator(`[data-control="${side}-seat"]`);
      await seat.selectOption(side === "rear-left" ? "High" : "Low");
      assert.equal(
        await seat
          .locator("xpath=ancestor::label")
          .locator(".heat-wave.is-lit")
          .count(),
        side === "rear-left" ? 3 : 1,
      );
    }
    const sizes = await card
      .locator(".quick-controls .quick-action")
      .evaluateAll((buttons) =>
        buttons.map((b) => ({
          w: b.getBoundingClientRect().width,
          h: b.getBoundingClientRect().height,
          icons: b.querySelectorAll(".action-icon").length,
        })),
      );
    assert.equal(sizes.length, 8);
    assert.ok(
      sizes.every((s) => s.w >= 44 && s.h >= 44 && s.icons === 1),
      "All eight controls have touch targets and an icon",
    );
    const actions = await card.locator(".quick-controls").boundingBox();
    assert.ok(actions.height < 650, "Comfort and access groups stay compact");
    const driverSelect = card.locator('[data-control="driver-seat"]');
    await driverSelect.selectOption("High");
    assert.equal(
      await driverSelect
        .locator("xpath=ancestor::label")
        .locator(".heat-wave.is-lit")
        .count(),
      3,
    );
    await driverSelect.selectOption("Low");
    assert.equal(
      await card.locator('[data-control="panel-driver-seat"]').inputValue(),
      "Low",
    );
    await driverSelect.selectOption("Off");
    assert.equal(
      await driverSelect
        .locator("xpath=ancestor::label")
        .locator(".heat-wave.is-lit")
        .count(),
      0,
    );
    await card
      .locator(".quick-controls")
      .getByRole("button", { name: "Stop climate", exact: true })
      .click();
    await card.locator("#panel-climate-start").selectOption("15 min");
    assert.equal(
      await card
        .getByRole("button", { name: "Stop climate", exact: true })
        .count(),
      2,
    );
    await card
      .getByRole("button", { name: "Steering heat · turn off", exact: true })
      .click();
    await card
      .getByRole("button", { name: "Steering heat · turn on", exact: true })
      .click();
    for (const [name, target] of [
      ["View lock and door security details", "security"],
      ["View vehicle location", "location"],
      ["View climate details", "climate"],
      ["View battery and charging details", "energy"],
      ["View range and energy details", "energy"],
      ["View vehicle sleep and diagnostic details", "diagnostics"],
      ["View connectivity and diagnostics", "diagnostics"],
    ]) {
      await card.getByRole("button", { name, exact: true }).click();
      await page.waitForFunction(
        (target) =>
          document.querySelector("#card").shadowRoot.activeElement?.id ===
          "ocean-section-" + target,
        target,
      );
      await page.waitForFunction((target) => {
        const r = document
          .querySelector("#card")
          .shadowRoot.getElementById("ocean-section-" + target)
          .getBoundingClientRect();
        return r.top >= 0 && r.top < innerHeight;
      }, target);
    }
    if (viewport.width === 1440) {
      await card.locator("canvas").scrollIntoViewIfNeeded();
      const canvas = await card.locator("canvas").boundingBox();
      await page.mouse.move(
        canvas.x + canvas.width / 2,
        canvas.y + canvas.height / 2,
      );
      const distance = await page.evaluate(() => {
        const t = document.querySelector("#card").twin;
        return t.camera.position.distanceTo(t.controls.target);
      });
      const scroll = await page.evaluate(() => scrollY);
      await page.mouse.wheel(0, 240);
      await page.waitForFunction((scroll) => scrollY > scroll + 50, scroll);
      assert.ok(
        Math.abs(
          (await page.evaluate(() => {
            const t = document.querySelector("#card").twin;
            return t.camera.position.distanceTo(t.controls.target);
          })) - distance,
        ) < 0.001,
        "Ordinary wheel scrolls the page without zoom",
      );
      await card.locator("canvas").scrollIntoViewIfNeeded();
      await card.locator("canvas").dispatchEvent("wheel", {
        deltaY: -60,
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
      });
      await page.waitForFunction((distance) => {
        const t = document.querySelector("#card").twin;
        return t.camera.position.distanceTo(t.controls.target) < distance - 0.1;
      }, distance);
      await card.locator("canvas").press("Home");
    }
    // Actual transforms, independent pivots, and both ends of each animation.
    await page
      .getByRole("button", { name: "Demo settings", exact: true })
      .click();
    await page
      .getByText("Simulated vehicle telemetry", { exact: true })
      .click();
    for (const [key, pivot, current] of [
      ["DOOR_FL_OPEN", "Hinge_Door_FL", "FL"],
      ["DOOR_FR_OPEN", "Hinge_Door_FR", "FR"],
      ["DOOR_RL_OPEN", "Hinge_Door_RL", "RL"],
      ["DOOR_RR_OPEN", "Hinge_Door_RR", "RR"],
      ["TRUNK_OPEN", "Hinge_Tailgate", "hatch"],
    ]) {
      if (!(await page.locator("#preview-tools").isVisible()))
        await page
          .getByRole("button", { name: "Demo settings", exact: true })
          .click();
      await page.locator('#simulation input[data-key="' + key + '"]').check();
      await page.getByRole("button", { name: "Close demo settings" }).click();
      await card.locator("canvas").scrollIntoViewIfNeeded();
      await page.waitForFunction(
        (k) => document.querySelector("#card").twin.current[k] > 0.95,
        current,
      );
      assert.equal(
        await page.evaluate((n) => {
          const t = document.querySelector("#card").twin;
          return t.nodes.get(n).quaternion.angleTo(t.rest.get(n).q) > 0.5;
        }, pivot),
        true,
      );
      await page
        .getByRole("button", { name: "Demo settings", exact: true })
        .click();
      await page.locator('#simulation input[data-key="' + key + '"]').uncheck();
      await page.getByRole("button", { name: "Close demo settings" }).click();
      await card.locator("canvas").scrollIntoViewIfNeeded();
      await page.waitForFunction(
        (k) => document.querySelector("#card").twin.current[k] < 0.05,
        current,
      );
    }
    await page
      .getByRole("button", { name: "Demo settings", exact: true })
      .click();
    await page.locator('#simulation input[data-key="LOCK_STATUS"]').check();
    await page.getByRole("button", { name: "Close demo settings" }).click();
    await card.locator("canvas").scrollIntoViewIfNeeded();
    await page.waitForFunction(
      () => document.querySelector("#card").twin.current.handles > 0.95,
    );
    // Changing all factory wheels keeps one geometry family at each hub.
    for (const wheel of [
      "F3A_22",
      "F3B_22",
      "F5A_22",
      "F5B_22",
      "F6_22",
      "F7_20",
    ]) {
      assert.equal(
        await page.evaluate((wheel) => {
          const t = document.querySelector("#card").twin;
          t.update({ ...t.values, wheel });
          return ["FL", "FR", "RL", "RR"].every(
            (k) =>
              ["F3", "F5", "F6", "F7"].filter(
                (f) => t.nodes.get("WheelStyle_" + f + "_" + k).visible,
              ).length === 1,
          );
        }, wheel),
        true,
      );
    }
    assert.equal(
      await card
        .locator('[data-control="locks"] .action-icon')
        .getAttribute("data-symbol"),
      "unlock",
    );
    assert.equal(
      await card
        .locator('[data-control="locks"] .action-icon')
        .evaluate((el) => getComputedStyle(el).color),
      "rgb(237, 137, 122)",
    );
    await card.getByRole("button", { name: "Lock", exact: true }).click();
    assert.equal(
      await card
        .locator('[data-control="locks"] .action-icon')
        .getAttribute("data-symbol"),
      "lock",
    );
    assert.equal(
      await card
        .locator('[data-control="locks"] .action-icon')
        .evaluate((el) => getComputedStyle(el).color),
      "rgb(67, 191, 152)",
    );

    await card
      .getByText("Demo: Lock simulated. No vehicle command sent.")
      .waitFor();
    await card.getByRole("button", { name: "Open boot", exact: true }).click();
    await card.getByRole("button", { name: "Close boot", exact: true }).click();
    assert.equal(
      await card
        .getByRole("button", { name: "Open boot", exact: true })
        .count(),
      1,
    );
    await page.evaluate(() => {
      const c = document.querySelector("#card"),
        editor = document.createElement("ocean-control-centre-editor");
      editor.id = "order-editor";
      document.body.append(editor);
      editor.setConfig(c.cfg);
      editor.addEventListener("config-changed", (e) => {
        c.cfg = { ...e.detail.config };
        c.render();
      });
    });
    const editor = page.locator("#order-editor");
    await editor
      .getByRole("button", { name: "Move location up", exact: true })
      .click();
    assert.deepEqual(
      await card
        .locator(".grid > .section")
        .evaluateAll((els) => els.map((el) => el.getAttribute("aria-label"))),
      ["Energy", "Security", "Location", "Climate", "Journeys", "Diagnostics"],
    );
    await editor
      .getByRole("button", { name: "Move location down", exact: true })
      .click();
    await page.evaluate(() => document.querySelector("#order-editor").remove());
    assert.equal(await card.locator(".card-order-controls").count(), 6);
    assert.equal(
      await card
        .locator(".card-order-controls button")
        .first()
        .evaluate(
          (el) =>
            el.getBoundingClientRect().height <= 24 &&
            getComputedStyle(el.parentElement).position === "absolute",
        ),
      true,
    );
    await card
      .getByRole("button", { name: "Move Location card up", exact: true })
      .click();
    assert.deepEqual(
      await card
        .locator(".grid > .section")
        .evaluateAll((els) => els.map((el) => el.getAttribute("aria-label"))),
      ["Energy", "Security", "Location", "Climate", "Journeys", "Diagnostics"],
    );
    await page.evaluate(() => {
      const c = document.querySelector("#card");
      c.setConfig(c.cfg);
    });
    assert.deepEqual(
      await card
        .locator(".grid > .section")
        .evaluateAll((els) => els.map((el) => el.getAttribute("aria-label"))),
      ["Energy", "Security", "Location", "Climate", "Journeys", "Diagnostics"],
    );
    await card
      .getByRole("button", { name: "Move Location card down", exact: true })
      .click();
    // Seat controls and climate indicators follow driving position.
    for (const steering of ["lhd", "rhd"]) {
      await page.evaluate((steering) => {
        const c = document.querySelector("#card");
        c.cfg.steering = steering;
        c.render();
      }, steering);
      assert.equal(
        await card
          .locator(".cabin-front .seat")
          .first()
          .getAttribute("data-seat"),
        steering === "lhd" ? "SEAT_HEAT_DRIVER" : "SEAT_HEAT_PASSENGER",
      );
      assert.equal(
        await card
          .locator(".quick-controls [data-seat-select]")
          .first()
          .getAttribute("data-control"),
        steering === "lhd" ? "driver-seat" : "passenger-seat",
      );
      const seatPositions = await card
        .locator(".quick-controls [data-seat-select]")
        .evaluateAll((els) =>
          els.map((el) => ({
            x: el.getBoundingClientRect().x,
            y: el.getBoundingClientRect().y,
          })),
        );
      assert.equal(
        seatPositions[0].y,
        seatPositions[1].y,
        "Seat controls stay paired on one row",
      );
      assert.ok(seatPositions[0].x < seatPositions[1].x);
    }
    await page
      .getByRole("button", { name: "Demo settings", exact: true })
      .click();
    await page.getByRole("button", { name: "Switch light / dark" }).click();
    await page.getByRole("button", { name: "Close demo settings" }).click();
    await checkSeatColours(card);
    await freshVehicleFrame(page, card);
    await card.locator("canvas").screenshot({
      path: "test-results/vehicle-light-" + viewport.width + ".png",
    });
    await page.screenshot({
      path: "test-results/demo-light-" + viewport.width + ".png",
      fullPage: true,
    });
    assert.deepEqual(errors, []);
    assert.deepEqual(
      external,
      [],
      "Standalone demo never requests external services",
    );
    console.log(`Desktop/tablet/phone checks passed: ${viewport.width}px`);
    await page.close();
  }
  const haPreview = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  await haPreview.goto(`${previewBase}/demo.html?ha=1`);
  assert.equal(await haPreview.locator(".preview-toolbar").isVisible(), false);
  assert.equal(
    await haPreview.locator("#demo-tools").getAttribute("slot"),
    "settings",
  );
  await haPreview
    .getByRole("button", { name: "Card settings", exact: true })
    .click();
  await haPreview
    .locator("ocean-control-centre-editor")
    .getByRole("button", { name: "Move location up", exact: true })
    .waitFor();
  assert.equal(
    await haPreview
      .getByRole("button", { name: "Demo settings", exact: true })
      .count(),
    0,
  );
  await haPreview
    .getByRole("button", { name: "Close card settings", exact: true })
    .click();
  const previewCard = haPreview.locator("ocean-control-centre");
  await previewCard
    .getByRole("button", { name: "Open boot", exact: true })
    .click();
  assert.equal(
    await previewCard
      .getByRole("button", { name: "Opening…", exact: true })
      .getAttribute("aria-busy"),
    "true",
  );
  assert.equal(
    await previewCard.locator(".security-boot .is-pending").count(),
    1,
  );
  await previewCard
    .getByRole("button", { name: "Close boot", exact: true })
    .waitFor();
  await previewCard
    .getByRole("button", { name: "Close boot", exact: true })
    .click();
  await previewCard
    .getByRole("button", { name: "Closing…", exact: true })
    .waitFor();
  await previewCard
    .getByRole("button", { name: "Open boot", exact: true })
    .waitFor();
  await haPreview.evaluate(() => {
    const c = document.querySelector("#card");
    c.cfg.demo_language = "en-US";
    c.render();
  });
  assert.equal(
    await previewCard
      .getByRole("button", { name: "Open trunk", exact: true })
      .count(),
    1,
  );
  assert.equal(
    await previewCard
      .locator(".security-boot")
      .getByText("Trunk", { exact: true })
      .count(),
    1,
  );
  await haPreview.close();
  // Exercise the HA-facing path with synthetic registries, state history and a
  // native-map stand-in. No real HA instance, identifiers or services are used.
  const live = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  await live.goto(`${previewBase}/demo.html`);
  await live.evaluate(async () => {
    const c = document.querySelector("#card");
    c.setConfig({ enable_3d: false, remote_controls: true });
    const specs = [
      ["sensor", "SOC"],
      ["sensor", "RANGE"],
      ["sensor", "device_last_update"],
      ["lock", "doors_lock"],
      ["binary_sensor", "DOOR_FL_OPEN"],
      ["device_tracker", "device_location"],
    ];
    const rows = specs.flatMap(([domain, key]) =>
      ["a", "b"].map((device) => ({
        entity_id: domain + ".renamed_" + key.toLowerCase() + "_" + device,
        device_id: device,
        platform: "ocean_pulse",
        unique_id: "SYNTHETIC_" + key,
      })),
    );
    window.serviceCalls = [];
    window.apiCalls = [];
    window.mapConfigs = [];
    window.mockStates = {};
    for (const r of rows)
      window.mockStates[r.entity_id] = {
        entity_id: r.entity_id,
        state:
          r.entity_id.startsWith("button.") || r.entity_id.startsWith("lock.")
            ? "unknown"
            : r.entity_id.includes("soc")
              ? "72"
              : r.entity_id.includes("last_update")
                ? "2020-01-01T00:00:00Z"
                : "unavailable",
        attributes: {},
      };
    window.mockStates["device_tracker.renamed_device_location_a"] = {
      entity_id: "device_tracker.renamed_device_location_a",
      state: "not_home",
      attributes: {
        latitude: 0,
        longitude: 0,
        last_captured: "2020-01-01T00:00:00Z",
      },
    };
    window.mapMounts = 0;
    window.mapUnmounts = 0;
    customElements.define(
      "ocean-test-map",
      class extends HTMLElement {
        connectedCallback() {
          window.mapMounts++;
        }
        disconnectedCallback() {
          window.mapUnmounts++;
        }
      },
    );
    window.loadCardHelpers = async () => ({
      createCardElement: (cfg) => {
        window.mapConfigs.push(cfg);
        const el = document.createElement("ocean-test-map");
        el.style.cssText = "display:block;height:240px";
        el.addEventListener("pointerdown", () => {
          el.dataset.camera = "panned-and-zoomed";
        });
        el.textContent = "Synthetic native map";
        return el;
      },
    });
    window.mockHass = {
      locale: { language: "en" },
      states: window.mockStates,
      callWS: async (q) =>
        q.type.includes("entity_registry")
          ? rows
          : [
              { id: "a", name_by_user: "Synthetic Ocean A" },
              { id: "b", name_by_user: "Synthetic Ocean B" },
            ],
      callApi: async (method, url) => {
        window.apiCalls.push(url);
        return [
          [
            {
              entity_id: "sensor.renamed_soc_a",
              state: "50",
              last_changed: "2026-01-01T00:00:00Z",
            },
            { state: "72", last_changed: "2026-01-01T01:00:00Z" },
          ],
        ];
      },
      callService: async (...args) => {
        window.serviceCalls.push(args);
      },
    };
    c.hass = window.mockHass;
  });
  const card = live.locator("ocean-control-centre");
  await card.locator("#vehicle").selectOption("a");
  await card.locator(".chart svg").waitFor();
  assert.equal(
    await card
      .locator(".security")
      .getByText("Locked", { exact: true })
      .count(),
    0,
  );
  await card.getByText("Stale / age unknown", { exact: true }).waitFor();
  await card.getByRole("button", { name: "Show vehicle map" }).click();
  await card.getByText("Synthetic native map", { exact: true }).waitFor();
  assert.deepEqual(await live.evaluate(() => window.mapConfigs[0].entities), [
    {
      entity: "device_tracker.renamed_device_location_a",
      name: "🚗 Synthetic Ocean A",
      label_mode: "name",
    },
  ]);
  // A card rebuild (the same path used on dashboard refresh) remembers map opt-in.
  await live.evaluate(async () => {
    const c = document.querySelector("#card");
    c.setConfig({ enable_3d: false, device_id: "a" });
    c.hass = window.mockHass;
    await c.discover();
  });
  await card.getByText("Synthetic native map", { exact: true }).waitFor();
  assert.equal(
    await card.getByRole("button", { name: "Show vehicle map" }).count(),
    0,
  );
  // The live cog delegates to HA's editor at the correct nested card path.
  await live.evaluate(() => {
    const c = document.querySelector("#card");
    const view = document.createElement("hui-view");
    view.index = 0;
    const wrapper = document.createElement("hui-card");
    wrapper.config = c.rawConfig;
    view.lovelace = {
      mode: "storage",
      config: { views: [{ cards: [wrapper.config] }] },
    };
    c._hass.user = { is_admin: true };
    c.parentNode.insertBefore(view, c);
    view.append(wrapper);
    wrapper.append(c);
    view.addEventListener("ll-edit-card", (e) => {
      window.editPath = e.detail.path;
    });
    c.hass = window.mockHass;
  });
  await card
    .getByRole("button", { name: "Card settings", exact: true })
    .click();
  assert.deepEqual(await live.evaluate(() => window.editPath), [
    "views",
    0,
    "cards",
    0,
  ]);
  // HA updates and history/control redraws must not unmount an active map
  // or collapse the document and reset the scroll position.
  await card.getByText("Synthetic native map", { exact: true }).click();
  const beforeMap = await live.evaluate(() => ({
    y: scrollY,
    mounts: window.mapMounts,
    unmounts: window.mapUnmounts,
  }));
  assert.ok(
    beforeMap.y > 100,
    "Regression starts with the page scrolled down to the map",
  );
  await live.evaluate(async () => {
    const c = document.querySelector("#card");
    const root = c.shadowRoot.querySelector("ha-card");
    const map = c.mapCard;
    for (let i = 0; i < 6; i++) {
      window.mockHass.states["sensor.renamed_soc_a"] = {
        ...window.mockHass.states["sensor.renamed_soc_a"],
        state: String(73 + i),
      };
      c.hass = { ...window.mockHass };
      c.render();
      await new Promise(requestAnimationFrame);
    }
    window.sameMap =
      c.mapCard === map && c.shadowRoot.querySelector("ha-card") === root;
  });
  const afterMap = await live.evaluate(() => ({
    y: scrollY,
    mounts: window.mapMounts,
    unmounts: window.mapUnmounts,
    camera: document.querySelector("#card").mapCard.dataset.camera,
    same: window.sameMap,
  }));
  assert.equal(
    afterMap.mounts,
    beforeMap.mounts,
    "No map reconnects during repeated HA updates",
  );
  assert.equal(
    afterMap.unmounts,
    beforeMap.unmounts,
    "No map disconnects during repeated HA updates",
  );
  assert.equal(afterMap.same, true);
  assert.equal(afterMap.camera, "panned-and-zoomed");
  assert.ok(
    Math.abs(afterMap.y - beforeMap.y) <= 2,
    "Scroll position survives repeated telemetry updates",
  );
  assert.equal(await card.locator(".soc").textContent(), "78");
  await card.getByRole("button", { name: "Unlock", exact: true }).click();
  await live
    .getByRole("dialog", { name: "Send vehicle command" })
    .getByLabel("Don't show this again", { exact: true })
    .check();
  await live
    .getByRole("dialog", { name: "Send vehicle command" })
    .getByRole("button", { name: "Cancel", exact: true })
    .click();
  assert.equal(await live.evaluate(() => window.serviceCalls.length), 0);
  await card.getByRole("button", { name: "Unlock", exact: true }).click();
  assert.equal(
    await live
      .getByRole("dialog", { name: "Send vehicle command" })
      .getByLabel("Don't show this again", { exact: true })
      .isChecked(),
    false,
    "Cancelling does not remember the opt-out",
  );
  await live
    .getByRole("dialog", { name: "Send vehicle command" })
    .getByLabel("Don't show this again", { exact: true })
    .check();
  await live
    .getByRole("dialog", { name: "Send vehicle command" })
    .getByRole("button", { name: "Send command", exact: true })
    .click();
  await card
    .getByText("Command submitted. Check vehicle telemetry for confirmation.")
    .waitFor();
  assert.deepEqual(await live.evaluate(() => window.serviceCalls), [
    ["lock", "unlock", { entity_id: "lock.renamed_doors_lock_a" }],
  ]);
  assert.equal(
    await card.locator('[data-control="locks"]').getAttribute("aria-busy"),
    "true",
  );
  assert.equal(
    await card
      .locator('[data-control="nav-security"]')
      .getAttribute("aria-busy"),
    "true",
  );
  assert.equal(await card.locator(".security-lock .is-pending").count(), 1);
  await live.evaluate(() => {
    const c = document.querySelector("#card"),
      id = c.id("lock", "doors_lock");
    window.mockHass.states[id] = {
      ...window.mockHass.states[id],
      state: "unlocked",
      last_updated: new Date().toISOString(),
    };
    c.hass = window.mockHass;
  });
  assert.equal(
    await card.locator(".is-pending").count(),
    0,
    "Confirmed telemetry stops all lock spinners",
  );
  assert.equal(
    await card.getByRole("button", { name: "Lock", exact: true }).count(),
    1,
  );
  // Telemetry changes the next action even while a control retains focus.
  await live.evaluate(() => {
    const c = document.querySelector("#card");
    window.mockStates["lock.renamed_doors_lock_a"].state = "locked";
    c.hass = window.mockHass;
    c.shadowRoot.querySelector('[data-key="doors_unlock"]').focus();
    window.mockStates["lock.renamed_doors_lock_a"].state = "unlocked";
    c.hass = window.mockHass;
  });
  assert.equal(
    await card.getByRole("button", { name: "Lock", exact: true }).count(),
    1,
  );
  assert.equal(
    await card.getByRole("button", { name: "Unlock", exact: true }).count(),
    0,
  );
  // Remembered opt-out survives rebuilding the card; settings restores it.
  await live.evaluate(() => {
    const c = document.querySelector("#card");
    c.setConfig(c.rawConfig);
    c.hass = window.mockHass;
  });
  await card.getByRole("button", { name: "Lock", exact: true }).click();
  assert.equal(
    await live.getByRole("dialog", { name: "Send vehicle command" }).count(),
    0,
  );
  assert.equal(await live.evaluate(() => window.serviceCalls.length), 2);
  await live.evaluate(() => {
    const c = document.querySelector("#card"),
      id = c.id("lock", "doors_lock");
    window.mockHass.states[id] = {
      ...window.mockHass.states[id],
      state: "locked",
      last_updated: "opt-out-confirmed",
    };
    c.hass = window.mockHass;
    const editor = document.createElement("ocean-control-centre-editor");
    editor.id = "approval-settings-test";
    editor.setConfig(c.rawConfig);
    editor.hass = window.mockHass;
    editor.addEventListener("config-changed", (e) => {
      c.setConfig(e.detail.config);
      c.hass = window.mockHass;
    });
    document.body.append(editor);
  });
  const settings = live.locator("#approval-settings-test");
  assert.equal(
    await settings
      .getByLabel("Confirm vehicle commands", { exact: true })
      .isChecked(),
    false,
  );
  await settings
    .getByLabel("Confirm vehicle commands", { exact: true })
    .check();
  await card.getByRole("button", { name: "Unlock", exact: true }).click();
  await live
    .getByRole("dialog", { name: "Send vehicle command" })
    .press("Escape");
  assert.equal(
    await live.evaluate(() => window.serviceCalls.length),
    2,
    "Escape never sends a command",
  );
  await settings
    .getByLabel("Confirm vehicle commands", { exact: true })
    .uncheck();
  await card.getByRole("button", { name: "Unlock", exact: true }).click();
  assert.equal(
    await live.getByRole("dialog", { name: "Send vehicle command" }).count(),
    0,
  );
  assert.equal(await live.evaluate(() => window.serviceCalls.length), 3);
  await live.evaluate(() => {
    const c = document.querySelector("#card"),
      id = c.id("lock", "doors_lock");
    window.mockHass.states[id] = {
      ...window.mockHass.states[id],
      state: "unlocked",
      last_updated: "settings-off-confirmed",
    };
    c.hass = window.mockHass;
  });
  await settings
    .getByLabel("Confirm vehicle commands", { exact: true })
    .check();
  await card.getByRole("button", { name: "Lock", exact: true }).click();
  await live.evaluate(() => {
    const c = document.querySelector("#card");
    c.hass = { ...window.mockHass };
  });
  assert.equal(
    await live
      .getByRole("dialog", { name: "Send vehicle command" })
      .isVisible(),
    true,
    "Telemetry cannot discard the approval dialog",
  );
  await live.evaluate(() => {
    const c = document.querySelector("#card");
    c.setConfig({ ...c.rawConfig, device_id: "b" });
    c.hass = window.mockHass;
  });
  assert.equal(
    await live.getByRole("dialog", { name: "Send vehicle command" }).count(),
    0,
  );
  assert.equal(
    await live.evaluate(() => window.serviceCalls.length),
    3,
    "Vehicle change cancels the pending approval",
  );
  // Switching vehicles clears the old vehicle's history and map permission.
  await card.locator("#vehicle").selectOption("b");
  assert.equal(
    await card.getByText("Synthetic native map", { exact: true }).count(),
    0,
  );
  await card
    .getByText(
      "No available GPS position. An unavailable tracker is never shown as a current location.",
    )
    .waitFor();
  await live.close();

  // Asset load failure must remain usable.
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.route(/\/ocean-renderer\.js(?:\?.*)?$/, (r) => r.abort());
  await page.goto(`${previewBase}/demo.html`);
  await page
    .locator("ocean-control-centre")
    .getByText("3D assets unavailable · showing schematic")
    .waitFor();
  assert.equal(
    await page.locator("ocean-control-centre .fallback svg").isVisible(),
    true,
  );
  await page.close();
} finally {
  await browser.close();
}

await import("./ocean-comfort.browser.mjs");
await import("./ocean-model.browser.mjs");
await import("./ocean-hvac.browser.mjs");
