// Synthetic 1.5.0 entities only; no HA instance or vehicle connection.
import { chromium } from "playwright";
import assert from "node:assert/strict";
const base = process.env.OCEAN_PREVIEW_URL || "http://127.0.0.1:8766";
const browser = await chromium.launch({ headless: true });
try {
  for (const width of [1280, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 1000 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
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
        ...[
          "ac",
          "climate_auto",
          "climate_sync",
          "recirculation",
          "max_defrost",
        ].map((key) => [
          "switch",
          key,
          "off",
          { reported_state: "off", command_pending: false },
        ]),
        [
          "number",
          "driver_temp_setpoint",
          "21",
          {
            min: 18,
            max: 32,
            step: 0.5,
            unit_of_measurement: "°C",
            reported_state: 21,
            command_pending: false,
          },
        ],
        [
          "select",
          "climate_fan_speed",
          "3",
          {
            options: ["Off", "1", "2", "3", "4", "5", "6", "7"],
            reported_state: "3",
            command_pending: false,
          },
        ],
        [
          "sensor",
          "current_trip",
          "16.09344",
          { unit_of_measurement: "km", last_known: true },
        ],
        [
          "sensor",
          "previous_trip_distance",
          "10",
          { unit_of_measurement: "mi" },
        ],
        [
          "sensor",
          "previous_trip_avg_speed",
          "16.09344",
          { unit_of_measurement: "km/h" },
        ],
        [
          "sensor",
          "previous_trip_efficiency",
          "6.437376",
          { unit_of_measurement: "km/kWh" },
        ],
        ["sensor", "CABIN_TEMP", "19.5", { unit_of_measurement: "°C" }],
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
      window.hvacCalls = [];
      c._hass = {
        states,
        locale: { language: "en-GB" },
        config: { unit_system: { length: "mi" } },
        callService: async (...args) => window.hvacCalls.push(args),
      };
      c.device = "synthetic";
      c.loaded = true;
      c.render();
    });
    const card = page.locator("ocean-control-centre");
    const climate = card.locator("#ocean-section-climate");
    const fanOffset = await climate
      .locator(".fan-select")
      .evaluate((wrapper) => {
        const value = wrapper.querySelector(".fan-select-value");
        const range = document.createRange();
        range.selectNodeContents(value);
        const text = range.getBoundingClientRect(),
          box = wrapper.getBoundingClientRect();
        return Math.abs((text.left + text.right - box.left - box.right) / 2);
      });
    assert.ok(fanOffset < 0.5, `Fan value is offset by ${fanOffset}px`);

    for (const key of [
      "AC_STATE",
      "AC_AUTO",
      "SYNC_ON",
      "RECIRCULATION",
      "FRONT_DEFROST",
    ]) {
      await page.evaluate(() => {
        const c = document.querySelector("#card");
        c.render();
        c.render();
      });
      const before = await page.evaluate(() => window.hvacCalls.length);
      const button = climate.locator(`[data-hvac-toggle="${key}"]`);
      await button.click();
      assert.equal(
        await page.evaluate(() => window.hvacCalls.length),
        before + 1,
      );
      assert.equal(await button.getAttribute("aria-busy"), "true");
      assert.equal(await button.isDisabled(), true);
      await page.evaluate((key) => {
        const c = document.querySelector("#card"),
          names = {
            AC_STATE: "ac",
            AC_AUTO: "climate_auto",
            SYNC_ON: "climate_sync",
            RECIRCULATION: "recirculation",
            FRONT_DEFROST: "max_defrost",
          };
        const s = c._hass.states["switch.synthetic_" + names[key]];
        s.state = "on";
        s.attributes.command_pending = true;
        s.last_updated = "optimistic";
        c.render();
      }, key);
      assert.equal(await button.getAttribute("aria-busy"), "true");
      await page.evaluate((key) => {
        const c = document.querySelector("#card"),
          names = {
            AC_STATE: "ac",
            AC_AUTO: "climate_auto",
            SYNC_ON: "climate_sync",
            RECIRCULATION: "recirculation",
            FRONT_DEFROST: "max_defrost",
          };
        const s = c._hass.states["switch.synthetic_" + names[key]];
        s.attributes.reported_state = "on";
        s.attributes.command_pending = false;
        s.last_updated = "confirmed";
        c.render();
      }, key);
      assert.equal(await button.getAttribute("aria-pressed"), "true");
      assert.equal(await button.getAttribute("aria-busy"), null);
    }
    await climate
      .getByRole("button", { name: "Increase driver temperature", exact: true })
      .click({ clickCount: 1 });
    await climate
      .getByRole("button", { name: "Increase driver temperature", exact: true })
      .click();
    assert.equal(
      await page.evaluate(() => window.hvacCalls.length),
      5,
      "Adjusting does not send commands",
    );
    await page.evaluate(() => document.querySelector("#card").render());
    await climate
      .getByRole("button", { name: "Set 22 °C", exact: true })
      .click();
    let call = await page.evaluate(() => window.hvacCalls.at(-1));
    assert.deepEqual(call, [
      "number",
      "set_value",
      { value: 22, entity_id: "number.synthetic_driver_temp_setpoint" },
    ]);
    assert.match(
      await climate.locator(".temperature-control").innerText(),
      /Setting temperature/,
    );
    await page.evaluate(() => {
      const c = document.querySelector("#card"),
        s = c._hass.states["number.synthetic_driver_temp_setpoint"];
      s.state = "22";
      s.attributes.reported_state = 22;
      s.last_updated = "confirmed";
      c.render();
    });
    await climate
      .getByRole("combobox", { name: "Fan speed", exact: true })
      .selectOption("5");
    call = await page.evaluate(() => window.hvacCalls.at(-1));
    assert.deepEqual(call, [
      "select",
      "select_option",
      { option: "5", entity_id: "select.synthetic_climate_fan_speed" },
    ]);
    assert.match(
      await climate.locator(".fan-control").innerText(),
      /Setting fan/,
    );
    await page.evaluate(() => {
      const c = document.querySelector("#card"),
        s = c._hass.states["select.synthetic_climate_fan_speed"];
      s.state = "5";
      s.attributes.reported_state = "5";
      s.last_updated = "confirmed";
      c.render();
    });
    const trips = card.locator("#ocean-section-journeys");
    assert.match(await trips.innerText(), /10 mi/);
    assert.match(await trips.innerText(), /4 mi\/kWh/);
    assert.match(await trips.innerText(), /Last known/);
    await page.evaluate(() => {
      const c = document.querySelector("#card");
      c._hass.config.unit_system.length = "km";
      c.render();
    });
    assert.doesNotMatch(await trips.innerText(), /\bmi\b|mph/);
    assert.match(await trips.innerText(), /16.1 km/);
    // Approval stays explicit and cancellation sends nothing.
    await page.evaluate(() => {
      const c = document.querySelector("#card");
      c.cfg.confirm_commands = true;
      c.render();
    });
    await climate.locator('[data-hvac-toggle="AC_STATE"]').click();
    await page.getByRole("dialog", { name: "Send vehicle command" }).waitFor();
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    assert.equal(await page.evaluate(() => window.hvacCalls.length), 7);
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
      "No horizontal page overflow",
    );
    for (const steering of ["lhd", "rhd"]) {
      await page.evaluate((steering) => {
        const c = document.querySelector("#card");
        c.cfg.steering = steering;
        c.render();
      }, steering);
      const sides = await climate
        .locator(".cabin-front .seat")
        .evaluateAll((nodes) => nodes.map((n) => n.dataset.seat));
      assert.equal(
        sides[0],
        steering === "lhd" ? "SEAT_HEAT_DRIVER" : "SEAT_HEAT_PASSENGER",
      );
    }
    await climate.screenshot({ path: `test-results/hvac-${width}.png` });
    assert.deepEqual(errors, []);
    console.log(
      `HVAC controls, pending feedback and localised journeys passed: ${width}px`,
    );
    await page.close();
  }
} finally {
  await browser.close();
}
