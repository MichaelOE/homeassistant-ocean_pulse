// Live-style synthetic entities: no cloud, HA instance or real vehicle commands.
import { chromium } from "playwright";
import assert from "node:assert/strict";
const base = process.env.OCEAN_PREVIEW_URL || "http://127.0.0.1:8766";
const browser = await chromium.launch({ headless: true });
try {
  for (const width of [1280, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    await page.goto(base + "/demo.html?ha=1");
    await page.locator(".quick-controls").waitFor();
    await page.evaluate(() => {
      const c = document.querySelector("#card");
      c.setConfig({
        demo: false,
        device_id: "synthetic",
        enable_3d: false,
        show_location: false,
        show_history: false,
        remote_controls: true,
        confirm_commands: false,
      });
      const specs = [
        ...["driver", "passenger", "rear_left", "rear_right"].map((side) => [
          "select",
          "seat_heat_" + side,
          "Off",
          {
            options: ["Off", "Low", "Medium", "High"],
            reported_state: "Off",
            command_pending: false,
          },
        ]),
        [
          "switch",
          "steering_wheel_heat",
          "off",
          { reported_state: "off", command_pending: false },
        ],
        [
          "select",
          "cabin_climate",
          "Off",
          { options: ["Off", "5 min", "15 min", "30 min"] },
        ],
        ...["CLIMATE_ON", "FRONT_DEFROST", "REAR_DEFROST"].map((key) => [
          "binary_sensor",
          key,
          "off",
          {},
        ]),
      ];
      c.rows = specs.map(([domain, key]) => ({
        entity_id: domain + ".synthetic_" + key.toLowerCase(),
        unique_id: "SYNTHETIC_" + key,
        device_id: "synthetic",
        platform: "ocean_pulse",
      }));
      const states = Object.fromEntries(
        specs.map(([domain, key, state, attributes]) => [
          domain + ".synthetic_" + key.toLowerCase(),
          {
            entity_id: domain + ".synthetic_" + key.toLowerCase(),
            state,
            attributes,
            last_updated: "before",
          },
        ]),
      );
      window.comfortCalls = [];
      c._hass = {
        states,
        callService: async (...args) => window.comfortCalls.push(args),
      };
      c.devices = [{ id: "synthetic", name: "Synthetic Ocean" }];
      c.device = "synthetic";
      c.loaded = true;
      c.render();
    });
    const card = page.locator("ocean-control-centre");
    const controls = [
      ...["driver", "passenger", "rear_left", "rear_right"].map((side) => ({
        selector: `[data-control="${side.replace("_", "-")}-seat"]`,
        domain: "select",
        key: "seat_heat_" + side,
        before: "Off",
        after: "High",
      })),
      {
        selector: '[data-control="steering_wheel_heat"]',
        domain: "switch",
        key: "steering_wheel_heat",
        before: "off",
        after: "on",
      },
      {
        selector: '[data-control="climate"]',
        domain: "select",
        key: "cabin_climate",
        before: "Off",
        after: "15 min",
        readout: "binary_sensor.synthetic_climate_on",
      },
    ];
    for (const control of controls) {
      const button = card.locator(control.selector);
      const feedback =
        control.key === "cabin_climate"
          ? card.locator(".quick-controls .climate-toggle")
          : control.key.startsWith("seat_heat_")
            ? button.locator("xpath=ancestor::label")
            : button;
      if (
        control.key.startsWith("seat_heat_") ||
        control.key === "cabin_climate"
      )
        await button.selectOption(control.after);
      else await button.click();
      assert.equal(await feedback.getAttribute("aria-busy"), "true");
      assert.equal(await button.isDisabled(), true);
      assert.equal(
        await feedback
          .locator(".action-icon")
          .evaluate((el) => getComputedStyle(el).animationName),
        "ocean-lock-wait",
      );
      await page.evaluate((control) => {
        const c = document.querySelector("#card"),
          id = control.domain + ".synthetic_" + control.key;
        c._hass.states[id] = {
          ...c._hass.states[id],
          state: control.after,
          last_updated: "requested",
          attributes: {
            ...c._hass.states[id].attributes,
            reported_state: control.before,
            command_pending: true,
          },
        };
        c.hass = c._hass;
      }, control);
      assert.equal(
        await feedback.getAttribute("aria-busy"),
        "true",
        "Optimistic changes cannot confirm a command",
      );
      await page.evaluate((control) => {
        const c = document.querySelector("#card"),
          id = control.domain + ".synthetic_" + control.key;
        c._hass.states[id] = {
          ...c._hass.states[id],
          last_updated: "confirmed",
          attributes: {
            ...c._hass.states[id].attributes,
            reported_state: control.after,
            command_pending: false,
          },
        };
        if (control.readout)
          c._hass.states[control.readout] = {
            ...c._hass.states[control.readout],
            state: "on",
            last_updated: "confirmed",
          };
        c.hass = c._hass;
      }, control);
      assert.equal(await feedback.getAttribute("aria-busy"), null);
      assert.equal(await button.isDisabled(), false);
    }
    const calls = await page.evaluate(() => window.comfortCalls);
    assert.equal(calls.length, 6);
    assert.deepEqual(calls[0], [
      "select",
      "select_option",
      { option: "High", entity_id: "select.synthetic_seat_heat_driver" },
    ]);
    assert.deepEqual(calls[4], [
      "switch",
      "turn_on",
      { entity_id: "switch.synthetic_steering_wheel_heat" },
    ]);
    assert.deepEqual(calls[5], [
      "select",
      "select_option",
      { option: "15 min", entity_id: "select.synthetic_cabin_climate" },
    ]);
    // Live readouts are buttons, unlike the demo's divs. Both must fill and centre.
    for (const selector of [".windscreen-readout", ".rear-window-readout"]) {
      const geometry = await card.locator(selector).evaluate((wrapper) => {
        const button = wrapper.querySelector("button"),
          r = button.getBoundingClientRect(),
          w = wrapper.getBoundingClientRect(),
          icon = button.querySelector("svg").getBoundingClientRect(),
          text = button.querySelector(".readout-copy").getBoundingClientRect();
        return {
          widthDifference: w.width - r.width,
          centreDifference: Math.abs(
            (icon.left + text.right) / 2 - (r.left + r.right) / 2,
          ),
        };
      });
      assert.ok(geometry.widthDifference < 3, JSON.stringify(geometry));
      assert.ok(geometry.centreDifference < 2, JSON.stringify(geometry));
    }
    console.log(
      `Live comfort feedback and defrost alignment passed: ${width}px`,
    );
    await page.close();
  }
} finally {
  await browser.close();
}
