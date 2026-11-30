import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
const path = new URL(
  "../custom_components/ocean_pulse/frontend/ocean-control-centre.js",
  import.meta.url,
);
const source = readFileSync(path, "utf8")
  .replace(/^import .*;\n/, "")
  .replaceAll("import.meta.url", '"http://localhost/card.js"')
  .replace("import.meta.url", '"http://localhost/card.js"')
  .replace("import.meta.url", '"http://localhost/card.js"');
const sandbox = {
  HTMLElement: class {},
  customElements: { get() {}, define() {} },
  window: {},
  Intl,
  console,
  Date,
  styles: "",
};
vm.createContext(sandbox);
vm.runInContext(
  source +
    "\n globalThis.check={resolve,binaryLabel,missing,flagValue,numeric,OceanControlCentre};",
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
    assert.equal(d, "button");
    assert.equal(s, "press");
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
  assert.match(markup, /d="M0.00,48.00M300.00,40.40"/);
  c.history = {};
  assert.match(
    OceanControlCentre.prototype.graph.call(c, "SOC", "Battery"),
    /No recorded history/,
  );
});
