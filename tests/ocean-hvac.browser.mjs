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
    const moduleRequests = [];
    page.on("request", (request) => moduleRequests.push(request.url()));
    await page.route("**/demo.html?ha=1", async (route) => {
      const response = await route.fetch();
      const html = (await response.text()).replace('./ocean-control-centre.js"', './ocean-control-centre.js?v=upgrade-test"');
      await route.fulfill({response, body: html});
    });
    await page.goto(base + "/demo.html?ha=1");
    await page.locator(".quick-controls").waitFor();
    assert.ok(moduleRequests.some((url) => url.endsWith("/ocean-styles.js?v=upgrade-test")), "Stylesheet must inherit the module cache version");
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
          "steering_wheel_heat",
        ].map((key) => [
          "switch",
          key,
          "off",
          { reported_state: "off", command_pending: false },
        ]),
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
          "select",
          "cabin_climate",
          "Off",
          { options: ["Off", "5 min", "15 min", "30 min"] },
        ],
        ["binary_sensor", "CLIMATE_ON", "off", {}],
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
        ["sensor", "PASS_TEMP", "20", { unit_of_measurement: "°C" }],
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

    assert.equal(
      await climate
        .locator("[data-hvac-fan]")
        .evaluate((select) => getComputedStyle(select).fontSize),
      "16px",
    );
    for (const heading of await card
      .locator("[data-climate-start] optgroup")
      .all()) {
      assert.equal(
        await heading.getAttribute("label"),
        "Choose climate duration",
      );
      assert.equal(
        await heading.evaluate((group) => getComputedStyle(group).fontSize),
        "16px",
      );
    }
    const fanOffset = await climate
      .locator(".fan-speed-badge")
      .evaluate((wrapper) => {
        const value = wrapper;
        const range = document.createRange();
        range.selectNodeContents(value);
        const text = range.getBoundingClientRect(),
          box = wrapper.getBoundingClientRect();
        return Math.abs((text.left + text.right - box.left - box.right) / 2);
      });
    assert.ok(fanOffset < 0.5, `Fan value is offset by ${fanOffset}px`);
    for (const bounds of await climate
      .locator(".seat-selector select")
      .evaluateAll((selects) =>
        selects.map((select) => {
          const picker = select.getBoundingClientRect(),
            tile = select.closest("label").getBoundingClientRect();
          return {
            width: Math.abs(picker.width - tile.width),
            height: Math.abs(picker.height - tile.height),
            x: Math.abs(picker.x - tile.x),
            y: Math.abs(picker.y - tile.y),
          };
        }),
      ))
      assert.ok(
        Object.values(bounds).every((value) => value < 1),
        JSON.stringify(bounds),
      );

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

    const alignedClimateRows = await climate
      .locator(".cabin-airflow")
      .evaluate((airflow) => {
        const rows = [
          [
            airflow.querySelector(".fan-control"),
            airflow.querySelector(".cabin-temperature .visual-readout"),
            airflow.querySelector('[data-hvac-toggle="RECIRCULATION"]'),
          ],
          [...airflow.querySelectorAll(".climate-systems>.visual-readout")],
        ];
        return rows.map((row) =>
          row.map((tile) =>
            Object.fromEntries(
              [
                ["icon", tile.querySelector(".action-icon")],
                [
                  "description",
                  tile.querySelector(".fan-description,.readout-copy>span"),
                ],
                [
                  "state",
                  tile.querySelector(".fan-speed-badge,.readout-copy>strong"),
                ],
              ].map(([key, node]) => {
                const r = node.getBoundingClientRect();
                return [key, (r.top + r.bottom) / 2];
              }),
            ),
          ),
        );
      });
    for (const row of alignedClimateRows)
      for (const part of ["icon", "description", "state"])
        assert.ok(
          Math.max(...row.map((tile) => tile[part])) -
            Math.min(...row.map((tile) => tile[part])) <
            1,
          `${part} rows are not aligned: ${JSON.stringify(row)}`,
        );
    const temperatureLayout = async () =>
      climate.evaluate((panel) =>
        Object.fromEntries(
          [
            ".cabin-airflow",
            ".cabin-rear",
            '[aria-label="Driver temperature"]',
            '[aria-label="Passenger temperature"]',
          ].map((selector) => {
            const box = panel.querySelector(selector).getBoundingClientRect();
            return [
              selector,
              {
                x: box.x,
                y: box.y + scrollY,
                width: box.width,
                height: box.height,
              },
            ];
          }),
        ),
      );
    const beforeTemperatureEdit = await temperatureLayout();
    const stableTemperatureLayout = async () => {
      const current = await temperatureLayout();
      for (const key of Object.keys(current))
        for (const dimension of ["x", "y", "width", "height"])
          assert.ok(
            Math.abs(
              current[key][dimension] - beforeTemperatureEdit[key][dimension],
            ) < 0.5,
            `Temperature edit moved ${key} ${dimension}`,
          );
    };
    assert.equal(
      await climate
        .locator('[aria-label="Increase passenger temperature"]')
        .isHidden(),
      true,
    );
    assert.equal(
      await climate
        .locator('[aria-label="Decrease passenger temperature"]')
        .isHidden(),
      true,
    );
    // HA renders reported sensor values as detail buttons, unlike demo divs.
    // Only +/- controls may be hidden or constrained to their small widths.
    const passengerValue = climate.locator('[aria-label="Passenger temperature"] .zone-setpoint');
    assert.equal(await passengerValue.isVisible(), true);
    assert.match(await passengerValue.innerText(), /20 °C/);
    await passengerValue.evaluate((readout) => {
      if (readout.tagName !== "BUTTON") throw new Error("Expected real sensor detail button");
    });
    const temperatureGeometry = await climate.locator(".temperature-adjust").evaluateAll((rows) =>
      rows.map((row) => {
        const parts = [...row.children].map((node) => {
          const b = node.getBoundingClientRect();
          return {left: b.left, right: b.right, width: b.width, centre: b.left + b.width / 2};
        });
        const text = row.querySelector("strong");
        const range = document.createRange();
        range.selectNodeContents(text);
        const b = range.getBoundingClientRect();
        return {parts, text: {left:b.left, right:b.right, centre:b.left + b.width/2}};
      }));
    for (const {parts, text} of temperatureGeometry) {
      assert.ok(parts[1].width >= 52, "Setpoint needs room between +/- buttons");
      assert.ok(text.left >= parts[0].right && text.right <= parts[2].left, "Setpoint must not overlap +/- buttons");
      assert.ok(Math.abs(text.centre - parts[1].centre) < 1, "Setpoint text must be centred");
    }
    const adjustSizes = await climate
      .locator(".temperature-adjust")
      .evaluateAll((nodes) =>
        nodes.map((node) => ({
          width: node.getBoundingClientRect().width,
          height: node.getBoundingClientRect().height,
        })),
      );
    assert.equal(adjustSizes[0].height, adjustSizes[1].height);
    await climate
      .getByRole("button", { name: "Increase driver temperature", exact: true })
      .click();
    assert.equal(await climate.locator("[data-temperature-apply]").count(), 1);

    const setCentre = await climate
      .locator(".cabin-front")
      .evaluate((front) => {
        const rows = [...front.querySelectorAll(".temperature-adjust")]
          .map((row) => row.getBoundingClientRect())
          .sort((a, b) => a.left - b.left);
        const button = front
          .querySelector("[data-temperature-apply]")
          .getBoundingClientRect();
        return {
          offset: Math.abs(
            (button.left + button.right - rows[0].right - rows[1].left) / 2,
          ),
          overlap: button.left < rows[0].right || button.right > rows[1].left,
        };
      });
    assert.ok(
      setCentre.offset < 1 && !setCentre.overlap,
      JSON.stringify(setCentre),
    );
    await stableTemperatureLayout();
    await climate
      .getByRole("button", { name: "Decrease driver temperature", exact: true })
      .click();
    assert.equal(
      await climate.locator("[data-temperature-apply]").count(),
      0,
      "Returning to reported temperature removes Set",
    );
    assert.equal(await page.evaluate(() => window.hvacCalls.length), 5);
    await stableTemperatureLayout();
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
    await stableTemperatureLayout();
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
    await stableTemperatureLayout();
    assert.match(
      await climate.locator('[aria-label="Driver temperature"]').innerText(),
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
    await page.evaluate(() => {
      const c = document.querySelector("#card");
      c._hass.config.country = "GB";
      c.render();
    });
    assert.match(await trips.innerText(), /10 mi/);
    assert.match(await trips.innerText(), /4 mi\/kWh/);
    await page.evaluate(() => {
      const c = document.querySelector("#card");
      c.cfg.distance_unit = "km";
      c.render();
    });
    assert.match(await trips.innerText(), /16.1 km/);
    assert.doesNotMatch(await trips.innerText(), /\bmi\b|mph/);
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
    for (const [selector, option] of [
      ["[data-hvac-fan]", "6"],
      ['[data-seat-select="SEAT_HEAT_DRIVER"]', "Low"],
      ["[data-climate-start]", "5 min"],
    ]) {
      const picker = climate.locator(selector);
      for (let attempt = 0; attempt < 2; attempt++) {
        await picker.selectOption(option);
        await page
          .getByRole("dialog", { name: "Send vehicle command" })
          .waitFor();
        await page.getByRole("button", { name: "Cancel", exact: true }).click();
        assert.equal(await page.evaluate(() => window.hvacCalls.length), 7);
      }
    }
    assert.equal(
      await climate
        .locator(".level-select,.fan-select,[data-climate-duration]")
        .count(),
      0,
      "Icon tiles have no separate dropdown fields",
    );

    await page.evaluate(() => {
      const c = document.querySelector("#card");
      c.cfg.confirm_commands = false;
      c.render();
    });
    const quick = card.locator(".quick-controls");
    // Climate is a single status/control tile: time picker when off, direct stop when on.
    const climateSize = await climate.locator(".climate-toggle").boundingBox();
    const stableClimateSize = async () => {
      const current = await climate.locator(".climate-toggle").boundingBox();
      assert.ok(
        Math.abs(current.width - climateSize.width) < 0.5 &&
          Math.abs(current.height - climateSize.height) < 0.5,
        "Climate control keeps its size in every state",
      );
    };

    for (const picker of await card.locator("[data-climate-start]").all()) {
      const heading = picker.locator('option[value=""]');
      assert.equal(await heading.getAttribute("hidden"), null);
      assert.equal(await heading.getAttribute("disabled"), "");
      assert.equal(await heading.textContent(), "Choose climate duration");
      assert.equal(await picker.locator("optgroup").count(), 0, "Native menu must not repeat the heading");
    }

    await climate.locator("[data-climate-start]").selectOption("30 min");
    await stableClimateSize();
    assert.deepEqual(await page.evaluate(() => window.hvacCalls.at(-1)), [
      "select",
      "select_option",
      { option: "30 min", entity_id: "select.synthetic_cabin_climate" },
    ]);
    for (const scope of [quick, climate])
      assert.equal(
        await scope.locator(".climate-toggle").getAttribute("aria-busy"),
        "true",
      );

    for (const alignment of await card
      .locator(".climate-toggle .action-label,.climate-toggle .readout-copy")
      .evaluateAll((copies) =>
        copies.map((copy) => {
          const label = copy.querySelector("span").getBoundingClientRect(),
            status = copy.querySelector("strong").getBoundingClientRect();
          return Math.abs(
            (label.left + label.right - status.left - status.right) / 2,
          );
        }),
      ))
      assert.ok(alignment < 1, `Climate caption offset: ${alignment}px`);
    await page.evaluate(() => {
      const c = document.querySelector("#card"),
        s = c._hass.states["binary_sensor.synthetic_climate_on"];
      s.state = "on";
      s.last_updated = "running";
      c.render();
    });
    assert.equal(
      await card
        .getByRole("button", { name: "Stop climate", exact: true })
        .count(),
      2,
    );
    await stableClimateSize();
    await quick
      .getByRole("button", { name: "Stop climate", exact: true })
      .click();
    await stableClimateSize();
    assert.deepEqual(await page.evaluate(() => window.hvacCalls.at(-1)), [
      "select",
      "select_option",
      { option: "Off", entity_id: "select.synthetic_cabin_climate" },
    ]);
    await page.evaluate(() => {
      const c = document.querySelector("#card"),
        s = c._hass.states["binary_sensor.synthetic_climate_on"];
      s.state = "off";
      s.last_updated = "stopped";
      c.render();
    });
    await stableClimateSize();
    for (const scope of [quick, climate])
      assert.equal(
        await scope
          .locator("[data-climate-start] option")
          .nth(1)
          .getAttribute("value"),
        "30 min",
      );
    for (const side of ["driver", "passenger", "rear_left", "rear_right"]) {
      const key = "SEAT_HEAT_" + side.toUpperCase();
      const panelSelect = climate.locator(`[data-seat-select="${key}"]`),
        quickSelect = quick.locator(`[data-seat-select="${key}"]`);
      const before = await page.evaluate(() => window.hvacCalls.length);
      await page.evaluate(() => {
        const c = document.querySelector("#card");
        c.render();
        c.render();
      });
      // Selecting Low directly must submit exactly one command, with no High/Medium cycle.
      await panelSelect.selectOption("Low");
      assert.equal(
        await page.evaluate(() => window.hvacCalls.length),
        before + 1,
      );
      assert.deepEqual(await page.evaluate(() => window.hvacCalls.at(-1)), [
        "select",
        "select_option",
        { option: "Low", entity_id: "select.synthetic_seat_heat_" + side },
      ]);
      assert.equal(await panelSelect.isDisabled(), true);
      assert.equal(await quickSelect.isDisabled(), true);
      await page.evaluate((side) => {
        const c = document.querySelector("#card"),
          s = c._hass.states["select.synthetic_seat_heat_" + side];
        s.state = "Low";
        s.last_updated = "optimistic";
        s.attributes.command_pending = true;
        c.render();
      }, side);
      assert.equal(await quickSelect.isDisabled(), true);
      await page.evaluate((side) => {
        const c = document.querySelector("#card"),
          s = c._hass.states["select.synthetic_seat_heat_" + side];
        s.attributes.reported_state = "Low";
        s.last_updated = "confirmed";
        s.attributes.command_pending = false;
        c.render();
      }, side);
      for (const select of [panelSelect, quickSelect]) {
        assert.equal(await select.inputValue(), "Low");
        assert.equal(await select.isDisabled(), false);
        assert.equal(
          await select
            .locator("xpath=ancestor::label")
            .locator(".heat-wave.is-lit")
            .count(),
          1,
        );
      }
    }

    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
      "No horizontal page overflow",
    );

    const wheel = climate.locator('[data-hvac-toggle="STEERING_WHEEL_HEAT"]');
    await wheel.click();
    assert.deepEqual(await page.evaluate(() => window.hvacCalls.at(-1)), [
      "switch",
      "turn_on",
      { entity_id: "switch.synthetic_steering_wheel_heat" },
    ]);
    assert.equal(await wheel.getAttribute("aria-busy"), "true");
    assert.equal(
      await quick
        .locator('[data-control="steering_wheel_heat"]')
        .getAttribute("aria-busy"),
      "true",
    );
    await page.evaluate(() => {
      const c = document.querySelector("#card"),
        s = c._hass.states["switch.synthetic_steering_wheel_heat"];
      s.state = "on";
      s.attributes.reported_state = "on";
      s.last_updated = "confirmed";
      c.render();
    });
    assert.equal(await wheel.getAttribute("aria-pressed"), "true");
    assert.equal(await wheel.getAttribute("aria-busy"), null);
    for (const steering of ["lhd", "rhd"]) {
      await page.evaluate((steering) => {
        const c = document.querySelector("#card");
        c.cfg.steering = steering;
        c.render();
      }, steering);

      const wheelCentre = await climate
        .locator(".steering-position")
        .evaluate((position) => {
          const box = position.getBoundingClientRect(),
            button = position.querySelector("button").getBoundingClientRect();
          return Math.abs(
            (box.left + box.right - button.left - button.right) / 2,
          );
        });
      assert.ok(
        wheelCentre < 1,
        `Steering heat offset in ${steering}: ${wheelCentre}px`,
      );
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
