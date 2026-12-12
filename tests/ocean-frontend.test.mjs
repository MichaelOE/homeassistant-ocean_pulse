import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
const path = new URL(
  "../custom_components/ocean_pulse/frontend/ocean-control-centre.js",
  import.meta.url,
);
const source = readFileSync(path, "utf8")
  .replace(/^const \{ styles \} = await import.*;\n/, "")
  .replaceAll("import.meta.url", '"http://localhost/card.js"')
  .replace("import.meta.url", '"http://localhost/card.js"')
  .replace("import.meta.url", '"http://localhost/card.js"');
const scheduled = [];
const sandbox = {
  setTimeout: (fn, delay) => {
    scheduled.push({ fn, delay });
    return scheduled.length;
  },
  clearTimeout: (id) => {
    if (scheduled[id - 1]) scheduled[id - 1].cleared = true;
  },
  HTMLElement: class {},
  customElements: { get() {}, define() {} },
  window: {},
  Intl,
  URL,
  console,
  Date,
  styles: "",
};
vm.createContext(sandbox);
vm.runInContext(
  source +
    "\n globalThis.check={resolve,binaryLabel,missing,flagValue,numeric,cardOrder,bootTerm,OceanControlCentre};",
  sandbox,
);
const {
  resolve,
  binaryLabel,
  missing,
  flagValue,
  numeric,
  OceanControlCentre,
} = sandbox.check;
const row = (id, key, device = "a", platform = "ocean_pulse") => ({
  entity_id: id,
  unique_id: "VIN_" + key,
  device_id: device,
  platform,
});
test("exact device/domain/key, even when entity renamed", () => {
  const rows = [
    row("button.renamed", "doors_lock"),
    row("button.other", "doors_lock", "b"),
    row("button.bad", "extra_doors_lock"),
    row("button.external", "doors_lock", "a", "other"),
  ];
  assert.equal(resolve(rows, "a", "button", "doors_lock"), "button.renamed");
  assert.equal(resolve(rows, null, "button", "doors_lock"), null);
  assert.equal(resolve(rows, "a", "sensor", "doors_lock"), null);
});
test("ambiguous and disabled targets rejected", () => {
  const a = row("button.one", "doors_lock"),
    b = row("button.two", "doors_lock");
  assert.equal(resolve([a, b], "a", "button", "doors_lock"), null);
  assert.equal(
    resolve([{ ...a, disabled_by: "user" }], "a", "button", "doors_lock"),
    null,
  );
});
test("lock polarity and missing states", () => {
  assert.equal(binaryLabel("LOCK_STATUS", "on"), "Unlocked");
  assert.equal(binaryLabel("LOCK_STATUS", "off"), "Locked");
  assert.equal(missing({ state: "unavailable" }), true);
  assert.equal(missing({ state: "unknown" }), true);
});
test("demo and disabled controls cannot call services", async () => {
  let calls = 0;
  const card = {
    busy: false,
    cfg: { demo: true, remote_controls: true },
    render() {},
    _hass: {
      callService() {
        calls++;
      },
    },
  };
  await OceanControlCentre.prototype.command.call(
    card,
    "button",
    "doors_unlock",
    "Unlock",
    "press",
  );
  assert.equal(calls, 0);
  assert.match(card.notice, /simulated/);
  card.cfg = { demo: false, remote_controls: false };
  await OceanControlCentre.prototype.command.call(
    card,
    "button",
    "doors_unlock",
    "Unlock",
    "press",
  );
  assert.equal(calls, 0);
});

test("malformed binary and numeric telemetry stays unknown", () => {
  for (const state of ["unknown", "unavailable", "invalid", "", null]) {
    assert.equal(flagValue({ state }), null);
    assert.equal(binaryLabel("LOCK_STATUS", state), "—");
  }
  for (const state of [
    "unknown",
    "unavailable",
    "invalid",
    "",
    null,
    "Infinity",
  ])
    assert.equal(numeric({ state }), null);
  assert.equal(numeric({ state: "0" }), 0);
  assert.equal(flagValue({ state: "off" }), 0);
});
function commandCard() {
  return {
    busy: false,
    generation: 1,
    device: "a",
    cfg: { remote_controls: true },
    notice: "",
    render() {},
    id() {
      return "button.renamed";
    },
    requestCommandApproval: async (label) => sandbox.window.confirm(label),
    _hass: {
      states: { "button.renamed": { state: "unknown" } },
      callService: async () => {},
    },
  };
}
test("real controls require confirmation and use exact resolved target", async () => {
  const c = commandCard();
  let calls = 0,
    confirmations = 0;
  c._hass.callService = async (d, s, target) => {
    calls++;
    assert.equal(d, "lock");
    assert.equal(s, "unlock");
    assert.equal(target.entity_id, "button.renamed");
  };
  sandbox.window.confirm = () => {
    confirmations++;
    return false;
  };
  await OceanControlCentre.prototype.command.call(
    c,
    "button",
    "doors_unlock",
    "Unlock",
    "press",
  );
  assert.equal(calls, 0);
  sandbox.window.confirm = () => {
    confirmations++;
    return true;
  };
  await OceanControlCentre.prototype.command.call(
    c,
    "button",
    "doors_unlock",
    "Unlock",
    "press",
  );
  assert.equal(calls, 1);
  assert.equal(confirmations, 2);
  assert.match(c.notice, /Check vehicle telemetry/);
  c._hass.states["button.renamed"].state = "unavailable";
  await OceanControlCentre.prototype.command.call(
    c,
    "button",
    "doors_unlock",
    "Unlock",
    "press",
  );
  assert.equal(calls, 1);
});
test("in-flight controls prevent duplicate commands and report failure", async () => {
  const c = commandCard();
  let done,
    calls = 0;
  sandbox.window.confirm = () => true;
  c._hass.callService = () => {
    calls++;
    return new Promise((resolve) => {
      done = resolve;
    });
  };
  const pending = OceanControlCentre.prototype.command.call(
    c,
    "button",
    "doors_lock",
    "Lock",
    "press",
  );
  await OceanControlCentre.prototype.command.call(
    c,
    "button",
    "doors_lock",
    "Lock",
    "press",
  );
  assert.equal(calls, 1);
  done();
  await pending;
  assert.equal(c.busy, false);
  c._hass.callService = async () => {
    throw Error("synthetic failure");
  };
  await OceanControlCentre.prototype.command.call(
    c,
    "button",
    "doors_lock",
    "Lock",
    "press",
  );
  assert.match(c.notice, /Command failed/);
  assert.equal(c.busy, false);
});
test("location rejects unavailable trackers and invalid coordinates; no fabricated GPS timestamp", () => {
  for (const state of [
    null,
    { state: "unavailable", attributes: { latitude: 0, longitude: 0 } },
    { state: "home", attributes: { latitude: 91, longitude: 0 } },
    { state: "home", attributes: { latitude: null, longitude: 0 } },
  ]) {
    assert.equal(
      OceanControlCentre.prototype.location.call({
        cfg: {},
        state: () => state,
      }).valid,
      false,
    );
  }
  const l = OceanControlCentre.prototype.location.call({
    cfg: {},
    state: () => ({
      state: "not_home",
      last_updated: new Date().toISOString(),
      attributes: { latitude: 0, longitude: 0 },
    }),
  });
  assert.equal(l.valid, true);
  assert.equal(Number.isNaN(l.time), true);
});
test("history is throttled, uses only resolved sensors and ignores late responses after a vehicle switch", async () => {
  let calls = 0,
    finish;
  const c = {
    cfg: { show_history: true, history_hours: 24 },
    loaded: true,
    device: "a",
    historyToken: 0,
    historyStamp: 0,
    id: (d, k) => (k === "SOC" ? "sensor.renamed" : null),
    render() {},
    _hass: {
      callApi: async (method, path) => {
        calls++;
        assert.equal(method, "GET");
        assert.match(path, /filter_entity_id=sensor.renamed/);
        return [
          [
            {
              entity_id: "sensor.renamed",
              state: "72",
              last_changed: new Date().toISOString(),
            },
          ],
        ];
      },
    },
  };
  await OceanControlCentre.prototype.loadHistory.call(c);
  await OceanControlCentre.prototype.loadHistory.call(c);
  assert.equal(calls, 1);
  assert.equal(c.history["sensor.renamed"][0].state, "72");
  c._hass.callApi = () =>
    new Promise((resolve) => {
      finish = resolve;
    });
  const old = c.history;
  const pending = OceanControlCentre.prototype.loadHistory.call(c, true);
  c.historyToken++;
  finish([[{ entity_id: "sensor.old", state: "9" }]]);
  await pending;
  assert.equal(c.history, old);
});
test("history draws gaps for unavailable samples and safely handles no data", () => {
  const c = {
    cfg: { show_history: true },
    history: {
      "sensor.soc": [
        { state: "50", last_changed: "2026-01-01T00:00:00Z" },
        { state: "unavailable", last_changed: "2026-01-01T01:00:00Z" },
        { state: "60", last_changed: "2026-01-01T02:00:00Z" },
      ],
    },
    id: () => "sensor.soc",
    state: () => ({ state: "60", attributes: { unit_of_measurement: "%" } }),
  };
  const markup = OceanControlCentre.prototype.graph.call(c, "SOC", "Battery");
  assert.match(markup, /d="M52.00,48.00M300.00,40.40"/);
  c.history = {};
  assert.match(
    OceanControlCentre.prototype.graph.call(c, "SOC", "Battery"),
    /No recorded history/,
  );
});

test("quick controls use reported state to choose one action per function", () => {
  const c = {
    cfg: { demo: true, remote_controls: true },
    busy: false,
    state: (k) => ({
      state: {
        CLIMATE_ON: "on",
        LOCK_STATUS: "off",
        STEERING_WHEEL_HEAT: "on",
      }[k],
    }),
    value: (k) =>
      ({ SEAT_HEAT_DRIVER: "Off", SEAT_HEAT_PASSENGER: "High" })[k] || "—",
    controlAvailable: () => true,
  };
  const html = OceanControlCentre.prototype.quickControls.call(
    Object.assign(c, {
      climateDuration: OceanControlCentre.prototype.climateDuration,
    }),
  );
  assert.match(html, /data-key="cabin_climate_option:Off"/);
  assert.doesNotMatch(html, /data-key="cabin_climate_option:15 min"/);
  assert.match(html, /data-key="doors_unlock"/);
  assert.doesNotMatch(html, /data-key="doors_lock"/);
  assert.match(html, /data-seat-select="SEAT_HEAT_DRIVER"/);
  assert.match(html, /data-seat-select="SEAT_HEAT_PASSENGER"/);
  assert.match(html, /value="Low"/);
  assert.doesNotMatch(html, /data-key="seat_heat_option:/);
  assert.equal((html.match(/data-steer=/g) || []).length, 1);
  assert.match(html, /data-steer="off"/);
  assert.equal((html.match(/heat-wave is-lit/g) || []).length, 3);
  c.cfg.remote_controls = false;
  assert.equal(
    OceanControlCentre.prototype.quickControls.call(
      Object.assign(c, {
        climateDuration: OceanControlCentre.prototype.climateDuration,
      }),
    ),
    "",
  );
});
test("unknown quick-control state does not guess lock or climate status", () => {
  const c = {
    cfg: { demo: true, remote_controls: true },
    state: () => null,
    value: () => "—",
    controlAvailable: () => true,
  };
  const html = OceanControlCentre.prototype.quickControls.call(
    Object.assign(c, {
      climateDuration: OceanControlCentre.prototype.climateDuration,
    }),
  );
  assert.match(html, /data-key="doors_unlock"/);
  assert.match(html, /data-key="doors_lock"/);
  assert.match(html, /value="Off">Stop climate/);
  assert.match(html, /value="15 min"/);
  assert.match(html, /Unknown/);
  assert.doesNotMatch(html, /heat-wave is-lit/);
  c.lockPending = { expected: 1 };
  const pending = OceanControlCentre.prototype.quickControls.call(
    Object.assign(c, {
      climateDuration: OceanControlCentre.prototype.climateDuration,
    }),
  );
  assert.equal((pending.match(/data-control="locks"/g) || []).length, 1);
  assert.match(pending, /Unlocking…/);
});

test("boot action follows confirmed telemetry and demo activation toggles both ways", async () => {
  const c = {
    cfg: {
      demo: true,
      remote_controls: true,
      demo_states: { TRUNK_OPEN: ["off"] },
    },
    state: (k) => ({ state: c.cfg.demo_states[k]?.[0] || "off" }),
    value: () => "Off",
    controlAvailable: () => true,
    render() {},
  };
  assert.match(
    OceanControlCentre.prototype.quickControls.call(
      Object.assign(c, {
        climateDuration: OceanControlCentre.prototype.climateDuration,
      }),
    ),
    /data-label="Open boot"/,
  );
  await OceanControlCentre.prototype.command.call(
    c,
    "button",
    "trunk_activate",
    "Open boot",
    "press",
  );
  assert.equal(c.cfg.demo_states.TRUNK_OPEN[0], "on");
  assert.match(
    OceanControlCentre.prototype.quickControls.call(
      Object.assign(c, {
        climateDuration: OceanControlCentre.prototype.climateDuration,
      }),
    ),
    /data-label="Close boot"/,
  );
  await OceanControlCentre.prototype.command.call(
    c,
    "button",
    "trunk_activate",
    "Close boot",
    "press",
  );
  assert.equal(c.cfg.demo_states.TRUNK_OPEN[0], "off");
  c.state = () => null;
  assert.match(
    OceanControlCentre.prototype.quickControls.call(
      Object.assign(c, {
        climateDuration: OceanControlCentre.prototype.climateDuration,
      }),
    ),
    /data-label="Activate boot"/,
  );
});

test("visual security never treats missing telemetry as locked or closed", () => {
  const c = {
    cfg: { colour: "#a5adb6", steering: "rhd" },
    state: () => null,
    value: () => "—",
  };
  c.visualReadout = (...args) =>
    OceanControlCentre.prototype.visualReadout.call(c, ...args);
  c.car = () => OceanControlCentre.prototype.car.call(c);
  const html = OceanControlCentre.prototype.security.call(c);
  assert.doesNotMatch(html, /Locked|Closed|is-secure/);
  assert.equal((html.match(/<strong>Unknown<\/strong>/g) || []).length, 6);
  assert.equal((html.match(/data-symbol="unknown"/g) || []).length, 6);
});
test("visual climate has distinct HVAC symbols and preserves RHD cabin layout", () => {
  const c = Object.assign(Object.create(OceanControlCentre.prototype), {
    cfg: { steering: "rhd" },
    state: () => null,
    value: () => "—",
    id: () => null,
  });
  c.visualReadout = (...args) =>
    OceanControlCentre.prototype.visualReadout.call(c, ...args);
  const html = OceanControlCentre.prototype.climate.call(c);
  for (const icon of [
    "fan",
    "snowflake",
    "frontDefrost",
    "rearDefrost",
    "recirculation",
    "steering",
    "temperature",
  ])
    assert.match(html, new RegExp('data-symbol="' + icon + '"'));
  assert.ok(
    html.indexOf('data-seat="SEAT_HEAT_PASSENGER"') <
      html.indexOf('data-seat="SEAT_HEAT_DRIVER"'),
  );
  assert.doesNotMatch(html, /♨|◉|Heat waves show|visual-caption/);
});

test("card order preserves requested order and fills missing cards once", () => {
  assert.deepEqual(
    Array.from(
      sandbox.check.cardOrder(["location", "energy", "location", "bad"]),
    ),
    ["location", "energy", "security", "climate", "journeys", "diagnostics"],
  );
  assert.deepEqual(Array.from(sandbox.check.cardOrder(null)), [
    "energy",
    "security",
    "climate",
    "location",
    "journeys",
    "diagnostics",
  ]);
});
test("summary icons preserve unknown state and charging navigates to energy", () => {
  const html = OceanControlCentre.prototype.summaryStatuses.call({
    state: () => null,
    value: () => "—",
  });
  assert.equal((html.match(/data-symbol="unknown"/g) || []).length, 5);
  assert.doesNotMatch(html, /is-secure|is-active|is-alert/);
  assert.match(html, /data-nav="energy" data-control="nav-charging"/);
});
test("live ordering skips hidden Location and rejects boundary moves", () => {
  const c = {
    cfg: { show_location: false },
    render() {
      this.rendered = true;
    },
    shadowRoot: {
      getElementById() {
        return null;
      },
    },
  };
  c.visibleCardOrder = () =>
    OceanControlCentre.prototype.visibleCardOrder.call(c);
  OceanControlCentre.prototype.moveCard.call(c, "energy", -1);
  assert.equal(c.localCardOrder, undefined);
  OceanControlCentre.prototype.moveCard.call(c, "security", -1);
  assert.deepEqual(Array.from(c.visibleCardOrder()), [
    "security",
    "energy",
    "climate",
    "journeys",
    "diagnostics",
  ]);
  assert.equal(c.rendered, true);
});

test("lock feedback starts before service response and waits for new target telemetry", async () => {
  const c = commandCard();
  let raw = "off",
    stamp = "old",
    done;
  const flashes = [];
  c.state = () => ({ state: raw, last_updated: stamp });
  c.twin = { flashLocks: (n) => flashes.push(n) };
  for (const method of [
    "clearLockRequest",
    "beginLockRequest",
    "syncLockRequest",
  ])
    c[method] = (...args) =>
      OceanControlCentre.prototype[method].call(c, ...args);
  c.render = () => c.syncLockRequest();
  sandbox.window.confirm = () => true;
  let submitted;
  const started = new Promise((resolve) => (submitted = resolve));
  c._hass.callService = () => {
    submitted();
    assert.deepEqual(flashes, [2]);
    assert.equal(c.lockPending.expected, 1);
    return new Promise((resolve) => (done = resolve));
  };
  const request = OceanControlCentre.prototype.command.call(
    c,
    "button",
    "doors_unlock",
    "Unlock",
    "press",
  );
  await started;
  assert.equal(c.lockPending.expected, 1);
  done();
  await request;
  assert.equal(
    c.lockPending.expected,
    1,
    "Submission is not state confirmation",
  );
  stamp = "fresh-but-still-locked";
  c.syncLockRequest();
  assert.ok(c.lockPending);
  raw = "on";
  stamp = "confirmed";
  c.syncLockRequest();
  assert.equal(c.lockPending, null);
  c.beginLockRequest("doors_lock");
  assert.deepEqual(flashes, [2, 1]);
  const timer = scheduled.at(-1);
  assert.equal(timer.delay, 150000);
  timer.fn();
  assert.equal(c.lockPending, null);
  assert.match(c.notice, /150 seconds/);
  assert.equal(raw, "on", "Timeout does not invent a locked state");
});
test("failed and cancelled lock requests do not leave pending indicators", async () => {
  const c = commandCard();
  c.state = () => ({ state: "off", last_updated: "old" });
  const flashes = [];
  c.twin = { flashLocks: (n) => flashes.push(n) };
  for (const method of [
    "clearLockRequest",
    "beginLockRequest",
    "syncLockRequest",
  ])
    c[method] = (...args) =>
      OceanControlCentre.prototype[method].call(c, ...args);
  sandbox.window.confirm = () => false;
  await OceanControlCentre.prototype.command.call(
    c,
    "button",
    "doors_unlock",
    "Unlock",
    "press",
  );
  assert.equal(flashes.length, 0);
  sandbox.window.confirm = () => true;
  c._hass.callService = async () => {
    throw Error("test");
  };
  await OceanControlCentre.prototype.command.call(
    c,
    "button",
    "doors_unlock",
    "Unlock",
    "press",
  );
  assert.deepEqual(flashes, [2]);
  assert.equal(c.lockPending, null);
  assert.match(c.notice, /Command failed/);
});

test("boot requests wait for fresh target state, time out and handle unknown starts", () => {
  let raw = "off",
    stamp = "old";
  const c = {
    cfg: {},
    state: () => ({ state: raw, last_updated: stamp }),
    render() {},
  };
  for (const method of [
    "clearBootRequest",
    "beginBootRequest",
    "syncBootRequest",
  ])
    c[method] = (...args) =>
      OceanControlCentre.prototype[method].call(c, ...args);
  c.beginBootRequest("trunk_activate");
  assert.equal(c.bootPending.expected, 1);
  stamp = "fresh-but-closed";
  c.syncBootRequest();
  assert.ok(c.bootPending);
  raw = "on";
  stamp = "opened";
  c.syncBootRequest();
  assert.equal(c.bootPending, null);
  c.beginBootRequest("trunk_activate");
  assert.equal(c.bootPending.expected, 0);
  const timer = scheduled.at(-1);
  assert.equal(timer.delay, 150000);
  timer.fn();
  assert.equal(c.bootPending, null);
  assert.match(c.notice, /150 seconds/);
  assert.equal(raw, "on");
  raw = "unknown";
  stamp = "unknown";
  c.beginBootRequest("trunk_activate");
  assert.equal(c.bootPending.expected, null);
  c.syncBootRequest();
  assert.ok(c.bootPending);
  raw = "off";
  stamp = "known";
  c.syncBootRequest();
  assert.equal(c.bootPending, null);
});
test("boot terminology follows the configured English variant", () => {
  assert.equal(sandbox.check.bootTerm("en-US"), "Trunk");
  assert.equal(sandbox.check.bootTerm("en"), "Trunk");
  assert.equal(sandbox.check.bootTerm("en-GB"), "Boot");
  assert.equal(sandbox.check.bootTerm("en-AU"), "Boot");
});

test("presence summary uses tracker home/away/unknown state and navigates to Location", () => {
  for (const [state, label] of [
    ["home", "Home"],
    ["not_home", "Away"],
    ["Work", "Away"],
    ["unknown", "Unknown"],
    ["unavailable", "Unknown"],
  ]) {
    const c = {
      state: (key) => (key === "device_location" ? { state } : null),
      value: () => "—",
    };
    const html = OceanControlCentre.prototype.summaryStatuses.call(c);
    assert.match(
      html,
      new RegExp(
        'data-nav="location" data-control="nav-location"[^>]*aria-label="View vehicle location"[^>]*title="' +
          label +
          '"',
      ),
    );
  }
});

test("climate summary shows reported On/Off and links to Climate", () => {
  for (const [state, label] of [
    ["on", "On"],
    ["off", "Off"],
    ["unavailable", "Unknown"],
  ]) {
    const c = {
      state: (key) => (key === "CLIMATE_ON" ? { state } : null),
      value: () => "—",
    };
    const html = OceanControlCentre.prototype.summaryStatuses.call(c);
    assert.match(
      html,
      new RegExp(
        'data-nav="climate" data-control="nav-climate"[^>]*title="Climate ' +
          label +
          '"',
      ),
    );
  }
});

test("pending approval blocks duplicate commands and stale approval cannot target another vehicle", async () => {
  const c = commandCard();
  let approve;
  let calls = 0;
  c.requestCommandApproval = () =>
    new Promise((resolve) => (approve = resolve));
  c._hass.callService = async () => {
    calls++;
  };
  const pending = OceanControlCentre.prototype.command.call(
    c,
    "button",
    "doors_unlock",
    "Unlock",
    "press",
  );
  await OceanControlCentre.prototype.command.call(
    c,
    "button",
    "doors_unlock",
    "Unlock",
    "press",
  );
  assert.equal(calls, 0);
  c.device = "another-vehicle";
  approve(true);
  await pending;
  assert.equal(calls, 0);
  assert.equal(c.approvalPending, false);
});

test("climate duration is scoped, remembered and validated against offered options", () => {
  const stored = new Map();
  sandbox.localStorage = {
    getItem: (key) => stored.get(key) ?? null,
    setItem: (key, value) => stored.set(key, value),
  };
  const c = Object.assign(Object.create(OceanControlCentre.prototype), {
    cfg: { name: "Ocean" },
    device: "a",
  });
  const options = ["5 min", "15 min", "30 min"];
  assert.equal(c.climateDuration(options), "15 min");
  c.rememberClimateDuration("30 min");
  const rebuilt = Object.assign(Object.create(OceanControlCentre.prototype), {
    cfg: c.cfg,
    device: "a",
  });
  assert.equal(rebuilt.climateDuration(options), "30 min");
  rebuilt.device = "b";
  assert.equal(rebuilt.climateDuration(options), "15 min");
  assert.equal(c.climateDuration(["5 min"]), "5 min");
  delete sandbox.localStorage;
});

test("all four seats select exact supported levels without commands in demo", async () => {
  for (const side of ["driver", "passenger", "rear_left", "rear_right"]) {
    const c = {
      cfg: { demo: true, remote_controls: true },
      render() {},
      generation: 0,
    };
    await OceanControlCentre.prototype.command.call(
      c,
      "button",
      "seat_heat_option:seat_heat_" + side + ":High",
      "Heat",
      "press",
    );
    assert.equal(
      c.cfg.demo_states["SEAT_HEAT_" + side.toUpperCase()][0],
      "High",
    );
  }
});

test("seat select services resolve the chosen vehicle and reject stale options", async () => {
  let sent = [];
  const c = commandCard();
  c.id = (domain, key) =>
    domain === "select" && key === "seat_heat_rear_left"
      ? "select.renamed_rear_a"
      : null;
  c._hass.states = {
    "select.renamed_rear_a": {
      state: "Low",
      attributes: { options: ["Off", "Low", "Medium", "High"] },
    },
  };
  c.requestCommandApproval = async () => true;
  c._hass.callService = async (...args) => sent.push(args);
  await OceanControlCentre.prototype.command.call(
    c,
    "button",
    "seat_heat_option:seat_heat_rear_left:High",
    "Rear left: High",
    "press",
  );
  assert.equal(
    JSON.stringify(sent),
    JSON.stringify([
      [
        "select",
        "select_option",
        { option: "High", entity_id: "select.renamed_rear_a" },
      ],
    ]),
  );
  c.requestCommandApproval = async () => {
    c._hass.states["select.renamed_rear_a"].attributes.options = ["Off"];
    return true;
  };
  await OceanControlCentre.prototype.command.call(
    c,
    "button",
    "seat_heat_option:seat_heat_rear_left:High",
    "Rear left: High",
    "press",
  );
  assert.equal(sent.length, 1);
});

test("comfort commands wait for actual feedback, reject optimistic updates and clear independently", () => {
  const values = {
    SEAT_HEAT_DRIVER: { state: "Off", last_updated: "before", attributes: {} },
    STEERING_WHEEL_HEAT: {
      state: "off",
      last_updated: "before",
      attributes: {},
    },
  };
  const c = Object.assign(Object.create(OceanControlCentre.prototype), {
    state: (key) => values[key],
    render() {},
  });
  c.beginComfortRequest("seat_heat_option:seat_heat_driver:High", "press");
  c.beginComfortRequest("steering_wheel_heat", "turn_on");
  values.SEAT_HEAT_DRIVER = {
    state: "High",
    last_updated: "optimistic",
    attributes: { command_pending: true },
  };
  c.syncComfortRequests();
  assert.equal(c.comfortPending.size, 2);
  values.SEAT_HEAT_DRIVER = {
    state: "High",
    last_updated: "confirmed",
    attributes: { command_pending: false },
  };
  c.syncComfortRequests();
  assert.equal(c.comfortPending.has("SEAT_HEAT_DRIVER"), false);
  assert.equal(c.comfortPending.has("STEERING_WHEEL_HEAT"), true);
  c.clearComfortRequests();
  assert.equal(c.comfortPending.size, 0);
});

test("comfort feedback needs fresh telemetry and handles timeout and submission failure", async () => {
  const c = Object.assign(Object.create(OceanControlCentre.prototype), {
    cfg: { remote_controls: true },
    generation: 1,
    device: "a",
    render() {},
    state: () => ({ state: "on", last_updated: "baseline", attributes: {} }),
    id: () => "select.climate",
    requestCommandApproval: async () => true,
    _hass: {
      states: {
        "select.climate": {
          state: "Off",
          attributes: { options: ["Off", "15 min"] },
        },
      },
      callService: async () => {
        throw Error("synthetic");
      },
    },
  });
  c.beginComfortRequest("cabin_climate_option:15 min", "press");
  c.syncComfortRequests();
  assert.equal(c.comfortPending.size, 1);
  const timer = scheduled.at(-1);
  assert.equal(timer.delay, 150000);
  timer.fn();
  assert.equal(c.comfortPending.size, 0);
  assert.match(c.notice, /150 seconds/);
  await c.command(
    "button",
    "cabin_climate_option:15 min",
    "Start climate",
    "press",
  );
  assert.equal(c.comfortPending.size, 0);
  assert.match(c.notice, /Command failed/);
});

test("seat and wheel readings use reported metadata instead of optimistic entity state", () => {
  const c = Object.assign(Object.create(OceanControlCentre.prototype), {
    cfg: { demo: false },
    id: () => "select.seat",
    _hass: {
      states: {
        "select.seat": {
          state: "High",
          attributes: { reported_state: "Off", command_pending: true },
        },
      },
    },
  });
  assert.equal(c.state("SEAT_HEAT_DRIVER").state, "Off");
});

test("a pending comfort command blocks repeats while another control can be submitted", async () => {
  const c = Object.assign(Object.create(OceanControlCentre.prototype), {
    cfg: { remote_controls: true },
    device: "a",
    generation: 1,
    render() {},
    state: (key) => ({
      state: key === "STEERING_WHEEL_HEAT" ? "off" : "Off",
      last_updated: "before",
      attributes: {},
    }),
    id: (domain, key) => domain + "." + key,
    requestCommandApproval: async () => true,
    _hass: {
      states: {
        "select.seat_heat_driver": {
          state: "Off",
          attributes: { options: ["Off", "High"] },
        },
        "switch.steering_wheel_heat": { state: "off" },
      },
    },
  });
  let calls = 0;
  c._hass.callService = async () => calls++;
  await c.command(
    "button",
    "seat_heat_option:seat_heat_driver:High",
    "Seat",
    "press",
  );
  await c.command(
    "button",
    "seat_heat_option:seat_heat_driver:High",
    "Seat",
    "press",
  );
  assert.equal(calls, 1);
  await c.command("switch", "steering_wheel_heat", "Wheel", "turn_on");
  assert.equal(calls, 2);
  assert.equal(c.comfortPending.size, 2);
  c.clearComfortRequests();
});

function hvacCard() {
  const c = Object.assign(Object.create(OceanControlCentre.prototype), {
    cfg: { remote_controls: true },
    device: "a",
    generation: 1,
    busy: false,
    render() {},
    requestCommandApproval: async () => true,
    rows: [
      row("switch.ac_renamed", "ac"),
      row("number.temp_renamed", "driver_temp_setpoint"),
      row("select.fan_renamed", "climate_fan_speed"),
    ],
    _hass: {
      config: { unit_system: { length: "mi" } },
      locale: { language: "en-GB" },
      states: {
        "switch.ac_renamed": {
          entity_id: "switch.ac_renamed",
          state: "off",
          last_updated: "before",
          attributes: { reported_state: "off", command_pending: false },
        },
        "number.temp_renamed": {
          entity_id: "number.temp_renamed",
          state: "69.8",
          last_updated: "before",
          attributes: {
            min: 64.4,
            max: 89.6,
            step: 0.9,
            unit_of_measurement: "°F",
            reported_state: 21,
            command_pending: false,
          },
        },
        "select.fan_renamed": {
          entity_id: "select.fan_renamed",
          state: "3",
          last_updated: "before",
          attributes: {
            options: ["Off", "1", "2", "3", "4", "5", "6", "7"],
            reported_state: "3",
            command_pending: false,
          },
        },
      },
      callService: async () => {},
    },
  });
  return c;
}
test("journeys convert mixed entity units once using HA distance settings and number locale", () => {
  const c = hvacCard();
  const readings = {
    MILEAGE: ["10", "mi"],
    current_trip: ["16.09344", "km"],
    previous_trip_distance: ["10", "mi"],
    previous_trip_avg_speed: ["16.09344", "km/h"],
    previous_trip_max_speed: ["10", "mph"],
    previous_trip_efficiency: ["6.437376", "km/kWh"],
    previous_trip_energy: ["10", "kWh"],
  };
  c.state = (key) => ({
    state: readings[key][0],
    attributes: { unit_of_measurement: readings[key][1], last_known: true },
  });
  for (const key of ["MILEAGE", "current_trip", "previous_trip_distance"])
    assert.equal(c.value(key), "10 mi");
  for (const key of ["previous_trip_avg_speed", "previous_trip_max_speed"])
    assert.equal(c.value(key), "10 mph");
  assert.equal(c.value("previous_trip_efficiency"), "4 mi/kWh");
  assert.equal(c.value("previous_trip_energy"), "10 kWh");
  c._hass.config.unit_system.length = "km";
  c._hass.locale.language = "de-DE";
  assert.equal(c.value("previous_trip_distance"), "16,1 km");
  assert.equal(c.value("previous_trip_max_speed"), "16,1 km/h");
  assert.equal(c.value("previous_trip_efficiency"), "6,44 km/kWh");
  c.state = () => ({
    state: "unavailable",
    attributes: { unit_of_measurement: "km" },
  });
  assert.equal(c.value("current_trip"), "—");
  c.state = () => ({
    state: "7",
    attributes: { unit_of_measurement: "unsupported" },
  });
  assert.equal(c.value("current_trip"), "7 unsupported");
});
test("HVAC services use exact entities and retain pending state through optimistic updates", async () => {
  const c = hvacCard(),
    calls = [];
  c._hass.callService = async (...args) => calls.push(args);
  await c.command("switch", "ac", "Turn on A/C", "turn_on");
  await c.command("select", "climate_fan_speed", "Set fan", "select_option", {
    option: "5",
  });
  await c.command(
    "number",
    "driver_temp_setpoint",
    "Set temperature",
    "set_value",
    { value: 70.7 },
  );
  assert.equal(
    JSON.stringify(calls),
    JSON.stringify([
      ["switch", "turn_on", { entity_id: "switch.ac_renamed" }],
      [
        "select",
        "select_option",
        { option: "5", entity_id: "select.fan_renamed" },
      ],
      [
        "number",
        "set_value",
        { value: 70.7, entity_id: "number.temp_renamed" },
      ],
    ]),
  );
  assert.equal(c.comfortPending.size, 3);
  const temp = c._hass.states["number.temp_renamed"];
  temp.state = "70.7";
  temp.last_updated = "optimistic";
  temp.attributes.command_pending = true;
  c.syncComfortRequests();
  assert.equal(c.comfortPending.size, 3);
  assert.equal(c.value("DRIVER_TEMP"), "69.8 °F");
  temp.attributes.reported_state = 21.5;
  temp.attributes.command_pending = false;
  temp.last_updated = "confirmed";
  c.syncComfortRequests();
  assert.equal(c.comfortPending.has("DRIVER_TEMP"), false);
  assert.equal(c.comfortPending.has("AC_STATE"), true);
  assert.equal(c.value("DRIVER_TEMP"), "70.7 °F");
  c._hass.states["switch.ac_renamed"].state = "unavailable";
  assert.equal(c.value("AC_STATE"), "—");
});
test("HVAC validates current bounds, step, options, cancellation and changed limits before sending", async () => {
  const c = hvacCard();
  let calls = 0;
  c._hass.callService = async () => calls++;
  for (const value of [NaN, Infinity, 100, 60, 70.8, "70.7"])
    await c.command(
      "number",
      "driver_temp_setpoint",
      "Set temperature",
      "set_value",
      { value },
    );
  await c.command("select", "climate_fan_speed", "Set fan", "select_option", {
    option: "8",
  });
  assert.equal(calls, 0);
  c.requestCommandApproval = async () => false;
  await c.command(
    "number",
    "driver_temp_setpoint",
    "Set temperature",
    "set_value",
    { value: 70.7 },
  );
  assert.equal(calls, 0);
  c.requestCommandApproval = async () => {
    c._hass.states["number.temp_renamed"].attributes.max = 69.8;
    return true;
  };
  await c.command(
    "number",
    "driver_temp_setpoint",
    "Set temperature",
    "set_value",
    { value: 70.7 },
  );
  assert.equal(calls, 0);
  c.requestCommandApproval = async () => {
    c._hass.states["select.fan_renamed"].attributes.options = ["Off"];
    return true;
  };
  await c.command("select", "climate_fan_speed", "Set fan", "select_option", {
    option: "5",
  });
  assert.equal(calls, 0);
});
test("HVAC failed commands clear feedback; demo simulates without services and old versions keep readouts", async () => {
  const c = hvacCard();
  c._hass.callService = async () => {
    throw Error("synthetic");
  };
  await c.command("switch", "ac", "Turn on A/C", "turn_on");
  assert.equal(c.comfortPending.size, 0);
  assert.match(c.notice, /failed/);
  c.cfg.demo = true;
  c.cfg.demo_command_delay = 0;
  await c.command("switch", "ac", "Turn on A/C", "turn_on");
  assert.equal(c.value("AC_STATE"), "On");
  await c.command("select", "climate_fan_speed", "Set fan", "select_option", {
    option: "7",
  });
  assert.equal(c.value("FAN_SPEED"), "7");
  await c.command(
    "number",
    "driver_temp_setpoint",
    "Set temperature",
    "set_value",
    { value: 22.5 },
  );
  assert.equal(c.value("DRIVER_TEMP"), "22.5 °C");
  c.cfg = { demo: false, remote_controls: true };
  c.rows = [row("sensor.old_ac", "AC_STATE")];
  c._hass.states = {
    "sensor.old_ac": {
      entity_id: "sensor.old_ac",
      state: "on",
      attributes: {},
    },
  };
  assert.equal(c.value("AC_STATE"), "On");
  assert.doesNotMatch(
    c.hvacReadout("AC_STATE", "A/C", "snowflake"),
    /data-hvac-toggle/,
  );
});

test("older climate sensors keep their readouts without invented controls", () => {
  const c = hvacCard();
  c.rows = [row("sensor.legacy_recirc", "RECIRCULATION")];
  c._hass.states = {
    "sensor.legacy_recirc": {
      entity_id: "sensor.legacy_recirc",
      state: "inner",
      attributes: {},
    },
  };
  assert.equal(c.value("RECIRCULATION"), "On");
  c._hass.states["sensor.legacy_recirc"].state = "Auto";
  assert.equal(c.value("RECIRCULATION"), "Auto");
  assert.doesNotMatch(
    c.hvacReadout("RECIRCULATION", "Recirculation", "recirculation"),
    /data-hvac-toggle/,
  );
});

test("temperature draft clears on matching reported value and passenger layout stays read-only without an entity", () => {
  const c = hvacCard();
  c.temperatureDrafts = { driver: 69.80000000001 };
  assert.equal(c.temperatureChanges().length, 0);
  assert.equal(c.temperatureDrafts.driver, undefined);
  c.temperatureDrafts.driver = 70.7;
  assert.match(c.temperatureApplyControl(), /Set 70.7/);
  c._hass.states["number.temp_renamed"].attributes.reported_state = 21.5;
  assert.equal(c.temperatureChanges().length, 0);
  assert.doesNotMatch(c.temperatureApplyControl(), /data-temperature-apply/);
  const passenger = c.temperatureControl("passenger");
  assert.match(passenger, /Increase passenger temperature[^>]*disabled/);
  assert.match(passenger, /Decrease passenger temperature[^>]*disabled/);
});

test("shared Set submits only writable changed zones and preserves edits if approval is cancelled", async () => {
  const c = hvacCard(),
    calls = [];
  c.rows.push(row("number.passenger_temp", "passenger_temp_setpoint"));
  c._hass.states["number.passenger_temp"] = {
    entity_id: "number.passenger_temp",
    state: "20",
    last_updated: "before",
    attributes: {
      min: 18,
      max: 32,
      step: 0.5,
      unit_of_measurement: "°C",
      reported_state: 20,
      command_pending: false,
    },
  };
  c.temperatureDrafts = { driver: 70.7, passenger: 20.5 };
  c._hass.callService = async (...args) => calls.push(args);
  c.requestCommandApproval = async () => false;
  await c.applyTemperatureChanges();
  assert.equal(calls.length, 0);
  assert.equal(c.temperatureDrafts.driver, 70.7);
  assert.equal(c.temperatureDrafts.passenger, 20.5);
  c.requestCommandApproval = async () => true;
  await c.applyTemperatureChanges();
  assert.equal(
    JSON.stringify(calls),
    JSON.stringify([
      [
        "number",
        "set_value",
        { value: 70.7, entity_id: "number.temp_renamed" },
      ],
      [
        "number",
        "set_value",
        { value: 20.5, entity_id: "number.passenger_temp" },
      ],
    ]),
  );
  assert.equal(c.temperatureChanges().length, 0);
  assert.equal(c.comfortPending.has("DRIVER_TEMP"), true);
  assert.equal(c.comfortPending.has("PASS_TEMP"), true);
});

test("UK road units use miles alongside metric climate, with explicit distance overrides", () => {
  const c = hvacCard();
  c._hass.config = {country: "GB", unit_system: {length: "km", temperature: "°C"}};
  c.state = (key) => ({state: key === "CABIN_TEMP" ? "20" : "16.09344", attributes: {unit_of_measurement: key === "CABIN_TEMP" ? "°C" : key.includes("speed") ? "km/h" : key.includes("efficiency") ? "km/kWh" : "km"}});
  for (const key of ["RANGE", "MILEAGE", "current_trip", "previous_trip_distance"]) assert.equal(c.value(key), "10 mi");
  assert.equal(c.value("previous_trip_avg_speed"), "10 mph");
  assert.equal(c.value("previous_trip_efficiency"), "10 mi/kWh");
  assert.equal(c.value("CABIN_TEMP"), "20 °C");
  c.cfg.distance_unit = "km";
  assert.equal(c.value("current_trip"), "16.1 km");
  c.cfg.distance_unit = "auto";
  c._hass.config.country = "DE";
  assert.equal(c.value("current_trip"), "16.1 km");
  c.cfg.distance_unit = "mi";
  assert.equal(c.value("current_trip"), "10 mi");
  c.cfg.distance_unit = "auto";
  c._hass.config.country = "US";
  c._hass.config.unit_system.length = "mi";
  assert.equal(c.value("current_trip"), "10 mi");
  c._hass.config.country = null;
  c._hass.config.unit_system.length = "km";
  c._hass.locale.language = "en-GB";
  assert.equal(c.value("current_trip"), "16.1 km", "Language alone must not change road units");
});
