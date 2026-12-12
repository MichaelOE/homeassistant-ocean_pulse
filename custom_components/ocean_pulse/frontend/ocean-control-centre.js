const { styles } = await import(new URL("./ocean-styles.js" + new URL(import.meta.url).search, import.meta.url));
/* Ocean Control Centre — locally bundled Lovelace card. */
const modelRevision = "3.1.0";
const sections = {
  Energy: [
    ["SOC", "Battery"],
    ["RANGE", "Range"],
    ["SOH", "Battery health"],
    ["HV_CAP", "Battery energy"],
    ["CHARGING", "Charging"],
    ["INSTANT_POWER_KW_CHARGE", "Charge power"],
    ["INSTANT_POWER_KW_DISCHARGE", "Discharge power"],
    ["AC_CHARGE_LAMP", "AC status"],
    ["DC_CHARGE_LAMP", "DC status"],
    ["AC_CHARGE_LAMP_COLOR", "AC lamp colour"],
    ["DC_CHARGE_LAMP_COLOR", "DC lamp colour"],
    ["INSTANT_POWER_KW", "Battery power"],
  ],
  Security: [
    ["DOOR_FL_OPEN", "Front left"],
    ["DOOR_FR_OPEN", "Front right"],
    ["DOOR_RL_OPEN", "Rear left"],
    ["DOOR_RR_OPEN", "Rear right"],
    ["TRUNK_OPEN", "Boot"],
    ["LOCK_STATUS", "Locks"],
  ],
  Climate: [
    ["CABIN_TEMP", "Cabin"],
    ["OUTDOOR_TEMP", "Outside"],
    ["DRIVER_TEMP", "Driver setpoint"],
    ["PASS_TEMP", "Passenger setpoint"],
    ["CLIMATE_ON", "Climate"],
    ["CLIMATE_STATE", "Climate state"],
    ["AMBIENT_TEMP", "Ambient"],
    ["AC_STATE", "A/C"],
    ["AC_AUTO", "Automatic A/C"],
    ["FAN_SPEED", "Fan"],
    ["RECIRCULATION", "Recirculation"],
    ["FRONT_DEFROST", "Front defrost"],
    ["REAR_DEFROST", "Rear defrost"],
    ["SEAT_HEAT_DRIVER", "Driver seat"],
    ["SEAT_HEAT_PASSENGER", "Passenger seat"],
    ["SEAT_HEAT_REAR_LEFT", "Rear left seat"],
    ["SEAT_HEAT_REAR_RIGHT", "Rear right seat"],
    ["STEERING_WHEEL_HEAT", "Steering heat"],
  ],
  Journeys: [
    ["MILEAGE", "Odometer"],
    ["current_trip", "Current trip"],
    ["previous_trip_distance", "Previous trip"],
    ["previous_trip_energy", "Energy"],
    ["previous_trip_regen", "Regeneration"],
    ["previous_trip_efficiency", "Efficiency"],
    ["previous_trip_avg_speed", "Average speed"],
    ["previous_trip_max_speed", "Maximum speed"],
    ["previous_trip_driving_time", "Driving time"],
    ["previous_trip_parked_time", "Parked time"],
    ["previous_trip_start", "Trip start"],
  ],
  Diagnostics: [
    ["BATTERY_12V", "12V battery"],
    ["NETWORK_STATE", "Network"],
    ["CAR_ASLEEP", "Sleep state"],
    ["POWER_MODE", "Power mode"],
    ["SCU_CONNECTED", "SCU connection"],
    ["SYNC_ON", "Sync"],
    ["installed_version", "Firmware"],
    ["installed_build", "Build"],
    ["last_update", "Last update"],
    ["LAST_PARKED_POLL_AT", "Last parked poll"],
    ["PARKED_POLL_INTERVAL_S", "Poll interval"],
    ["device_name", "Device name"],
  ],
};
const demo = {
  SOC: ["72", "%"],
  RANGE: ["198", "mi"],
  SOH: ["98", "%"],
  CABIN_TEMP: ["20", "°C"],
  OUTDOOR_TEMP: ["12", "°C"],
  LOCK_STATUS: ["off"],
  DOOR_FL_OPEN: ["off"],
  DOOR_FR_OPEN: ["off"],
  DOOR_RL_OPEN: ["off"],
  DOOR_RR_OPEN: ["off"],
  TRUNK_OPEN: ["off"],
  CHARGING: ["ac_charging"],
  BATTERY_12V: ["13.1", "V"],
  CAR_ASLEEP: ["asleep"],
  SEAT_HEAT_DRIVER: ["Off"],
  SEAT_HEAT_PASSENGER: ["Low"],
  SCU_CONNECTED: ["on"],
  HV_CAP: ["76.3", "kWh"],
  INSTANT_POWER_KW_CHARGE: ["7.2", "kW"],
  INSTANT_POWER_KW_DISCHARGE: ["0", "kW"],
  INSTANT_POWER_KW: ["-7.2", "kW"],
  DRIVER_TEMP: ["21", "°C"],
  PASS_TEMP: ["20", "°C"],
  CLIMATE_ON: ["on"],
  CLIMATE_STATE: ["Active"],
  FAN_SPEED: ["3"],
  RECIRCULATION: ["inner"],
  AC_STATE: ["On"],
  AC_AUTO: ["on"],
  FRONT_DEFROST: ["off"],
  REAR_DEFROST: ["off"],
  SEAT_HEAT_REAR_LEFT: ["Off"],
  SEAT_HEAT_REAR_RIGHT: ["Medium"],
  STEERING_WHEEL_HEAT: ["on"],
  MILEAGE: ["12480", "mi"],
  current_trip: ["18.4", "mi"],
  previous_trip_distance: ["32.6", "mi"],
  previous_trip_energy: ["10.2", "kWh"],
  previous_trip_regen: ["1.4", "kWh"],
  previous_trip_efficiency: ["3.2", "mi/kWh"],
  previous_trip_avg_speed: ["31", "mph"],
  previous_trip_max_speed: ["62", "mph"],
  previous_trip_driving_time: ["63", "min"],
  previous_trip_parked_time: ["22", "min"],
  previous_trip_start: ["Today, 08:30"],
  device_location: ["home"],
  NETWORK_STATE: ["Connected"],
  POWER_MODE: ["Parked"],
  SYNC_ON: ["on"],
  installed_version: ["2.5"],
  installed_build: ["Demo build"],
  last_update: ["Synthetic live preview"],
  LAST_PARKED_POLL_AT: ["Demo"],
  PARKED_POLL_INTERVAL_S: ["120", "s"],
  AC_CHARGE_LAMP: ["charging"],
  DC_CHARGE_LAMP: ["off"],
  AC_CHARGE_LAMP_COLOR: ["Green"],
  DC_CHARGE_LAMP_COLOR: ["Off"],
};
const esc = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const missing = (s) =>
  !s ||
  s.state == null ||
  ["", "unknown", "unavailable", "Unknown"].includes(s.state);
const flagValue = (s) =>
  missing(s) || !["on", "off"].includes(s.state)
    ? null
    : Number(s.state === "on");
const numeric = (s) =>
  missing(s) ||
  String(s.state).trim() === "" ||
  !Number.isFinite(Number(s.state))
    ? null
    : Number(s.state);
// Convert from the entity's displayed unit, never from an assumed native unit.
const journeyReading = (key, state, hass, cfg = {}) => {
  const distance = new Set([
    "RANGE",
    "MILEAGE",
    "current_trip",
    "previous_trip_distance",
  ]);
  const speed = new Set(["previous_trip_avg_speed", "previous_trip_max_speed"]);
  const efficiency = key === "previous_trip_efficiency";
  const length = ["mi", "km"].includes(cfg.distance_unit)
    ? cfg.distance_unit
    : String(hass?.config?.country || "").toUpperCase() === "GB"
      ? "mi"
      : hass?.config?.unit_system?.length;
  if (
    missing(state) ||
    !["mi", "km"].includes(length) ||
    !(distance.has(key) || speed.has(key) || efficiency)
  )
    return state;
  const unit = state.attributes?.unit_of_measurement;
  const factors = distance.has(key)
    ? { km: 1, mi: 1.609344 }
    : speed.has(key)
      ? { "km/h": 1, mph: 1.609344 }
      : { "km/kWh": 1, "mi/kWh": 1.609344, "kWh/100km": null };
  const value = numeric(state);
  if (value === null || !Object.hasOwn(factors, unit)) return state;
  if (unit === "kWh/100km" && value <= 0) return state;
  const metric = unit === "kWh/100km" ? 100 / value : value * factors[unit];
  const target = distance.has(key)
    ? length
    : speed.has(key)
      ? length === "mi"
        ? "mph"
        : "km/h"
      : length + "/kWh";
  return {
    ...state,
    state: String(metric / (length === "mi" ? 1.609344 : 1)),
    attributes: { ...state.attributes, unit_of_measurement: target },
  };
};
const hvacSwitches = {
  STEERING_WHEEL_HEAT: "steering_wheel_heat",
  AC_STATE: "ac",
  AC_AUTO: "climate_auto",
  SYNC_ON: "climate_sync",
  RECIRCULATION: "recirculation",
  FRONT_DEFROST: "max_defrost",
};
const hvacStateKeys = Object.fromEntries(
  Object.entries(hvacSwitches).map(([state, key]) => [key, state]),
);
const validCommandState = (call, state) => {
  if (!state || state.state === "unavailable") return false;
  if (call.domain === "switch") return !missing(state);
  if (call.domain === "select")
    return state.attributes?.options?.includes(call.data.option);
  if (call.domain !== "number") return true;
  const { min, max, step } = state.attributes || {},
    value = call.data.value;
  return (
    !missing(state) &&
    [value, min, max, step].every(Number.isFinite) &&
    step > 0 &&
    value >= min - 1e-6 &&
    value <= max + 1e-6 &&
    Math.abs((value - min) / step - Math.round((value - min) / step)) < 1e-5
  );
};
const historyKeys = [
  "SOC",
  "INSTANT_POWER_KW_CHARGE",
  "INSTANT_POWER_KW_DISCHARGE",
  "HV_CAP",
];
const defaultCardOrder = [
  "energy",
  "security",
  "climate",
  "location",
  "journeys",
  "diagnostics",
];
const cardOrder = (order) =>
  [
    ...new Set([...(Array.isArray(order) ? order : []), ...defaultCardOrder]),
  ].filter((k) => defaultCardOrder.includes(k));
const bootTerm = (language) =>
  /^en(?:-us)?$/i.test(language || "") ? "Trunk" : "Boot";
const bootName = (card) =>
  bootTerm(
    card._hass?.locale?.language ||
      card._hass?.language ||
      card.cfg?.demo_language ||
      "en-GB",
  );
const defaults = {
  card_order: defaultCardOrder,
  distance_unit: "auto",
  demo: false,
  remote_controls: true,
  confirm_commands: true,
  enable_3d: true,
  steering: "rhd",
  colour: "#46515c",
  wheel: "F3A_22",
  history_hours: 24,
  show_history: true,
  show_location: true,
};
const confirmationSession = new Map();
const confirmationKey = (cfg, hass) =>
  "ocean-control-centre" +
  ":command-confirmation:" +
  JSON.stringify([
    window.location?.pathname || "",
    hass?.user?.id || "local",
    cfg.device_id || "automatic",
    cfg.name || "",
  ]);
const confirmationsEnabled = (cfg, hass) => {
  if (cfg.confirm_commands === false) return false;
  const key = confirmationKey(cfg, hass);
  try {
    const saved = localStorage.getItem(key);
    if (saved !== null) return saved !== "false";
  } catch {}
  return confirmationSession.get(key) !== false;
};
const rememberConfirmations = (cfg, hass, enabled) => {
  const key = confirmationKey(cfg, hass);
  confirmationSession.set(key, enabled);
  try {
    localStorage.setItem(key, String(enabled));
  } catch {}
};
const binaryLabel = (key, s) =>
  !["on", "off"].includes(s)
    ? "—"
    : key === "LOCK_STATUS"
      ? s === "on"
        ? "Unlocked"
        : "Locked"
      : /^DOOR_|^TRUNK_OPEN$/.test(key)
        ? s === "on"
          ? "Open"
          : "Closed"
        : s === "on"
          ? "On"
          : "Off";
function resolve(rows, device, domain, key) {
  const candidates = rows.filter(
    (r) =>
      r.platform === "ocean_pulse" &&
      device &&
      r.device_id === device &&
      !r.disabled_by &&
      r.entity_id.startsWith(domain + ".") &&
      typeof r.unique_id === "string" &&
      r.unique_id.slice(r.unique_id.indexOf("_") + 1) === key,
  );
  return candidates.length === 1 ? candidates[0].entity_id : null;
}
// These readouts moved to other entities; the card keeps its original keys.
const stateSources = {
  LOCK_STATUS: ["lock", "doors_lock"],
  STEERING_WHEEL_HEAT: ["switch", "steering_wheel_heat"],
  ...Object.fromEntries(
    Object.entries(hvacSwitches).map(([state, key]) => [
      state,
      ["switch", key],
    ]),
  ),
  DRIVER_TEMP: ["number", "driver_temp_setpoint"],
  PASS_TEMP: ["number", "passenger_temp_setpoint"],
  FAN_SPEED: ["select", "climate_fan_speed"],
  last_update: ["sensor", "device_last_update"],
  SEAT_HEAT_DRIVER: ["select", "seat_heat_driver"],
  SEAT_HEAT_PASSENGER: ["select", "seat_heat_passenger"],
  SEAT_HEAT_REAR_LEFT: ["select", "seat_heat_rear_left"],
  SEAT_HEAT_REAR_RIGHT: ["select", "seat_heat_rear_right"],
};
// The card reads LOCK_STATUS as a binary sensor (on = unlocked). While a lock
// command is pending, the car still reports the previous state.
const lockFlags = {
  locked: "off",
  unlocking: "off",
  unlocked: "on",
  locking: "on",
};
const asLockFlag = (s) =>
  s ? { ...s, state: lockFlags[s.state] ?? "unknown" } : null;
// Some card commands are services on one entity instead of separate buttons.
const lockServices = { doors_lock: "lock", doors_unlock: "unlock" };
const seatOptions = {
  driver_seat_heat_med: ["seat_heat_driver", "Medium"],
  driver_seat_heat_off: ["seat_heat_driver", "Off"],
  passenger_seat_heat_med: ["seat_heat_passenger", "Medium"],
  passenger_seat_heat_off: ["seat_heat_passenger", "Off"],
};
// Climate tiles select an option on the cabin climate select ("Off", "15 min", ...).
const climateOptionPrefix = "cabin_climate_option:";
const seatOptionPrefix = "seat_heat_option:";
const commandTarget = (domain, key, service, data = {}) => {
  if (key.startsWith(seatOptionPrefix)) {
    const [entityKey, option] = key.slice(seatOptionPrefix.length).split(":");
    return {
      domain: "select",
      key: entityKey,
      service: "select_option",
      data: { option },
    };
  }
  if (lockServices[key])
    return {
      domain: "lock",
      key: "doors_lock",
      service: lockServices[key],
      data: {},
    };
  if (seatOptions[key]) {
    const [entityKey, option] = seatOptions[key];
    return {
      domain: "select",
      key: entityKey,
      service: "select_option",
      data: { option },
    };
  }
  if (key.startsWith(climateOptionPrefix))
    return {
      domain: "select",
      key: "cabin_climate",
      service: "select_option",
      data: { option: key.slice(climateOptionPrefix.length) },
    };
  return { domain, key, service, data };
};
// Map a comfort command to the telemetry that must confirm its result.
const comfortTarget = (key, service, data = {}) => {
  if (hvacStateKeys[key])
    return {
      stateKey: hvacStateKeys[key],
      expected: service === "turn_on" ? "on" : "off",
      label: service === "turn_on" ? "Turning on…" : "Turning off…",
    };
  if (key === "climate_fan_speed")
    return {
      stateKey: "FAN_SPEED",
      expected: data.option,
      label: "Setting fan…",
    };
  if (["driver_temp_setpoint", "passenger_temp_setpoint"].includes(key))
    return {
      stateKey: key === "driver_temp_setpoint" ? "DRIVER_TEMP" : "PASS_TEMP",
      expected: data.value,
      label: "Setting temperature…",
    };
  const call = commandTarget("button", key, service, data);
  if (call.domain === "select" && call.key === "cabin_climate")
    return {
      stateKey: "CLIMATE_ON",
      expected: call.data.option === "Off" ? "off" : "on",
      label:
        call.data.option === "Off" ? "Stopping climate…" : "Starting climate…",
    };
  if (call.domain === "select" && call.key.startsWith("seat_heat_"))
    return {
      stateKey: call.key.toUpperCase(),
      expected: call.data.option,
      label: "Setting " + call.data.option + "…",
    };
  if (key === "steering_wheel_heat")
    return {
      stateKey: "STEERING_WHEEL_HEAT",
      expected: service === "turn_on" ? "on" : "off",
      label: service === "turn_on" ? "Turning on…" : "Turning off…",
    };
  return null;
};
// Conventional automotive UI artwork; defrost vectors are credited in ASSET-NOTICES.md.
const controlIcon = (key, heatLevel = null) => {
  const paths = {
    sync: '<path d="M20 7a8 8 0 0 0-13-2L4 8m0-5v5h5M4 17a8 8 0 0 0 13 2l3-3m0 5v-5h-5"/>',
    home: '<path d="m3 11 9-8 9 8M5 10v11h5v-6h4v6h5V10"/>',
    away: '<path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
    sleep: '<path d="M19 15A8 8 0 0 1 9 5a8 8 0 1 0 10 10Z"/>',
    awake:
      '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',
    charging: '<path d="m13 2-8 12h6l-1 8 9-13h-7Z"/>',
    climate:
      '<path d="M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1M5.6 18.4l2.1-2.1m8.6-8.6 2.1-2.1"/><circle cx="12" cy="12" r="4"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
    unlock:
      '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 7.5-2M12 14v3"/>',
    boot: '<path d="M2 16v-5l4-1 3-4h7M20 10l2 2v4h-2M8 16h8M9 6v5h9M16 6l5-3 2 3"/><circle cx="6" cy="16" r="2"/><circle cx="18" cy="16" r="2"/>',
    seat:
      '<path class="seat-frame" d="M6 4v8a4 4 0 0 0 4 4h7l2 4M6 20h10"/>' +
      ["M10 4c3 2-2 3 1 5", "M15 4c3 2-2 3 1 5", "M20 4c3 2-2 3 1 5"]
        .map(
          (d, i) =>
            `<path class="heat-wave ${Number.isInteger(heatLevel) && heatLevel >= i + 1 ? "is-lit" : ""}" data-wave="${i + 1}" d="${d}"/>`,
        )
        .join(""),
    steering:
      '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="m4 8 6 3m10-3-6 3m-2 3v7"/>',
  };
  Object.assign(paths, {
    bootClosed:
      '<path d="M2 16v-5l4-1 3-4h7l4 5 2 1v4h-2M8 16h8M9 6v5h11"/><circle cx="6" cy="16" r="2"/><circle cx="18" cy="16" r="2"/>',
    unknown:
      '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 0 1 6 0c0 2-3 2-3 5m0 3v.1"/>',
    temperature:
      '<path d="M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0ZM12 8v9"/><circle cx="12" cy="18" r="1"/>',
    outside:
      '<path d="M5 14V6a2 2 0 0 1 4 0v8a4 4 0 1 1-4 0ZM7 9v8M17 3v2m0 10v2m-7-7h2m10 0h-2m-7-5 1 1m6 6 1 1m-8 0 1-1m6-6 1-1"/><circle cx="17" cy="10" r="3"/>',
    cabin:
      '<path d="m3 11 3-6h12l3 6v9H3v-9ZM6 5v6h12V5M3 15h18M6 20v2m12-2v2M6 15v2m12-2v2"/>',
    fan: '<circle cx="12" cy="12" r="2"/><path d="M11 10C6 7 9 1 13 4c2 2 1 4-1 6Zm3 1c3-5 9-2 6 2-2 2-4 1-6-1Zm-1 3c5 3 2 9-2 6-2-2-1-4 1-6Zm-3-1c-3 5-9 2-6-2 2-2 4-1 6 1Z"/>',
    snowflake:
      '<path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 5l3 3 3-3M9 19l3-3 3 3M4.5 10.5l4-1-1-4M19.5 13.5l-4 1 1 4M4.5 13.5l4 1-1 4M19.5 10.5l-4-1 1-4"/>',
    power: '<path d="M12 2v10M7 5a8 8 0 1 0 10 0"/>',
    auto: '<path d="M4 9a8 8 0 0 1 15-2l1-3m0 3h-4M20 15a8 8 0 0 1-15 2l-1 3m0-3h4"/><text x="12" y="14" text-anchor="middle" font-size="5.5" font-family="system-ui,sans-serif" fill="currentColor" stroke="none">AUTO</text>',
    recirculation:
      '<path d="M2 20v-8l3-1 3-6h8l4 6 2 1v8H2Z"/><path d="M8 14c0-5 9-5 9 0 0 2-2 3-4 3H9m2-3-3 3 3 2" stroke-width="1.9"/>',
    frontDefrost:
      '<g transform="scale(0.12)" fill="currentColor" stroke="none" stroke-linecap="butt" stroke-linejoin="miter"><g fill="none">  <path d="m139.95 126.87c-24.721-14.273-55.178-14.273-79.899 0l-41.348-71.616c50.307-29.045 112.29-29.045 162.59 0z" stroke="currentColor" stroke-width="10" /> </g> <path d="m98.153 65.811-10.207 28.045h4.9961c-0.20513 4.0166-0.29626 8.2289 0.33008 12.617 0.86629 6.0695 2.9588 11.496 4.834 16.541 1.8096 4.8682 3.4122 9.4359 3.8281 13.789 0.53829 5.6334-0.81996 11.616-3.3613 17.152-1.9363 4.2179-4.5501 8.2344-7.5117 12.146h12.201c1.6175-2.5284 3.1127-5.172 4.3984-7.9726 3.1078-6.7696 4.9782-14.432 4.2285-22.277-0.57686-6.0371-2.5831-11.407-4.4102-16.322-1.8872-5.077-3.6471-9.8481-4.3066-14.469-0.49638-3.4778-0.40764-7.2334-0.20899-11.205h5.3984z" /> <path d="m125.75 65.811-10.207 28.045h4.9961c-0.20512 4.0166-0.29625 8.2289 0.33008 12.617 0.86629 6.0695 2.9588 11.496 4.834 16.541 1.8096 4.8682 3.4122 9.4359 3.8281 13.789 0.53829 5.6334-0.81995 11.616-3.3613 17.152-1.9363 4.2179-4.5501 8.2344-7.5117 12.146h12.201c1.6175-2.5284 3.1127-5.172 4.3984-7.9726 3.1077-6.7696 4.9782-14.432 4.2285-22.277-0.57686-6.0371-2.5831-11.407-4.4102-16.322-1.8872-5.077-3.6471-9.8481-4.3066-14.469-0.49638-3.4778-0.40764-7.2334-0.20898-11.205h5.3984z" /> <path d="m70.557 65.811-10.207 28.045h4.9961c-0.20512 4.0166-0.29625 8.2289 0.33008 12.617 0.86629 6.0695 2.9588 11.496 4.834 16.541 1.8096 4.8682 3.4122 9.4359 3.8281 13.789 0.53829 5.6334-0.81995 11.616-3.3613 17.152-1.9363 4.2179-4.5501 8.2344-7.5117 12.146h12.201c1.6175-2.5284 3.1127-5.172 4.3984-7.9726 3.1077-6.7696 4.9782-14.432 4.2285-22.277-0.57686-6.0371-2.5831-11.407-4.4102-16.322-1.8872-5.077-3.6471-9.8481-4.3066-14.469-0.49638-3.4778-0.40764-7.2334-0.20898-11.205h5.3984z" /></g>',
    rearDefrost:
      '<g transform="scale(0.12)" fill="currentColor" stroke="none" stroke-linecap="butt" stroke-linejoin="miter"><path d="m127.44 66.658-10.207 28.045h4.9961c-0.20512 4.0166-0.29625 8.2289 0.33008 12.617 0.86629 6.0695 2.9588 11.496 4.834 16.541 1.8096 4.8682 3.4122 9.4359 3.8281 13.789 0.53829 5.6334-0.81995 11.616-3.3613 17.152-1.9363 4.2179-4.5501 8.2344-7.5117 12.146h12.201c1.6175-2.5284 3.1127-5.172 4.3984-7.9726 3.1077-6.7696 4.9782-14.432 4.2285-22.277-0.57686-6.0371-2.5831-11.407-4.4102-16.322-1.8872-5.077-3.6471-9.8481-4.3066-14.469-0.49638-3.4778-0.40764-7.2334-0.20898-11.205h5.3984z" /> <rect x="20.55" y="38.066" width="158.9" height="89.619" rx="12.712" ry="12.712" fill="none" stroke="currentColor" stroke-width="10" /> <path d="m72.613 66.658-10.207 28.045h4.9961c-0.20512 4.0166-0.29625 8.2289 0.33008 12.617 0.86629 6.0695 2.9588 11.496 4.834 16.541 1.8096 4.8682 3.4122 9.4359 3.8281 13.789 0.53829 5.6334-0.81995 11.616-3.3613 17.152-1.9363 4.2179-4.5501 8.2344-7.5117 12.146h12.201c1.6175-2.5284 3.1127-5.172 4.3984-7.9726 3.1077-6.7696 4.9782-14.432 4.2285-22.277-0.57686-6.0371-2.5831-11.407-4.4102-16.322-1.8872-5.077-3.6471-9.8481-4.3066-14.469-0.49638-3.4778-0.40764-7.2334-0.20898-11.205h5.3984z" /> <path d="m100.03 66.658-10.207 28.045h4.9961c-0.20512 4.0166-0.29625 8.2289 0.33008 12.617 0.86629 6.0695 2.9588 11.496 4.834 16.541 1.8096 4.8682 3.4122 9.4359 3.8281 13.789 0.53829 5.6334-0.81995 11.616-3.3613 17.152-1.9363 4.2179-4.5501 8.2344-7.5117 12.146h12.201c1.6175-2.5284 3.1127-5.172 4.3984-7.9726 3.1077-6.7696 4.9782-14.432 4.2285-22.277-0.57686-6.0371-2.5831-11.407-4.4102-16.322-1.8872-5.077-3.6471-9.8481-4.3066-14.469-0.49638-3.4778-0.40764-7.2334-0.20898-11.205h5.3984z" /></g>',
    door: '<path d="M5 20V9l5-5h9v16H5ZM8 10l3-4h6v4H8Zm6 4h3"/>',
    doorOpen: '<path d="M5 20V9l5-5h9v16M5 20l9 2V10L5 9m5 6h2M11 6h6v4"/>',
  });
  paths.climate = paths.fan;
  paths.steering =
    '<circle cx="12" cy="15" r="7"/><circle cx="12" cy="15" r="1.5"/><path d="m6 12 4.5 2M18 12l-4.5 2M12 17v5M7 6c-2-2 2-2 0-4m5 4c-2-2 2-2 0-4m5 4c-2-2 2-2 0-4"/>';
  const name = paths[key]
    ? key
    : key.startsWith("cabin_")
      ? "climate"
      : key === "doors_lock"
        ? "lock"
        : key === "doors_unlock"
          ? "unlock"
          : key === "trunk_activate"
            ? "boot"
            : key === "steering_wheel_heat"
              ? "steering"
              : "seat";
  return `<svg class="action-icon" data-symbol="${name}" ${name === "frontDefrost" ? 'data-iso="7000-0635A"' : name === "rearDefrost" ? 'data-iso="7000-0636A"' : ""} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
};
class OceanControlCentre extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.rows = [];
    this.devices = [];
    this.busy = false;
    this.notice = "";
    this.generation = 0;
  }
  setConfig(c) {
    this.cancelCommandApproval();
    this.clearLockRequest();
    this.clearBootRequest();
    this.clearComfortRequests?.();
    this.temperatureDrafts = {};
    this.rawConfig = c;
    this.cfg = { ...defaults, ...c };
    this.localCardOrder = null;
    try {
      const stored = JSON.parse(localStorage.getItem(this.orderStorageKey()));
      if (Array.isArray(stored)) this.localCardOrder = cardOrder(stored);
    } catch {} // Layout still works when browser storage is unavailable.
    this.history = {};
    this.historyToken = (this.historyToken || 0) + 1;
    this.historyStamp = 0;
    this.historyLoading = false;
    this.historyError = "";
    this.mapAllowed = false;
    this.mapCard = null;
    this.device = this.cfg.device_id || null;
    this.rows = [];
    this.devices = [];
    this.loaded = false;
    this.notice = "";
    this.generation++;
    this.disposeTwin();
    this.render();
    this.discover();
  }
  set hass(h) {
    const first = !this._hass;
    this._hass = h;
    this.syncLockRequest();
    this.syncBootRequest();
    this.syncComfortRequests?.();
    if (first || !this.loaded) this.discover();
    if (this.shadowRoot.activeElement?.tagName !== "SELECT") this.render();
    else this.syncTwin();
    if (this.mapCard) this.mapCard.hass = h;
    this.loadHistory();
  }
  disconnectedCallback() {
    this.cancelCommandApproval();
    this.clearLockRequest();
    this.clearBootRequest();
    this.clearComfortRequests?.();
    this.disposeTwin();
    this.masonryObserver?.disconnect();
    this.historyToken++;
    this.historyLoading = false;
  }
  connectedCallback() {
    this.render();
  }
  disposeTwin() {
    this.twinGeneration = (this.twinGeneration || 0) + 1;
    this.twin?.dispose();
    this.twin = null;
    this.twinHost = null;
    this.twinLoading = false;
    this.twinError = "";
  }
  syncTwin() {
    const host = this.shadowRoot.querySelector(".twin-slot");
    if (!host) return;
    if (!this.twinHost) {
      this.twinHost = document.createElement("div");
      this.twinHost.style.cssText = "width:100%;height:100%";
      this.twinHost.hidden = true;
    }
    if (this.twinHost.parentNode !== host) host.append(this.twinHost);
    const flag = (k) => flagValue(this.state(k));
    const values = {
      FL: flag("DOOR_FL_OPEN"),
      FR: flag("DOOR_FR_OPEN"),
      RL: flag("DOOR_RL_OPEN"),
      RR: flag("DOOR_RR_OPEN"),
      hatch: flag("TRUNK_OPEN"),
      handles: flag("LOCK_STATUS"),
      // Reserved for confirmed, normalised window positions when HA exposes them.
      // Do not infer windows from doors, locks or a California Mode request.
      windows: {},
      colour: this.cfg.colour,
      wheel: this.cfg.wheel,
    };
    if (this.twin) {
      this.twin.update(values);
      const shot = this.shadowRoot.querySelector(".security-model");
      if (shot && this.twin.topSnapshot) shot.src = this.twin.topSnapshot;
      host.querySelector(".fallback").hidden = !!this.twin.asset;
      this.twinHost.hidden = !this.twin.asset;
      return;
    }
    if (this.twinError) {
      if (!host.querySelector("small"))
        host.insertAdjacentHTML(
          "beforeend",
          "<small>" + esc(this.twinError) + " · showing schematic</small>",
        );
      return;
    }
    if (this.twinLoading) return;
    this.twinLoading = true;
    const g = this.twinGeneration;
    import(
      new URL("./ocean-renderer.js?model=" + modelRevision, import.meta.url)
        .href
    )
      .then(({ OceanRenderer }) => {
        if (g !== this.twinGeneration) return;
        this.twin = new OceanRenderer(
          this.twinHost,
          new URL(
            "./ocean-lite.glb?model=" + modelRevision,
            import.meta.url,
          ).href,
          () => {
            if (g !== this.twinGeneration) return;
            this.twin = null;
            this.twinError = "3D unavailable";
            this.twinHost.hidden = true;
            this.render();
          },
          () => {
            if (g === this.twinGeneration) this.render();
          },
        );
        this.twin.update(values);
        this.render();
      })
      .catch(() => {
        if (g === this.twinGeneration) {
          this.twinError = "3D assets unavailable";
          this.twinHost.hidden = true;
          this.render();
        }
      })
      .finally(() => {
        if (g === this.twinGeneration) this.twinLoading = false;
      });
  }
  setDemoStates(states) {
    if (!this.cfg?.demo) return;
    this.cfg.demo_states = { ...states };
    this.render();
  }
  getCardSize() {
    return 8;
  }
  static getConfigElement() {
    return document.createElement("ocean-control-centre-editor");
  }
  static getStubConfig() {
    return { demo: false, remote_controls: true };
  }
  async discover() {
    if (
      !this.cfg ||
      this.cfg.demo ||
      !this._hass ||
      this.loaded ||
      this.loading === this.generation
    )
      return;
    const g = this.generation;
    this.loading = g;
    try {
      const [rows, devices] = await Promise.all([
        this._hass.callWS({ type: "config/entity_registry/list" }),
        this._hass.callWS({ type: "config/device_registry/list" }),
      ]);
      if (g !== this.generation) return;
      this.rows = rows;
      const ids = new Set(
        rows
          .filter((r) => r.platform === "ocean_pulse" && r.device_id)
          .map((r) => r.device_id),
      );
      this.devices = devices.filter((d) => ids.has(d.id));
      if (!this.device && this.devices.length === 1)
        this.device = this.devices[0].id;
      this.loaded = true;
      this.notice = "";
      this.loadHistory();
    } catch (e) {
      if (g === this.generation) {
        this.notice =
          "Vehicle discovery failed. Check Home Assistant permissions and reload the card.";
        this.loaded = true;
      }
    } finally {
      if (g === this.generation) {
        this.loading = null;
        this.render();
      }
    }
  }
  id(domain, key) {
    return resolve(this.rows, this.device, domain, key);
  }
  state(key) {
    if (this.cfg.demo) {
      const d = this.cfg.demo_states?.[key] ?? demo[key];
      return d
        ? {
            state: Object.hasOwn(hvacSwitches, key)
              ? ({ on: "on", off: "off", inner: "on", outer: "off" }[
                  String(d[0]).toLowerCase()
                ] ?? d[0])
              : d[0],
            attributes: { unit_of_measurement: d[1], ...(d[2] || {}) },
            last_updated: new Date().toISOString(),
            entity_id: "",
          }
        : null;
    }
    if (stateSources[key]) {
      const [domain, sourceKey] = stateSources[key];
      const s = this._hass?.states[this.id(domain, sourceKey)] ?? null;
      if (domain === "lock") return asLockFlag(s);
      // Native selects/switches may optimistically show the requested setting.
      // Dashboard readouts and confirmation use the vehicle-reported value.
      if (s) {
        if (missing(s) || !Object.hasOwn(s.attributes || {}, "reported_state"))
          return s;
        let reported = s.attributes.reported_state;
        if (
          domain === "number" &&
          typeof reported === "number" &&
          s.attributes.unit_of_measurement === "°F"
        )
          reported = (reported * 9) / 5 + 32;
        return { ...s, state: reported == null ? "unknown" : String(reported) };
      }
    }
    for (const domain of [
      "sensor",
      "binary_sensor",
      "switch",
      "device_tracker",
    ]) {
      const id = this.id(domain, key);
      if (id && this._hass?.states[id]) {
        const state = this._hass.states[id];
        if (Object.hasOwn(hvacSwitches, key) && !missing(state)) {
          const normalized = {
            on: "on",
            off: "off",
            inner: "on",
            outer: "off",
          }[String(state.state).toLowerCase()];
          if (normalized) return { ...state, state: normalized };
        }
        return state;
      }
    }
    return null;
  }
  value(key) {
    const s = journeyReading(key, this.state(key), this._hass, this.cfg);
    if (missing(s)) return "—";
    let v = s.state;
    const binary =
      s.entity_id?.startsWith("binary_sensor.") ||
      /^DOOR_|^TRUNK_OPEN$|^LOCK_STATUS$|^CLIMATE_ON$|^SCU_CONNECTED$|^AC_AUTO$|^FRONT_DEFROST$|^REAR_DEFROST$|^SYNC_ON$|^STEERING_WHEEL_HEAT$/.test(
        key,
      );
    if (binary || (Object.hasOwn(hvacSwitches, key) && flagValue(s) !== null))
      v = binaryLabel(key, v);
    else if (s.attributes.unit_of_measurement && Number.isFinite(Number(v)))
      v = new Intl.NumberFormat(this._hass?.locale?.language, {
        maximumFractionDigits: key === "previous_trip_efficiency" ? 2 : 1,
      }).format(Number(v));
    if (
      s.attributes.device_class === "timestamp" &&
      Number.isFinite(Date.parse(v))
    )
      v = new Date(v).toLocaleString(this._hass?.locale?.language);
    return (
      v +
      (s.attributes.unit_of_measurement
        ? " " + s.attributes.unit_of_measurement
        : "")
    );
  }
  clearLockRequest() {
    if (this.lockPendingTimer) clearTimeout(this.lockPendingTimer);
    this.lockPendingTimer = null;
    this.lockPending = null;
  }
  beginLockRequest(key) {
    if (!["doors_lock", "doors_unlock"].includes(key)) return;
    this.clearLockRequest();
    const state = this.state("LOCK_STATUS");
    this.lockPending = {
      expected: key === "doors_unlock" ? 1 : 0,
      baseline: state?.state,
      stamp: state?.last_updated,
    };
    this.twin?.flashLocks(key === "doors_unlock" ? 2 : 1);
    this.lockPendingTimer = setTimeout(() => {
      if (!this.lockPending) return;
      this.clearLockRequest();
      this.notice =
        "No updated lock status received within 150 seconds. Check the vehicle status before retrying.";
      this.render();
    }, 150000);
  }
  syncLockRequest() {
    if (!this.lockPending) return;
    const state = this.state("LOCK_STATUS"),
      pending = this.lockPending;
    if (
      flagValue(state) === pending.expected &&
      (state?.state !== pending.baseline ||
        state?.last_updated !== pending.stamp)
    )
      this.clearLockRequest();
  }
  clearBootRequest() {
    if (this.bootPendingTimer) clearTimeout(this.bootPendingTimer);
    this.bootPendingTimer = null;
    this.bootPending = null;
  }
  beginBootRequest(key) {
    if (key !== "trunk_activate") return;
    this.clearBootRequest();
    const state = this.state("TRUNK_OPEN"),
      current = flagValue(state);
    this.bootPending = {
      expected: current === null ? null : 1 - current,
      baseline: state?.state,
      stamp: state?.last_updated,
    };
    this.bootPendingTimer = setTimeout(() => {
      if (!this.bootPending) return;
      this.clearBootRequest();
      this.notice =
        "No updated " +
        bootName(this).toLowerCase() +
        " status received within 150 seconds. Check the vehicle status before retrying.";
      this.render();
    }, 150000);
  }
  syncBootRequest() {
    if (!this.bootPending) return;
    const state = this.state("TRUNK_OPEN"),
      pending = this.bootPending,
      current = flagValue(state);
    if (
      current !== null &&
      (pending.expected === null || current === pending.expected) &&
      (state?.state !== pending.baseline ||
        state?.last_updated !== pending.stamp)
    )
      this.clearBootRequest();
  }
  clearComfortRequest(stateKey) {
    const pending = this.comfortPending?.get(stateKey);
    if (pending?.timer) clearTimeout(pending.timer);
    this.comfortPending?.delete(stateKey);
  }
  clearComfortRequests() {
    for (const stateKey of this.comfortPending?.keys() || [])
      this.clearComfortRequest(stateKey);
  }
  beginComfortRequest(key, service, data = {}) {
    const target = comfortTarget(key, service, data);
    if (!target) return;
    this.comfortPending ??= new Map();
    this.clearComfortRequest(target.stateKey);
    const state = this.state(target.stateKey);
    const pending = {
      ...target,
      baseline: state?.state,
      stamp: state?.last_updated,
    };
    pending.timer = setTimeout(() => {
      if (this.comfortPending?.get(target.stateKey) !== pending) return;
      this.clearComfortRequest(target.stateKey);
      this.notice =
        "No updated vehicle confirmation received within 150 seconds. Check the vehicle status before retrying.";
      this.render();
    }, 150000);
    this.comfortPending.set(target.stateKey, pending);
  }
  syncComfortRequests() {
    for (const [key, pending] of this.comfortPending || []) {
      const state = this.state(key);
      if (
        !missing(state) &&
        (typeof pending.expected === "number"
          ? numeric(state) !== null &&
            Math.abs(numeric(state) - pending.expected) < 1e-5
          : state.state === pending.expected) &&
        state.attributes?.command_pending !== true &&
        (state.state !== pending.baseline ||
          state.last_updated !== pending.stamp)
      )
        this.clearComfortRequest(key);
    }
  }
  cancelCommandApproval() {
    this.approvalDialog?.finish(false);
  }
  async requestCommandApproval(label) {
    if (!confirmationsEnabled(this.cfg, this._hass)) return true;
    const dialog = document.createElement("dialog");
    dialog.className = "ocean-command-approval";
    dialog.setAttribute("aria-label", "Send vehicle command");
    dialog.innerHTML = `<style>
      .ocean-command-approval{width:min(420px,calc(100vw - 32px));box-sizing:border-box;padding:24px;border:1px solid var(--divider-color,#56636a);border-radius:16px;background:var(--card-background-color,#142027);color:var(--primary-text-color,#edf3f5);font:inherit;box-shadow:0 16px 60px #0005}
      .ocean-command-approval::backdrop{background:#0008}.ocean-command-approval h3{font-size:20px;margin:0 0 12px}.ocean-command-approval p{font-size:14px;line-height:1.5}.ocean-command-approval label{display:flex;align-items:center;gap:10px;margin:22px 0 8px;font-size:14px}.ocean-command-approval input{width:20px;height:20px;accent-color:var(--primary-color,#16816c)}.ocean-command-approval small{display:block;color:var(--secondary-text-color,#9aaab3);line-height:1.5}.ocean-command-approval .approval-actions{display:flex;justify-content:flex-end;gap:10px;margin-top:24px}.ocean-command-approval button{font:inherit;padding:10px 16px;min-height:44px;border:1px solid var(--divider-color,#56636a);border-radius:10px;background:var(--secondary-background-color,#23323b);color:inherit;cursor:pointer}.ocean-command-approval .approve{background:var(--primary-color,#16816c);color:var(--text-primary-color,#fff)}.ocean-command-approval :focus-visible{outline:2px solid var(--primary-color,#16816c);outline-offset:3px}
    </style><h3>${esc(label)}?</h3><p>This sends a command to your vehicle.</p><label><input type="checkbox" id="remember-command-approval">Don't show this again</label><small>Applies to this card in this browser. Restore confirmations in Card settings.</small><div class="approval-actions"><button type="button" class="cancel">Cancel</button><button type="button" class="approve">Send command</button></div>`;
    const theme = getComputedStyle(this);
    for (const name of [
      "--card-background-color",
      "--primary-text-color",
      "--divider-color",
      "--secondary-background-color",
      "--secondary-text-color",
      "--primary-color",
      "--text-primary-color",
    ]) {
      const value = theme.getPropertyValue(name);
      if (value) dialog.style.setProperty(name, value);
    }
    const focus = this.shadowRoot.activeElement;
    return new Promise((resolve) => {
      let settled = false;
      const finish = (approved) => {
        if (settled) return;
        settled = true;
        if (approved && dialog.querySelector("input").checked)
          rememberConfirmations(this.cfg, this._hass, false);
        this.approvalDialog = null;
        if (dialog.open) dialog.close();
        dialog.remove();
        if (focus?.isConnected) focus.focus({ preventScroll: true });
        resolve(approved);
      };
      this.approvalDialog = { element: dialog, finish };
      dialog.querySelector(".cancel").onclick = () => finish(false);
      dialog.querySelector(".approve").onclick = () => finish(true);
      dialog.addEventListener("cancel", (event) => {
        event.preventDefault();
        finish(false);
      });
      dialog.addEventListener("close", () => finish(false));
      document.body.append(dialog);
      try {
        dialog.showModal();
        dialog.querySelector(".cancel").focus();
      } catch {
        finish(false);
      }
    });
  }
  async command(domain, key, label, service, data = {}) {
    if (
      this.busy ||
      this.approvalPending ||
      (this.lockPending && key.startsWith("doors_")) ||
      (this.bootPending && key === "trunk_activate") ||
      !this.cfg.remote_controls ||
      this.comfortPending?.has(comfortTarget(key, service, data)?.stateKey)
    )
      return;
    if (this.cfg.demo) {
      const comfort = comfortTarget(key, service, data);
      this.beginComfortRequest?.(key, service, data);
      if (comfort && this.comfortPending?.has(comfort.stateKey)) {
        this.render();
        const generation = this.generation;
        const delay =
          this.cfg.demo_command_delay ?? (this.cfg.demo_lock_delay ? 800 : 0);
        if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
        if (generation !== this.generation) return;
      }
      if (key.startsWith("doors_") || key === "trunk_activate") {
        this.beginLockRequest?.(key);
        this.beginBootRequest?.(key);
        this.render();
        const generation = this.generation;
        if (this.cfg.demo_lock_delay)
          await new Promise((resolve) =>
            setTimeout(resolve, this.cfg.demo_lock_delay),
          );
        if (generation !== this.generation) return;
      }
      const states = { ...(this.cfg.demo_states || {}) };
      const seatCall = key.startsWith(seatOptionPrefix)
        ? commandTarget(domain, key, service, data)
        : null;
      const hvac = hvacStateKeys[key]
        ? [hvacStateKeys[key], service === "turn_on" ? "on" : "off"]
        : key === "climate_fan_speed"
          ? ["FAN_SPEED", data.option]
          : key === "driver_temp_setpoint"
            ? [
                "DRIVER_TEMP",
                String(data.value),
                this.state("DRIVER_TEMP")?.attributes?.unit_of_measurement ||
                  "°C",
              ]
            : null;
      const simulated =
        hvac ||
        (seatCall
          ? [seatCall.key.toUpperCase(), seatCall.data.option]
          : ({
              doors_lock: ["LOCK_STATUS", "off"],
              doors_unlock: ["LOCK_STATUS", "on"],
              trunk_activate: [
                "TRUNK_OPEN",
                flagValue(this.state?.("TRUNK_OPEN")) === 1 ? "off" : "on",
              ],
              [climateOptionPrefix + "Off"]: ["CLIMATE_ON", "off"],
              driver_seat_heat_med: ["SEAT_HEAT_DRIVER", "Medium"],
              driver_seat_heat_off: ["SEAT_HEAT_DRIVER", "Off"],
              passenger_seat_heat_med: ["SEAT_HEAT_PASSENGER", "Medium"],
              passenger_seat_heat_off: ["SEAT_HEAT_PASSENGER", "Off"],
              steering_wheel_heat: [
                "STEERING_WHEEL_HEAT",
                service === "turn_on" ? "on" : "off",
              ],
            }[key] ??
            (key.startsWith(climateOptionPrefix)
              ? ["CLIMATE_ON", "on"]
              : null)));
      if (simulated) {
        states[simulated[0]] = [simulated[1], simulated[2]];
        this.cfg.demo_states = states;
        if (
          key.startsWith(climateOptionPrefix) &&
          key !== climateOptionPrefix + "Off"
        )
          this.rememberClimateDuration?.(key.slice(climateOptionPrefix.length));
      }
      this.notice = "Demo: " + label + " simulated. No vehicle command sent.";
      this.render();
      if (this.dispatchEvent)
        this.dispatchEvent(
          new CustomEvent("demo-state-changed", {
            detail: { states },
            bubbles: true,
            composed: true,
          }),
        );
      return true;
    }
    const call = commandTarget(domain, key, service, data);
    domain = call.domain;
    const target = this.id(domain, call.key),
      state = this._hass?.states[target];
    if (!target || !validCommandState(call, state)) return;
    const generation = this.generation,
      device = this.device;
    this.approvalPending = true;
    let approved;
    try {
      approved = await this.requestCommandApproval(label);
    } finally {
      this.approvalPending = false;
    }
    const latest = this._hass?.states[target];
    if (
      !approved ||
      generation !== this.generation ||
      device !== this.device ||
      !this.cfg.remote_controls ||
      this.id(domain, call.key) !== target ||
      !validCommandState(call, latest)
    )
      return;
    this.beginLockRequest?.(key);
    this.beginBootRequest?.(key);
    this.beginComfortRequest?.(key, service, data);
    this.busy = true;
    this.notice = "Sending " + label + "…";
    this.render();
    try {
      await this._hass.callService(domain, call.service, {
        ...call.data,
        entity_id: target,
      });
      if (generation !== this.generation || device !== this.device) return;
      if (key.startsWith(climateOptionPrefix) && call.data.option !== "Off")
        this.rememberClimateDuration(call.data.option);
      this.notice =
        "Command submitted. Check vehicle telemetry for confirmation.";
      return true;
    } catch (e) {
      if (generation !== this.generation || device !== this.device) return;
      if (key.startsWith("doors_")) this.clearLockRequest?.();
      if (key === "trunk_activate") this.clearBootRequest?.();
      this.clearComfortRequest?.(comfortTarget(key, service, data)?.stateKey);
      this.notice =
        "Command failed. Check the integration and try again manually.";
    } finally {
      this.busy = false;
      this.render();
    }
  }
  car() {
    const col = /^#[0-9a-f]{6}$/i.test(this.cfg.colour)
      ? this.cfg.colour
      : "#46515c";
    const paint = (k) => {
      const s = this.state(k);
      return flagValue(s) === null
        ? "#9aa3ad"
        : s.state === "on"
          ? "#f05f60"
          : "#50c99a";
    };
    return (
      '<svg viewBox="0 0 220 320" role="img" aria-label="Vehicle door status schematic"><rect x="49" y="8" width="122" height="304" rx="45" fill="' +
      col +
      '" stroke="#89939f" stroke-width="2"/><rect x="66" y="55" width="88" height="62" rx="15" fill="#18252f"/><rect x="67" y="140" width="86" height="105" rx="12" fill="#253640"/><path d="M69 28H151 M65 281H155" stroke="#d8e3eb" stroke-width="4" stroke-linecap="round"/>' +
      [
        ["DOOR_FL_OPEN", 49, 120],
        ["DOOR_FR_OPEN", 161, 120],
        ["DOOR_RL_OPEN", 49, 181],
        ["DOOR_RR_OPEN", 161, 181],
        ["TRUNK_OPEN", 77, 287],
      ]
        .map(
          ([k, x, y]) =>
            '<rect x="' +
            x +
            '" y="' +
            y +
            '" width="' +
            (k === "TRUNK_OPEN" ? 66 : 10) +
            '" height="' +
            (k === "TRUNK_OPEN" ? 9 : 48) +
            '" rx="4" fill="' +
            paint(k) +
            '"/>',
        )
        .join("") +
      '<circle cx="' +
      (this.cfg.steering === "lhd" ? 84 : 136) +
      '" cy="126" r="8" fill="none" stroke="#d8e3eb" stroke-width="2"/></svg>'
    );
  }
  async loadHistory(force = false) {
    if (
      !this.cfg?.show_history ||
      this.cfg.demo ||
      !this.loaded ||
      !this.device ||
      !this._hass ||
      this.historyLoading
    )
      return;
    if (!force && Date.now() - this.historyStamp < 300000) return;
    const ids = historyKeys.map((k) => this.id("sensor", k)).filter(Boolean);
    if (!ids.length) return;
    const token = ++this.historyToken;
    this.historyLoading = true;
    this.historyStamp = Date.now();
    const hours = [6, 24, 168].includes(Number(this.cfg.history_hours))
      ? Number(this.cfg.history_hours)
      : 24;
    const start = new Date(Date.now() - hours * 3600000).toISOString();
    try {
      const data = await this._hass.callApi(
        "GET",
        "history/period/" +
          encodeURIComponent(start) +
          "?filter_entity_id=" +
          encodeURIComponent(ids.join(",")) +
          "&minimal_response&no_attributes",
      );
      if (token !== this.historyToken) return;
      this.history = {};
      for (const series of data) {
        if (series.length) this.history[series[0].entity_id] = series;
      }
      this.historyError = "";
    } catch (e) {
      if (token === this.historyToken)
        this.historyError =
          "History unavailable. Check Recorder and your access permissions.";
    } finally {
      if (token === this.historyToken) {
        this.historyLoading = false;
        this.render();
      }
    }
  }
  graph(key, label) {
    let rows = this.cfg.demo
      ? Array.from({ length: 49 }, (_, i) => ({
          state:
            key === "SOC"
              ? 62 + i * 0.2
              : key === "HV_CAP"
                ? 76 + i * 0.15
                : key === "INSTANT_POWER_KW_CHARGE"
                  ? Math.max(0, Math.sin(i / 8) * 7)
                  : Math.max(0, Math.cos(i / 8) * 3),
          last_changed: new Date(
            Date.now() - (48 - i) * Number(this.cfg.history_hours) * 75000,
          ).toISOString(),
        }))
      : this.history[this.id("sensor", key)] || [];
    const samples = rows
      .map((r) => ({
        t: Date.parse(r.last_changed || r.last_updated),
        v: numeric(r),
      }))
      .filter((r) => Number.isFinite(r.t));
    const values = samples.filter((r) => r.v !== null);
    const unit =
      this.state(key)?.attributes.unit_of_measurement ||
      {
        SOC: "%",
        HV_CAP: "kWh",
        INSTANT_POWER_KW_CHARGE: "kW",
        INSTANT_POWER_KW_DISCHARGE: "kW",
      }[key] ||
      "";
    if (!values.length)
      return (
        '<div class="chart"><span>' +
        esc(label) +
        '</span><p class="muted">' +
        esc(
          this.historyError ||
            (this.historyLoading ? "Loading history…" : "No recorded history"),
        ) +
        "</p></div>"
      );
    const minimum = values.reduce((m, r) => Math.min(m, r.v), Infinity),
      maximum = values.reduce((m, r) => Math.max(m, r.v), -Infinity);
    const lo = key === "SOC" ? 0 : Math.min(0, minimum),
      hi = key === "SOC" ? 100 : Math.max(lo + 1, maximum);
    const begin = samples[0].t,
      span = Math.max(1, samples.at(-1).t - begin);
    let path = "",
      active = false;
    // Keep unknown samples as gaps; bucket dense recorder responses to bound SVG size.
    const stride = Math.max(1, Math.ceil(samples.length / 500));
    for (let i = 0; i < samples.length; i++) {
      const r = samples[i];
      if (r.v === null) {
        active = false;
        continue;
      }
      if (i % stride && i !== samples.length - 1) continue;
      path +=
        (active ? "L" : "M") +
        (52 + ((r.t - begin) / span) * 248).toFixed(2) +
        "," +
        (86 - ((r.v - lo) / (hi - lo)) * 76).toFixed(2);
      active = true;
    }
    const desc =
      label +
      "; " +
      values.length +
      " recorded samples; minimum " +
      minimum.toFixed(1) +
      "; maximum " +
      maximum.toFixed(1) +
      " " +
      unit;
    const format = (v) =>
      Number(v.toFixed(1)).toLocaleString(this._hass?.locale?.language);
    const time = (t) =>
      new Date(t).toLocaleString(this._hass?.locale?.language, {
        hour: "2-digit",
        minute: "2-digit",
        month: "short",
        day: "numeric",
      });
    const ticks = [hi, (lo + hi) / 2, lo]
      .map(
        (v, i) =>
          `<text class="chart-axis" x="46" y="${13 + i * 38}" text-anchor="end">${esc(format(v))}</text>`,
      )
      .join("");
    return `<div class="chart"><div class="chart-title"><span>${esc(label)} <span class="chart-unit">(${esc(unit)})</span></span><strong>Latest ${esc(format(values.at(-1).v) + " " + unit)}</strong></div><svg viewBox="0 0 306 100" role="img" aria-label="${esc(desc)}"><path class="chart-grid" d="M52 10H300 M52 48H300 M52 86H300"/>${ticks}<path class="chart-line" d="${path}"/></svg><div class="chart-time"><small>${esc(time(begin))}</small><small>${esc(time(begin + span))}</small></div><div class="chart-legend"><span><i></i>${esc(label)}</span><span>Min ${esc(format(minimum) + " " + unit)} · Max ${esc(format(maximum) + " " + unit)}</span></div></div>`;
  }

  visualReadout(key, label, icon, css = "", action = null) {
    const id = this.state(key)?.entity_id,
      value = this.value(key),
      pending =
        key === "LOCK_STATUS"
          ? this.lockPending
          : key === "TRUNK_OPEN"
            ? this.bootPending
            : this.comfortPending?.get(key),
      shown = pending
        ? pending.label ||
          (key === "LOCK_STATUS"
            ? pending.expected
              ? "Unlocking…"
              : "Locking…"
            : pending.expected === null
              ? "Activating…"
              : pending.expected
                ? "Opening…"
                : "Closing…")
        : value === "—"
          ? "Unknown"
          : value;
    const tone = ["Open", "Unlocked"].includes(value)
      ? "is-alert"
      : ["Closed", "Locked"].includes(value)
        ? "is-secure"
        : ["On", "High", "Medium", "Low"].includes(value)
          ? "is-active"
          : "";
    const tag = id || action ? "button" : "div";
    const attrs = action
      ? `data-hvac-toggle="${esc(key)}" data-control="hvac-${esc(key)}" data-command-label="${esc((flagValue(this.state(key)) === 1 ? "Turn off " : "Turn on ") + label)}" aria-pressed="${flagValue(this.state(key)) === 1}" ${action.disabled || pending || this.busy ? "disabled" : ""}`
      : id
        ? `data-detail="${esc(id)}"`
        : 'role="group"';
    return `<${tag} class="visual-readout ${tone} ${css} ${pending ? "is-pending" : ""}" ${pending ? 'aria-busy="true"' : ""} ${attrs} aria-label="${esc(label + ": " + shown)}">${controlIcon(icon, key.startsWith("SEAT_HEAT_") ? { Off: 0, Low: 1, Medium: 2, High: 3 }[value] : null)}<span class="readout-copy"><span>${esc(label)}</span><strong>${esc(shown)}</strong></span></${tag}>`;
  }
  hvacEntity(domain, key) {
    if (this.cfg.demo) {
      if (key === "driver_temp_setpoint")
        return {
          ...this.state("DRIVER_TEMP"),
          attributes: {
            min: 18,
            max: 32,
            step: 0.5,
            unit_of_measurement: "°C",
          },
        };
      if (key === "climate_fan_speed")
        return {
          ...this.state("FAN_SPEED"),
          attributes: { options: ["Off", "1", "2", "3", "4", "5", "6", "7"] },
        };
      return this.state(hvacStateKeys[key]);
    }
    return this._hass?.states[this.id(domain, key)] || null;
  }
  hvacReadout(key, label, icon, css = "") {
    const entity = this.hvacEntity("switch", hvacSwitches[key]);
    return this.visualReadout(
      key,
      label,
      icon,
      css,
      entity && this.cfg.remote_controls
        ? { disabled: missing(entity) || flagValue(this.state(key)) === null }
        : null,
    );
  }
  temperatureEdit(side) {
    const key = side + "_temp_setpoint",
      stateKey = side === "driver" ? "DRIVER_TEMP" : "PASS_TEMP";
    const entity = this.hvacEntity("number", key),
      state = this.state(stateKey),
      reported = numeric(state);
    this.temperatureDrafts ??= {};
    let draft = this.temperatureDrafts[side];
    if (
      !entity ||
      (draft != null && reported !== null && Math.abs(draft - reported) < 1e-5)
    ) {
      delete this.temperatureDrafts[side];
      draft = null;
    }
    return {
      side,
      key,
      stateKey,
      entity,
      reported,
      draft,
      value: draft ?? reported,
      unit:
        entity?.attributes?.unit_of_measurement ||
        state?.attributes?.unit_of_measurement ||
        "",
      pending: this.comfortPending?.has(stateKey),
    };
  }
  temperatureControl(side) {
    const label = side === "driver" ? "Driver" : "Passenger";
    const { stateKey, entity, value, draft, reported, unit, pending } =
      this.temperatureEdit(side);
    if (!this.cfg.remote_controls)
      return this.visualReadout(
        stateKey,
        "Climate setpoint",
        "temperature",
        "zone-setpoint",
      );
    const { min, max, step } = entity?.attributes || {};
    const disabled =
      !entity ||
      missing(entity) ||
      this.busy ||
      pending ||
      value === null ||
      ![min, max, step].every(Number.isFinite) ||
      step <= 0;
    const readout = this.visualReadout(
      stateKey,
      "Climate setpoint",
      "temperature",
      "zone-setpoint",
    );
    return `<div class="temperature-control ${!entity ? "is-readonly" : ""} ${draft != null ? "has-draft" : ""} ${reported === null ? "is-unknown" : ""}" role="group" aria-label="${label} temperature">
      <span class="temperature-label">Climate setpoint</span><div class="temperature-adjust">
      <button data-temperature-side="${side}" data-temperature-step="-1" data-control="${side}-temperature-decrease" aria-label="Decrease ${side} temperature" ${disabled || value <= min ? "disabled" : ""}><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="M3 8h10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button>
      ${draft == null || pending ? readout : readout.replace(/<strong>.*?<\/strong>/, `<strong>${esc(new Intl.NumberFormat(this._hass?.locale?.language, { maximumFractionDigits: 2 }).format(value))} ${esc(unit)}</strong>`)}
      <button data-temperature-side="${side}" data-temperature-step="1" data-control="${side}-temperature-increase" aria-label="Increase ${side} temperature" ${disabled || value >= max ? "disabled" : ""}><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="M3 8h10M8 3v10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button></div></div>`;
  }
  temperatureChanges() {
    return ["driver", "passenger"]
      .map((side) => this.temperatureEdit(side))
      .filter((edit) => edit.draft != null && edit.entity);
  }
  temperatureApplyControl() {
    if (!this.cfg.remote_controls) return "";
    const changes = this.temperatureChanges();
    const label =
      changes.length === 1
        ? "Set " +
          new Intl.NumberFormat(this._hass?.locale?.language, {
            maximumFractionDigits: 2,
          }).format(changes[0].value) +
          " " +
          changes[0].unit
        : "Set temperatures";
    const disabled =
      this.busy ||
      this.approvalPending ||
      changes.some((edit) => edit.pending || missing(edit.entity));
    return `<div class="shared-temperature-apply">${changes.length ? `<button class="temperature-apply" data-temperature-apply data-control="temperature-apply" aria-label="${esc(label)}" ${disabled ? "disabled" : ""}>Set</button>` : ""}</div>`;
  }
  async applyTemperatureChanges() {
    const generation = this.generation,
      device = this.device;
    for (const edit of this.temperatureChanges()) {
      if (generation !== this.generation || device !== this.device) return;
      const current = this.temperatureEdit(edit.side);
      if (current.draft == null) continue;
      const sent = await this.command(
        "number",
        edit.key,
        "Set " +
          edit.side +
          " temperature to " +
          current.value +
          " " +
          current.unit,
        "set_value",
        { value: current.value },
      );
      if (!sent || generation !== this.generation || device !== this.device)
        return;
      delete this.temperatureDrafts[edit.side];
    }
    this.render();
  }
  fanControl() {
    const entity = this.hvacEntity("select", "climate_fan_speed");
    if (!entity || !this.cfg.remote_controls)
      return this.visualReadout("FAN_SPEED", "Fan speed", "fan");
    const options = entity.attributes?.options || [],
      value = this.state("FAN_SPEED")?.state;
    const pending = this.comfortPending?.has("FAN_SPEED");
    return `<label class="fan-control icon-picker ${options.includes(value) && Number(value) > 0 ? "is-active" : ""} ${pending ? "is-pending" : ""}" ${pending ? 'aria-busy="true"' : ""}>
      <select data-hvac-fan data-control="fan-speed" aria-label="Fan speed" ${missing(entity) || !options.length || pending || this.busy ? "disabled" : ""}>
      ${!options.includes(value) ? '<option value="" selected disabled>Unknown</option>' : ""}
      ${options.map((option) => `<option ${option === value ? "selected" : ""} value="${esc(option)}">${esc(option)}</option>`).join("")}</select>
      <span class="picker-icon">${controlIcon("fan")}</span><span class="fan-description">Fan speed</span><strong class="fan-speed-badge" aria-hidden="true">${esc(options.includes(value) ? value : "—")}</strong>${pending ? '<span class="sr-only" role="status">Setting fan…</span>' : ""}</label>`;
  }
  seatControl(stateKey, label, scope = "quick") {
    const entityKey = stateKey.toLowerCase();
    if (
      !this.cfg.remote_controls ||
      (!this.cfg.demo && !this.id("select", entityKey))
    )
      return "";
    const options = this.cfg.demo
      ? ["Off", "Low", "Medium", "High"]
      : this._hass?.states[this.id("select", entityKey)]?.attributes?.options ||
        [];
    const value = this.value(stateKey),
      level = { Off: 0, Low: 1, Medium: 2, High: 3 }[value];
    const pending = this.comfortPending?.get(stateKey);
    const disabled =
      this.busy ||
      pending ||
      !options.length ||
      !this.controlAvailable("select", entityKey);
    const side = entityKey.slice("seat_heat_".length).replaceAll("_", "-");
    return `<label class="seat-selector ${scope === "panel" ? "visual-readout seat-readout" : "quick-action"} ${level > 0 ? "is-active" : ""} ${pending ? "is-pending" : ""}" data-seat-control="${esc(stateKey)}" ${pending ? 'aria-busy="true"' : ""}>
      <select data-seat-select="${esc(stateKey)}" data-control="${scope === "panel" ? "panel-" : ""}${side}-seat" aria-label="${esc(label)} heat" ${disabled ? "disabled" : ""}>
      ${!options.includes(value) ? '<option value="" selected disabled>Unknown</option>' : ""}
      ${options.map((option) => `<option value="${esc(option)}" ${option === value ? "selected" : ""}>${esc(option)}</option>`).join("")}</select>
      ${controlIcon("seat", level)}<span class="seat-label">${esc(label)}</span>${pending ? '<span class="sr-only" role="status">Setting seat heat…</span>' : ""}</label>`;
  }
  climate() {
    const seat = (key, label, setpoint) => {
      const value = this.value(key),
        level = { Off: 0, Low: 1, Medium: 2, High: 3 }[value];
      return `<div class="seat ${level > 0 ? "heated" : ""}" data-seat="${key}">${this.seatControl(key, label, "panel") || this.visualReadout(key, label, "seat", "seat-readout")}${setpoint ? this.temperatureControl(setpoint === "DRIVER_TEMP" ? "driver" : "passenger") : ""}</div>`;
    };
    const driver = seat("SEAT_HEAT_DRIVER", "Driver", "DRIVER_TEMP"),
      passenger = seat("SEAT_HEAT_PASSENGER", "Passenger", "PASS_TEMP");
    return `<div class="climate-visual"><div class="climate-temperatures">${this.visualReadout("OUTDOOR_TEMP", "Outside temperature", "outside")}${this.climateCommandControls("panel")}</div><div class="cabin" aria-label="${this.cfg.steering === "lhd" ? "Left" : "Right"}-hand drive cabin"><div class="windscreen-readout">${this.hvacReadout("FRONT_DEFROST", "Max defrost", "frontDefrost")}</div><div class="steering-position">${this.hvacReadout("STEERING_WHEEL_HEAT", "Steering heat", "steering")}</div><div class="cabin-front">${this.cfg.steering === "lhd" ? driver + passenger : passenger + driver}${this.temperatureApplyControl()}</div><div class="cabin-airflow">${this.fanControl()}<div class="cabin-temperature">${this.visualReadout("CABIN_TEMP", "Cabin temp", "temperature")}</div>${this.hvacReadout("RECIRCULATION", "Recirculation", "recirculation")}<div class="climate-systems">${this.hvacReadout("AC_STATE", "A/C", "snowflake")}${this.hvacReadout("AC_AUTO", "Automatic", "auto")}${this.hvacReadout("SYNC_ON", "Sync", "sync")}</div></div><div class="cabin-rear">${seat("SEAT_HEAT_REAR_LEFT", "Rear left")}${seat("SEAT_HEAT_REAR_RIGHT", "Rear right")}</div><div class="rear-window-readout">${this.visualReadout("REAR_DEFROST", "Rear defrost", "rearDefrost")}</div></div>${!missing(this.state("AMBIENT_TEMP")) ? this.visualReadout("AMBIENT_TEMP", "Ambient", "temperature") : ""}</div>`;
  }
  orderStorageKey() {
    return (
      "ocean-control-centre:card-order:" +
      JSON.stringify([
        window.location?.pathname || "",
        this.cfg.device_id || "automatic",
        this.cfg.name || "",
        this.cfg.card_order,
      ])
    );
  }
  visibleCardOrder() {
    return cardOrder(this.localCardOrder || this.cfg.card_order).filter(
      (key) => key !== "location" || this.cfg.show_location,
    );
  }
  cardOrderControls(key) {
    const order = this.visibleCardOrder(),
      index = order.indexOf(key);
    const title = key[0].toUpperCase() + key.slice(1);
    return `<div class="card-order-controls" role="group" aria-label="Reorder ${title}"><button type="button" data-move-card="${key}" data-direction="-1" aria-label="Move ${title} card up" title="Move card up" ${index === 0 ? "disabled" : ""}>↑</button><button type="button" data-move-card="${key}" data-direction="1" aria-label="Move ${title} card down" title="Move card down" ${index === order.length - 1 ? "disabled" : ""}>↓</button></div>`;
  }
  moveCard(key, direction) {
    const order = this.visibleCardOrder(),
      from = order.indexOf(key),
      to = from + direction;
    if (
      from < 0 ||
      ![-1, 1].includes(direction) ||
      to < 0 ||
      to >= order.length
    )
      return;
    [order[from], order[to]] = [order[to], order[from]];
    this.localCardOrder = cardOrder(order);
    try {
      localStorage.setItem(
        this.orderStorageKey(),
        JSON.stringify(this.localCardOrder),
      );
    } catch {}
    this.render();
    const moved = this.shadowRoot.getElementById("ocean-section-" + key);
    moved?.focus({ preventScroll: true });
    moved?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }
  summaryStatuses() {
    const lock = flagValue(this.state("LOCK_STATUS"));
    const climate = flagValue(this.state("CLIMATE_ON"));
    const locationState = this.state("device_location");
    const presence =
      missing(locationState) || String(locationState.state).trim() === ""
        ? "Unknown"
        : locationState.state === "home"
          ? "Home"
          : "Away";
    const sleep = String(this.value("CAR_ASLEEP")).toLowerCase();
    const charge = String(this.value("CHARGING")).toLowerCase();
    const charging = ["charging", "ac_charging", "dc_charging"].includes(
      charge,
    );
    const badge = (key, icon, label, title, target, tone = "") =>
      `<button class="summary-status ${tone} ${key === "security" && this.lockPending ? "is-pending" : ""}" ${key === "security" && this.lockPending ? 'aria-busy="true"' : ""} data-nav="${target}" data-control="nav-${key}" aria-label="${title}" title="${esc(key === "climate" ? "Climate " + label : label)}">${controlIcon(icon)}<span>${esc(label)}</span></button>`;
    return (
      badge(
        "security",
        lock === null ? "unknown" : lock ? "unlock" : "lock",
        this.lockPending
          ? this.lockPending.expected
            ? "Unlocking…"
            : "Locking…"
          : lock === null
            ? "Unknown"
            : lock
              ? "Unlocked"
              : "Locked",
        "View lock and door security details",
        "security",
        lock === null ? "" : lock ? "is-alert" : "is-secure",
      ) +
      badge(
        "sleep",
        sleep === "asleep" ? "sleep" : sleep === "awake" ? "awake" : "unknown",
        sleep === "asleep" ? "Asleep" : sleep === "awake" ? "Awake" : "Unknown",
        "View vehicle sleep and diagnostic details",
        "diagnostics",
      ) +
      badge(
        "charging",
        charge === "—" ? "unknown" : "charging",
        charging
          ? charge.startsWith("ac_")
            ? "AC"
            : charge.startsWith("dc_")
              ? "DC"
              : "Charging"
          : charge === "—"
            ? "Unknown"
            : charge.replaceAll("_", " "),
        "View charging details",
        "energy",
        charging ? "is-active" : "",
      ) +
      badge(
        "location",
        presence === "Home" ? "home" : presence === "Away" ? "away" : "unknown",
        presence,
        "View vehicle location",
        "location",
        presence === "Home" ? "is-secure" : "",
      ) +
      badge(
        "climate",
        climate === null ? "unknown" : "fan",
        climate === null ? "Unknown" : climate ? "On" : "Off",
        "View climate details",
        "climate",
        climate === 1 ? "is-active" : "",
      )
    );
  }
  security() {
    const door = (key, label) =>
      this.visualReadout(
        key,
        label,
        flagValue(this.state(key)) === null
          ? "unknown"
          : flagValue(this.state(key)) === 1
            ? "doorOpen"
            : "door",
        "door-readout",
      );
    return `<div class="security-visual"><div class="security-lock">${this.visualReadout("LOCK_STATUS", "Vehicle locks", flagValue(this.state("LOCK_STATUS")) === null ? "unknown" : flagValue(this.state("LOCK_STATUS")) === 1 ? "unlock" : "lock")}</div><div class="security-diagram"><div class="door-side">${door("DOOR_FL_OPEN", "Front left")}${door("DOOR_RL_OPEN", "Rear left")}</div><div class="security-car"><img class="security-model" src="${this.twin?.topSnapshot || new URL("./ocean-top.png", import.meta.url).href}" alt="Static top-down Fisker Ocean model; opening status is shown by the surrounding indicators" /></div><div class="door-side">${door("DOOR_FR_OPEN", "Front right")}${door("DOOR_RR_OPEN", "Rear right")}</div></div><div class="security-boot">${this.visualReadout("TRUNK_OPEN", bootName(this), flagValue(this.state("TRUNK_OPEN")) === null ? "unknown" : flagValue(this.state("TRUNK_OPEN")) === 1 ? "boot" : "bootClosed")}</div><p class="visual-caption">Grey indicates unknown status.</p></div>`;
  }
  location() {
    if (this.cfg.demo)
      return { valid: true, lat: 0, lon: 0, time: Date.now(), demo: true };
    const s = this.state("device_location"),
      a = s?.attributes || {};
    const lat = a.latitude,
      lon = a.longitude;
    const valid =
      !missing(s) &&
      typeof lat === "number" &&
      typeof lon === "number" &&
      Number.isFinite(lat) &&
      Number.isFinite(lon) &&
      Math.abs(lat) <= 90 &&
      Math.abs(lon) <= 180;
    // Entity last_updated is not a GPS capture time. Never claim a fresh fix without last_captured.
    let stamp = a.last_captured;
    if (typeof stamp === "number") stamp = stamp < 1e12 ? stamp * 1000 : stamp;
    const time = stamp == null ? NaN : new Date(stamp).getTime();
    return { valid, lat, lon, time };
  }
  vehicleName() {
    const device = this.devices.find((d) => d.id === this.device);
    return this.cfg.name || device?.name_by_user || device?.name || "Ocean";
  }
  mapStorageKey() {
    return (
      "ocean-control-centre:map:" +
      JSON.stringify([
        window.location?.pathname || "",
        this.device || this.cfg.device_id || "automatic",
      ])
    );
  }
  mapEnabled() {
    try {
      return (
        this.mapAllowed || localStorage.getItem(this.mapStorageKey()) === "true"
      );
    } catch {
      return this.mapAllowed;
    }
  }
  openSettings() {
    // Use HA's own editor and save flow rather than writing dashboard storage.
    let node = this,
      view,
      cardConfig;
    while (node) {
      if (!cardConfig && node.localName === "hui-card")
        cardConfig = node.config;
      if (node.localName === "hui-view") {
        view = node;
        break;
      }
      node = node.parentElement || node.getRootNode?.().host;
    }
    if (
      view?.lovelace &&
      this._hass?.user?.is_admin &&
      view.lovelace.mode === "storage"
    ) {
      const root = view.lovelace.config;
      const matches = [],
        exact = [];
      const visit = (value, path) => {
        if (!value || typeof value !== "object") return;
        if (value === cardConfig) exact.push(path);
        if (
          value.type === "custom:ocean-control-centre" &&
          JSON.stringify(value) === JSON.stringify(this.rawConfig)
        )
          matches.push(path);
        for (const [key, child] of Object.entries(value)) {
          if (child && typeof child === "object")
            visit(child, [...path, Array.isArray(value) ? Number(key) : key]);
        }
      };
      visit(root.views[view.index], ["views", view.index]);
      const paths = exact.length ? exact : matches;
      if (paths.length === 1) {
        this.dispatchEvent(
          new CustomEvent("ll-edit-card", {
            detail: { path: paths[0] },
            bubbles: true,
            composed: true,
          }),
        );
        return;
      }
      view.lovelace.setEditMode(true);
    }
    this.notice =
      "Open Edit dashboard, then edit this card to change settings. An administrator and an editable dashboard are required.";
    this.render();
  }
  syncMasonry() {
    this.masonryObserver?.disconnect();
    const cards = [...this.shadowRoot.querySelectorAll(".grid > .section")];
    const fit = () =>
      cards.forEach((card) => {
        card.style.gridRowEnd =
          "span " + Math.ceil(card.getBoundingClientRect().height + 16);
      });
    fit();
    this.masonryObserver = new ResizeObserver(fit);
    cards.forEach((card) => this.masonryObserver.observe(card));
  }
  async syncMap() {
    const host = this.shadowRoot.querySelector(".map-host");
    if (!host) return;
    if (this.cfg.demo) {
      host.innerHTML =
        '<svg class="demo-map" viewBox="0 0 600 210" role="img" aria-label="Illustrative synthetic map; no real vehicle location"><rect width="600" height="210" fill="#203943"/><path d="M0 170Q150 40 300 155T600 130" fill="none" stroke="#365b65" stroke-width="65"/><g stroke="#6e8992" stroke-width="8" fill="none"><path d="M0 20L600 180 M80 0L160 210 M400 0L360 210 M0 110L600 60"/></g><circle cx="300" cy="105" r="25" fill="#64debe" opacity=".18"/><circle cx="300" cy="105" r="9" fill="#64debe" stroke="white" stroke-width="3"/><text x="300" y="158" text-anchor="middle" fill="white" font-size="13">SYNTHETIC LOCATION</text></svg>';
      return;
    }
    if (!this.mapEnabled() || !this.location().valid) return;
    const token = this.generation,
      device = this.device;
    try {
      if (!this.mapCard) {
        const helpers = await window.loadCardHelpers();
        if (token !== this.generation || device !== this.device) return;
        this.mapCard = helpers.createCardElement({
          type: "map",
          entities: [
            {
              entity: this.id("device_tracker", "device_location"),
              name: "🚗 " + this.vehicleName(),
              label_mode: "name",
            },
          ],
          hours_to_show: 0,
          default_zoom: 14,
        });
      }
      this.mapCard.hass = this._hass;
      if (this.mapCard.parentNode !== host) host.replaceChildren(this.mapCard);
    } catch (e) {
      host.textContent =
        "Map unavailable in this Home Assistant view. Open the location entity for details.";
    }
  }
  controlAvailable(domain, key) {
    if (this.cfg.demo) return true;
    const id = this.id(domain, key),
      state = this._hass?.states[id];
    return (
      !!id &&
      !!state &&
      state.state !== "unavailable" &&
      (domain !== "switch" || !missing(state))
    );
  }
  climateDuration(options) {
    const key =
      "ocean-climate-duration:" +
      confirmationKey(this.cfg, this._hass) +
      ":" +
      (this.device || "demo");
    let saved = this.climateDurations?.get(key);
    try {
      saved ??= localStorage.getItem(key);
    } catch {}
    return options.includes(saved)
      ? saved
      : options.includes("15 min")
        ? "15 min"
        : options[0];
  }
  rememberClimateDuration(duration) {
    const key =
      "ocean-climate-duration:" +
      confirmationKey(this.cfg, this._hass) +
      ":" +
      (this.device || "demo");
    this.climateDurations ??= new Map();
    this.climateDurations.set(key, duration);
    try {
      localStorage.setItem(key, duration);
    } catch {}
  }
  climateCommandControls(scope = "quick") {
    if (
      !this.cfg.remote_controls ||
      (!this.cfg.demo && !this.id("select", "cabin_climate"))
    )
      return scope === "panel"
        ? this.visualReadout("CLIMATE_ON", "Climate", "power")
        : "";
    const options = this.cfg.demo
      ? ["5 min", "15 min", "30 min", "60 min", "90 min", "120 min"]
      : (
          this._hass?.states[this.id("select", "cabin_climate")]?.attributes
            ?.options || []
        ).filter((option) => !["Off", "On"].includes(option));
    const duration = this.climateDuration(options),
      climate = flagValue(this.state("CLIMATE_ON"));
    const ordered = duration
      ? [duration, ...options.filter((option) => option !== duration)]
      : options;
    const pending = this.comfortPending?.get("CLIMATE_ON");
    const disabled =
      this.busy || pending || !this.controlAvailable("select", "cabin_climate");
    const control = scope === "quick" ? "climate" : "climate-panel";
    const css = `${scope === "panel" ? "visual-readout" : "quick-action"} climate-toggle ${climate === 1 ? "is-active" : ""} ${pending ? "is-pending" : ""}`;
    const content = `${controlIcon("power")}<span class="${scope === "panel" ? "readout-copy" : "action-label"}"><span>Climate</span><strong>${esc(pending?.label || (climate === null ? "Unknown" : climate ? "On" : "Off"))}</strong></span>`;
    const tag = climate === 1 ? "button" : "label";
    const action =
      climate === 1
        ? `data-key="${climateOptionPrefix}Off" data-control="${control}" data-label="Stop climate" aria-label="${esc(pending?.label || "Stop climate")}" ${disabled ? "disabled" : ""}`
        : "";
    const picker =
      climate === 1
        ? ""
        : `<select data-climate-start data-control="${control}" id="${scope}-climate-start" aria-label="Start climate" ${disabled || !ordered.length ? "disabled" : ""}><option value="" selected disabled>Choose climate duration</option>${climate === null ? '<option value="Off">Stop climate</option>' : ""}${ordered.map((option) => `<option value="${esc(option)}">${esc(option + (option === duration ? " (last used)" : ""))}</option>`).join("")}</select>`;
    const html = `<${tag} class="${css}" ${action} ${pending ? 'aria-busy="true"' : ""}>${picker}${content}</${tag}>`;
    return scope === "quick"
      ? `<div class="climate-command">${html}</div>`
      : html;
  }
  quickControls() {
    if (!this.cfg.remote_controls) return "";
    const button = (
      key,
      label,
      active = false,
      extra = "",
      domain = "button",
    ) => {
      const target = commandTarget(domain, key);
      if (!this.cfg.demo && !this.id(target.domain, target.key)) return "";
      const lockState = key.startsWith("doors_")
        ? flagValue(this.state("LOCK_STATUS"))
        : null;
      const lockTone = key.startsWith("doors_")
        ? lockState === 0
          ? "is-locked"
          : lockState === 1
            ? "is-unlocked"
            : ""
        : "";
      const iconKey = key.startsWith("doors_")
        ? lockState === null
          ? "unknown"
          : lockState === 0
            ? "doors_lock"
            : "doors_unlock"
        : key;
      const pending = key.startsWith("doors_")
        ? this.lockPending
        : key === "trunk_activate"
          ? this.bootPending
          : this.comfortPending?.get(
              comfortTarget(key, extra === "on" ? "turn_on" : "turn_off")
                ?.stateKey,
            );
      const shownLabel = pending
        ? pending.label ||
          (key === "trunk_activate"
            ? pending.expected === null
              ? "Activating…"
              : pending.expected
                ? "Opening…"
                : "Closing…"
            : pending.expected
              ? "Unlocking…"
              : "Locking…")
        : label;
      return `<button class="quick-action ${active ? "is-active" : ""} ${lockTone} ${pending ? "is-pending" : ""}" ${pending ? 'aria-busy="true"' : ""} ${domain === "switch" ? 'data-steer="' + extra + '"' : 'data-key="' + esc(key) + '"'} data-control="${key.startsWith("cabin_") ? "climate" : key.startsWith("doors_") ? "locks" : key}" data-label="${esc(label)}" aria-label="${esc(shownLabel)}" ${this.busy || pending || !this.controlAvailable(target.domain, target.key) ? "disabled" : ""}>${controlIcon(iconKey)}<span class="action-label">${key === "steering_wheel_heat" ? "Steering wheel" : esc(shownLabel)}</span>${key === "steering_wheel_heat" ? `<span class="seat-status"><strong>${pending?.label || (flagValue(this.state("STEERING_WHEEL_HEAT")) === null ? "Unknown" : active ? "On" : "Off")}</strong></span>` : ""}</button>`;
    };
    const lock = flagValue(this.state("LOCK_STATUS"));
    const pair = (state, onKey, offKey, onLabel, offLabel) => {
      if (state === null) {
        if (onKey === "doors_lock" && this.lockPending)
          return this.lockPending.expected === 1
            ? button(offKey, offLabel)
            : button(onKey, onLabel);
        return button(onKey, onLabel) + button(offKey, offLabel);
      }
      return state === 1
        ? button(offKey, offLabel, true)
        : button(onKey, onLabel);
    };
    const climateControls =
      OceanControlCentre.prototype.climateCommandControls.call(this, "quick");
    const primary =
      pair(
        lock === null ? null : 1 - lock,
        "doors_lock",
        "doors_unlock",
        "Lock",
        "Unlock",
      ) +
      button(
        "trunk_activate",
        flagValue(this.state("TRUNK_OPEN")) === 1
          ? "Close " + bootName(this).toLowerCase()
          : flagValue(this.state("TRUNK_OPEN")) === 0
            ? "Open " + bootName(this).toLowerCase()
            : "Activate " + bootName(this).toLowerCase(),
        flagValue(this.state("TRUNK_OPEN")) === 1,
      );
    const seat = (side, label, stateKey) =>
      OceanControlCentre.prototype.seatControl.call(
        this,
        stateKey,
        label,
        "quick",
      );
    const steering = flagValue(this.state("STEERING_WHEEL_HEAT"));
    const frontLeft =
      this.cfg.steering === "lhd"
        ? ["driver", "Driver seat", "SEAT_HEAT_DRIVER"]
        : ["passenger", "Passenger seat", "SEAT_HEAT_PASSENGER"];
    const frontRight =
      this.cfg.steering === "lhd"
        ? ["passenger", "Passenger seat", "SEAT_HEAT_PASSENGER"]
        : ["driver", "Driver seat", "SEAT_HEAT_DRIVER"];
    const heat =
      `<div class="seat-controls"><div class="front-left">${seat(...frontLeft)}</div><div class="front-right">${seat(...frontRight)}</div><div class="rear-left">${seat("rear_left", "Rear left", "SEAT_HEAT_REAR_LEFT")}</div><div class="rear-right">${seat("rear_right", "Rear right", "SEAT_HEAT_REAR_RIGHT")}</div><div class="wheel-control">` +
      button(
        "steering_wheel_heat",
        steering === 1
          ? "Steering heat · turn off"
          : steering === 0
            ? "Steering heat · turn on"
            : "Steering heat · state unknown",
        steering === 1,
        steering === 1 ? "off" : "on",
        "switch",
      ) +
      "</div></div>";
    return `<section class="quick-controls" aria-label="Vehicle controls"><div class="command-groups"><section class="comfort-controls" aria-label="Climate and heating controls"><h4>Climate &amp; heating</h4>${climateControls}${heat}</section><section class="access-controls" aria-label="Vehicle access controls"><h4>Vehicle access</h4><div class="controls vehicle-actions">${primary}</div></section></div><small class="controls-note">${this.cfg.demo ? "Demo commands are simulated." : confirmationsEnabled(this.cfg, this._hass) ? "Vehicle commands require confirmation." : "Command confirmations are off. Restore in Card settings."}</small></section>`;
  }
  updateContent(html) {
    const template = document.createElement("template");
    template.innerHTML = html;
    const key = (node) =>
      node.nodeType === 1
        ? node.id ||
          (node.classList.contains("map-host")
            ? "map-host"
            : node.classList.contains("twin-slot")
              ? "twin-slot"
              : null)
        : null;
    const patch = (parent, fresh) => {
      let cursor = parent.firstChild;
      for (const next of [...fresh.childNodes]) {
        const id = key(next);
        let current = id
          ? [...parent.childNodes].find((n) => key(n) === id)
          : cursor;
        if (
          !current ||
          key(current) !== id ||
          current.nodeType !== next.nodeType ||
          current.nodeName !== next.nodeName
        ) {
          current = next.cloneNode(true);
          parent.insertBefore(current, cursor);
        } else {
          if (current !== cursor) parent.insertBefore(current, cursor);
          if (current.nodeType === 3) {
            if (current.data !== next.data) current.data = next.data;
          } else if (current.nodeType === 1) {
            for (const attr of [...current.attributes]) {
              // Retain measured row spans so an update cannot collapse the
              // dashboard's height and clamp its scroll position to the top.
              if (
                !next.hasAttribute(attr.name) &&
                !(
                  attr.name === "style" && current.classList.contains("section")
                )
              )
                current.removeAttribute(attr.name);
            }
            for (const attr of next.attributes)
              if (current.getAttribute(attr.name) !== attr.value)
                current.setAttribute(attr.name, attr.value);
            // Native maps and the 3D renderer own these live DOM subtrees.
            if (
              !current.classList.contains("twin-slot") &&
              !(current.classList.contains("map-host") && !this.cfg.demo)
            )
              patch(current, next);
          }
        }
        cursor = current.nextSibling;
      }
      while (cursor) {
        const next = cursor.nextSibling;
        cursor.remove();
        cursor = next;
      }
    };
    patch(this.shadowRoot, template.content);
  }
  listen(element, type, handler) {
    // Reused controls get one current handler, never accumulating listeners.
    if (element) element["on" + type] = handler;
  }
  render() {
    if (!this.cfg) return;
    // Reattach the existing canvas rather than creating another renderer for each HA state update.
    const focused = this.shadowRoot.activeElement;
    const focusKey = focused?.dataset?.control || focused?.dataset?.key;
    const focusId = focused?.id;
    this.syncLockRequest();
    this.syncBootRequest();
    this.syncComfortRequests?.();
    const percent = numeric(this.state("SOC"));
    const name = this.cfg.demo
      ? "Demo Ocean"
      : this.devices.find((d) => d.id === this.device)?.name_by_user ||
        this.devices.find((d) => d.id === this.device)?.name ||
        "Your Ocean";
    const fields = (items) =>
      items
        .map(([k, l]) => {
          const id = this.state(k)?.entity_id;
          return (
            '<div class="metric"><span>' +
            esc(l) +
            "</span>" +
            (id
              ? '<button class="detail" data-detail="' +
                esc(id) +
                '" aria-label="' +
                esc(l) +
                ": " +
                esc(this.value(k)) +
                '">' +
                esc(this.value(k)) +
                "</button>"
              : "<strong>" + esc(this.value(k)) + "</strong>") +
            (this.state(k)?.attributes?.last_known
              ? "<small>Last known</small>"
              : "") +
            "</div>"
          );
        })
        .join("");
    const selector =
      !this.cfg.demo && this.devices.length > 1
        ? '<label>Vehicle <select id="vehicle"><option value="">Select vehicle</option>' +
          this.devices
            .map(
              (d) =>
                '<option value="' +
                esc(d.id) +
                '" ' +
                (d.id === this.device ? "selected" : "") +
                ">" +
                esc(d.name_by_user || d.name || "Ocean") +
                "</option>",
            )
            .join("") +
          "</select></label>"
        : "";
    const loc = this.location(),
      stale = !Number.isFinite(loc.time) || Date.now() - loc.time > 1800000;
    const locationMarkup =
      '<section class="section location" id="ocean-section-location" tabindex="-1" aria-label="Location"><div class="section-heading"><h3>Location</h3><span class="pill">' +
      (loc.demo
        ? "Demo"
        : !loc.valid
          ? "Unavailable"
          : stale
            ? "Stale / age unknown"
            : "Recent fix") +
      "</span></div>" +
      (loc.valid
        ? '<div class="map-host"></div>' +
          (loc.demo
            ? ""
            : this.mapEnabled()
              ? ""
              : '<p>Display the vehicle on Home Assistant’s map. Map tiles use Home Assistant’s configured provider.</p><button id="load-map">Show vehicle map</button>') +
          '<p class="muted">' +
          (loc.demo
            ? "Illustrative map · synthetic position"
            : Number.isFinite(loc.time)
              ? "Position captured " + esc(new Date(loc.time).toLocaleString())
              : "Position capture time unavailable") +
          "</p>"
        : '<p class="muted">No available GPS position. An unavailable tracker is never shown as a current location.</p>') +
      this.cardOrderControls("location") +
      "</section>";
    const last = this.value("last_update");
    const captured = Date.parse(this.state("last_update")?.state);
    const age = Number.isFinite(captured)
      ? Math.max(0, Math.floor((Date.now() - captured) / 60000))
      : null;
    const freshness = this.cfg.demo
      ? "Synthetic telemetry"
      : age === null
        ? "Telemetry age unknown"
        : age > 30
          ? "Stale telemetry · " + age + " min old"
          : age + " min since update";
    const content =
      "<style>" +
      styles +
      '</style><ha-card><header><div><div class="eyebrow">OCEAN PULSE / CONTROL CENTRE</div><h2>' +
      esc(name) +
      '</h2></div><div class="header-tools"><button class="pill" data-nav="diagnostics" data-control="nav-connectivity" aria-label="View connectivity and diagnostics">' +
      (this.cfg.demo
        ? "DEMO · NO CONNECTION"
        : esc(this.value("SCU_CONNECTED")) + " · SCU") +
      '</button><slot name="settings"><button class="settings-cog" id="card-settings" aria-label="Card settings" title="Card settings"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m9 3-.6 2.2-2 .9-2-.6L2 9l1.6 1.6v2.3L2 14.5 4.4 18l2-.6 2 .9L9 21h4l.6-2.7 2-.9 2 .6 2.4-3.5-1.6-1.6v-2.3L20 9l-2.4-3.5-2 .6-2-.9L13 3Z"/><circle cx="11" cy="12" r="3"/></svg></button></slot></div></header>' +
      selector +
      this.quickControls() +
      '<p role="status" aria-live="polite">' +
      esc(this.notice) +
      "</p>" +
      '<div class="hero"><div class="vehicle-stage">' +
      (this.cfg.enable_3d
        ? '<div class="twin-slot"><div class="fallback">' +
          this.car() +
          "</div></div>"
        : this.car()) +
      '<div class="stage-caption">' +
      (this.cfg.enable_3d
        ? "Drag to explore · pinch to zoom"
        : "Vehicle status schematic") +
      '</div></div><div class="overview"><div class="eyebrow">BATTERY</div><div class="battery-summary"><button class="soc summary-link" data-nav="energy" data-control="nav-battery" aria-label="View battery and charging details">' +
      esc(this.value("SOC")) +
      '</button><div class="summary-statuses">' +
      this.summaryStatuses() +
      '</div></div><div class="bar" role="meter" aria-label="Battery charge" aria-valuemin="0" aria-valuemax="100" ' +
      (percent === null
        ? 'aria-valuetext="Unavailable"'
        : 'aria-valuenow="' + Math.max(0, Math.min(100, percent)) + '"') +
      '><i style="width:' +
      Math.max(0, Math.min(100, percent ?? 0)) +
      '%"></i></div><h3><button class="summary-link" data-nav="energy" data-control="nav-range" aria-label="View range and energy details">' +
      esc(this.value("RANGE")) +
      " <span>range</span></button></h3><small>Last telemetry · " +
      esc(last) +
      '</small><p class="freshness">' +
      esc(freshness) +
      '</p></div></div><p class="legend">Openings are illustrative. Green closed · coral open · grey unknown. Unknown telemetry does not confirm vehicle security. 3D retains the last known opening pose.</p>' +
      '<div class="grid">' +
      this.visibleCardOrder()
        .map((key) => {
          if (key === "location")
            return this.cfg.show_location ? locationMarkup : "";
          const title = Object.keys(sections).find(
              (t) => t.toLowerCase() === key,
            ),
            items = sections[title];
          return (
            '<section class="section ' +
            title.toLowerCase() +
            '" id="ocean-section-' +
            title.toLowerCase() +
            '" tabindex="-1" aria-label="' +
            title +
            '"><div class="section-heading"><h3>' +
            title +
            '</h3><span class="section-dot" aria-hidden="true"></span></div>' +
            (title === "Climate"
              ? this.climate()
              : title === "Security"
                ? this.security()
                : title === "Energy"
                  ? ""
                  : '<div class="metrics">' + fields(items) + "</div>") +
            (title === "Energy" && this.cfg.show_history
              ? '<div class="history"><div class="section-heading"><h4>Recorded energy</h4><label class="history-period">Period <select id="history-hours">' +
                [6, 24, 168]
                  .map(
                    (h) =>
                      '<option value="' +
                      h +
                      '" ' +
                      (Number(this.cfg.history_hours) === h ? "selected" : "") +
                      ">" +
                      (h === 168 ? "7 days" : h + " hours") +
                      "</option>",
                  )
                  .join("") +
                "</select></label></div>" +
                historyKeys
                  .map((k, i) =>
                    this.graph(
                      k,
                      [
                        "State of charge",
                        "Charging power",
                        "Discharge power",
                        "Battery energy",
                      ][i],
                    ),
                  )
                  .join("") +
                "<small>Recorded measurements · gaps indicate unavailable data</small></div>"
              : "") +
            (title === "Energy"
              ? '<div class="metrics energy-details">' +
                fields(items) +
                "</div>"
              : "") +
            this.cardOrderControls(key) +
            "</section>"
          );
        })
        .join("") +
      '</div><footer><a href="' +
      new URL("./ASSET-NOTICES.md", import.meta.url).href +
      '" target="_blank" rel="noopener">3D model credits & licences</a><span>Ocean Control Centre · development preview</span></footer></ha-card>';
    this.updateContent(content);
    this.syncMasonry();
    this.listen(this.shadowRoot.querySelector("#card-settings"), "click", () =>
      this.openSettings(),
    );
    if (this.cfg.enable_3d) this.syncTwin();
    if (this.cfg.show_location) this.syncMap();
    this.listen(this.shadowRoot.querySelector("#load-map"), "click", () => {
      this.mapAllowed = true;
      try {
        localStorage.setItem(this.mapStorageKey(), "true");
      } catch {}
      this.render();
    });
    this.listen(
      this.shadowRoot.querySelector("#history-hours"),
      "change",
      (e) => {
        this.cfg.history_hours = Number(e.target.value);
        this.loadHistory(true);
        this.render();
      },
    );
    this.listen(this.shadowRoot.querySelector("#vehicle"), "change", (e) => {
      this.clearLockRequest();
      this.clearBootRequest();
      this.clearComfortRequests();
      this.disposeTwin();
      this.temperatureDrafts = {};
      this.device = e.target.value || null;
      this.history = {};
      this.historyToken++;
      this.historyLoading = false;
      this.historyStamp = 0;
      this.mapAllowed = false;
      this.mapCard = null;
      this.notice = "";
      this.loadHistory();
      this.render();
    });
    this.shadowRoot
      .querySelectorAll("[data-nav]")
      .forEach((button) =>
        button.setAttribute("aria-description", button.textContent.trim()),
      );
    this.shadowRoot.querySelectorAll("[data-nav]").forEach((button) =>
      this.listen(button, "click", () => {
        if (button.dataset.nav === "location" && !this.cfg.show_location) {
          this.cfg.show_location = true;
          this.render();
        }
        const section = this.shadowRoot.getElementById(
          "ocean-section-" + button.dataset.nav,
        );
        if (!section) return;
        section.focus({ preventScroll: true });
        // Direct navigation stays responsive while the 3D renderer is active,
        // and never introduces motion for users who prefer reduced animation.
        const behavior = "auto";
        let parent = section.parentElement,
          container = null;
        while (parent && parent !== document.body) {
          if (
            /auto|scroll/.test(getComputedStyle(parent).overflowY) &&
            parent.scrollHeight > parent.clientHeight
          ) {
            container = parent;
            break;
          }
          parent = parent.parentElement || parent.getRootNode()?.host;
        }
        const top = section.getBoundingClientRect().top;
        if (container)
          container.scrollTo({
            top:
              container.scrollTop +
              top -
              container.getBoundingClientRect().top -
              18,
            behavior,
          });
        else window.scrollTo({ top: window.scrollY + top - 18, behavior });
      }),
    );
    this.shadowRoot
      .querySelectorAll("[data-move-card]")
      .forEach((button) =>
        this.listen(button, "click", () =>
          this.moveCard(
            button.dataset.moveCard,
            Number(button.dataset.direction),
          ),
        ),
      );
    this.shadowRoot.querySelectorAll("[data-detail]").forEach((b) =>
      this.listen(b, "click", () =>
        this.dispatchEvent(
          new CustomEvent("hass-more-info", {
            detail: { entityId: b.dataset.detail },
            bubbles: true,
            composed: true,
          }),
        ),
      ),
    );
    this.shadowRoot
      .querySelectorAll("[data-climate-start]")
      .forEach((select) => {
        select.value = "";
        this.listen(select, "change", (event) => {
          const option = event.target.value;
          select.value = "";
          this.command(
            "button",
            climateOptionPrefix + option,
            option === "Off" ? "Stop climate" : "Start climate · " + option,
            "press",
          );
        });
      });
    this.shadowRoot
      .querySelectorAll("[data-key]")
      .forEach((b) =>
        this.listen(b, "click", () =>
          this.command(
            "button",
            b.dataset.key,
            b.dataset.label || b.textContent,
            "press",
          ),
        ),
      );
    this.shadowRoot
      .querySelectorAll("[data-steer]")
      .forEach((b) =>
        this.listen(b, "click", () =>
          this.command(
            "switch",
            "steering_wheel_heat",
            b.dataset.label || b.textContent,
            "turn_" + b.dataset.steer,
          ),
        ),
      );
    this.shadowRoot.querySelectorAll("[data-seat-select]").forEach((select) => {
      const state = this.state(select.dataset.seatSelect)?.state;
      select.value = [...select.options].some(
        (option) => option.value === state,
      )
        ? state
        : "";
      this.listen(select, "change", (event) => {
        const key = select.dataset.seatSelect.toLowerCase(),
          option = event.target.value;
        select.value = this.state(select.dataset.seatSelect)?.state || "";
        this.command(
          "button",
          seatOptionPrefix + key + ":" + option,
          select.getAttribute("aria-label") + ": " + option,
          "press",
        );
      });
    });
    this.shadowRoot.querySelectorAll("[data-hvac-toggle]").forEach((button) =>
      this.listen(button, "click", () => {
        const key = button.dataset.hvacToggle,
          state = flagValue(this.state(key));
        if (state === null) return;
        this.command(
          "switch",
          hvacSwitches[key],
          button.dataset.commandLabel,
          state ? "turn_off" : "turn_on",
        );
      }),
    );
    this.listen(
      this.shadowRoot.querySelector("[data-hvac-fan]"),
      "change",
      (event) => {
        const option = event.target.value;
        event.target.value = this.state("FAN_SPEED")?.state || "";
        this.command(
          "select",
          "climate_fan_speed",
          "Set fan speed to " + option,
          "select_option",
          { option },
        );
      },
    );
    this.shadowRoot
      .querySelectorAll("[data-temperature-step]")
      .forEach((button) =>
        this.listen(button, "click", () => {
          const side = button.dataset.temperatureSide,
            edit = this.temperatureEdit(side);
          if (!edit.entity || missing(edit.entity) || edit.pending) return;
          const { min, max, step } = edit.entity.attributes || {};
          if (
            edit.value === null ||
            ![min, max, step].every(Number.isFinite) ||
            step <= 0
          )
            return;
          this.temperatureDrafts[side] = Number(
            Math.min(
              max,
              Math.max(
                min,
                edit.value + Number(button.dataset.temperatureStep) * step,
              ),
            ).toFixed(6),
          );
          this.render();
        }),
      );
    this.listen(
      this.shadowRoot.querySelector("[data-temperature-apply]"),
      "click",
      () => this.applyTemperatureChanges(),
    );
    if (focusKey)
      this.shadowRoot
        .querySelector(
          '[data-control="' +
            CSS.escape(focusKey) +
            '"], [data-key="' +
            CSS.escape(focusKey) +
            '"]',
        )
        ?.focus({ preventScroll: true });
    else if (focusId)
      this.shadowRoot.getElementById(focusId)?.focus({ preventScroll: true });
  }
}
if (!customElements.get("ocean-control-centre"))
  customElements.define("ocean-control-centre", OceanControlCentre);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "ocean-control-centre"))
  window.customCards.push({
    type: "ocean-control-centre",
    name: "Ocean Control Centre",
    description: "Fisker Ocean vehicle dashboard",
  });

/* Catalogue data adapted from fisker-ocean-3d-model v3.0.0, CC BY 4.0.
   https://github.com/jdebardi/fisker-ocean-3d-model
   Original model: LagzDesign, https://sketchfab.com/3d-models/fisker-ocean-low-poly-f506bfe876864c04b68bdfc59070739a
   https://creativecommons.org/licenses/by/4.0/ */
const paintOptions = [
  ["Great White", "#e7e8e3"],
  ["Night Drive", "#10151b"],
  ["Blue Planet", "#245c99"],
  ["Big Sur Blue", "#4b627b"],
  ["Silver Lining", "#a5adb6"],
  ["Horizon Gray", "#69747d"],
  ["Mariana", "#202e40"],
  ["Sun Soaked", "#a28368"],
  ["Sea Grass", "#4d5c50"],
  ["Red Planet", "#a51e2c"],
  ["Stealth Green", "#485247"],
  ["Black Pearl", "#121a25"],
  ["Marine Layer", "#d7e0e9"],
  ["Solar Orange", "#d36529"],
];
const wheelOptions = [
  ["22 inch F3a SlipStream", "F3A_22"],
  ["22 inch F3b SlipStream Black", "F3B_22"],
  ["22 inch F5a AirGlider", "F5A_22"],
  ["22 inch F5b AirGlider Black", "F5B_22"],
  ["22 inch F6 Vortex", "F6_22"],
  ["20 inch F7 AeroStealth", "F7_20"],
];
class OceanControlCentreEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.cfg = {};
    this.devices = [];
    this.loading = false;
  }
  setConfig(cfg) {
    this.cfg = { ...defaults, ...cfg };
    this.render();
  }
  set hass(h) {
    this._hass = h;
    if (!this.loading && !this.loaded) this.discover();
  }
  async discover() {
    this.loading = true;
    try {
      const [rows, devices] = await Promise.all([
        this._hass.callWS({ type: "config/entity_registry/list" }),
        this._hass.callWS({ type: "config/device_registry/list" }),
      ]);
      const ids = new Set(
        rows
          .filter((r) => r.platform === "ocean_pulse" && r.device_id)
          .map((r) => r.device_id),
      );
      this.devices = devices.filter((d) => ids.has(d.id));
      this.loaded = true;
    } catch (e) {
      this.error = "Vehicle discovery unavailable; check permissions.";
      this.loaded = true;
    } finally {
      this.loading = false;
      this.render();
    }
  }
  change(key, value) {
    const next = { ...this.cfg, [key]: value };
    if (key === "device_id" && !value) delete next.device_id;
    this.cfg = next;
    if (key === "confirm_commands")
      rememberConfirmations(next, this._hass, value);
    this.dispatchEvent(
      new CustomEvent("config-changed", {
        detail: { config: next },
        bubbles: true,
        composed: true,
      }),
    );
    this.render();
  }
  render() {
    const opts = (items, current) =>
      items
        .map(
          ([name, value]) =>
            '<option value="' +
            esc(value) +
            '" ' +
            (current === value ? "selected" : "") +
            ">" +
            esc(name) +
            "</option>",
        )
        .join("");
    const deviceOptions = [
      ["Automatic / choose on card", ""],
      ...this.devices.map((d) => [d.name_by_user || d.name || "Ocean", d.id]),
    ];
    if (
      this.cfg.device_id &&
      !this.devices.some((d) => d.id === this.cfg.device_id)
    )
      deviceOptions.push(["Previously selected vehicle", this.cfg.device_id]);
    const colour = /^#[0-9a-f]{6}$/i.test(this.cfg.colour)
      ? this.cfg.colour
      : "#46515c";
    this.shadowRoot.innerHTML =
      '<style>.order-row{display:flex;align-items:center;gap:8px;margin:8px 0}.order-row>span{flex:1}.order-row button{min-width:44px;min-height:44px}fieldset{margin:18px 0;border:1px solid var(--divider-color)}:host{display:block;color:var(--primary-text-color)}label{display:grid;gap:6px;margin:16px 0}select,input{font:inherit;color:inherit;background:var(--card-background-color);border:1px solid var(--divider-color);padding:8px;border-radius:6px}input[type=checkbox]{width:20px;height:20px}.check{display:flex;align-items:center;gap:8px}small{color:var(--secondary-text-color)}</style><label>Vehicle<select data-key="device_id">' +
      opts(deviceOptions, this.cfg.device_id || "") +
      "</select></label><small>" +
      esc(this.error || "") +
      '</small><label>Paint preset<select data-key="colour">' +
      opts(
        [["Custom", colour], ...paintOptions],
        paintOptions.some((p) => p[1] === colour) ? colour : colour,
      ) +
      '</select></label><label>Custom paint<input type="color" data-key="colour" value="' +
      colour +
      '"></label><label>Wheels (3D renderer)<select data-key="wheel">' +
      opts(wheelOptions, this.cfg.wheel) +
      '</select></label><label>Driving position<select data-key="steering">' +
      opts(
        [
          ["Right-hand drive", "rhd"],
          ["Left-hand drive", "lhd"],
        ],
        this.cfg.steering,
      ) +
      '</select></label><label>Distance units<select data-key="distance_unit">' +
      opts(
        [["Automatic (UK miles; otherwise HA)", "auto"], ["Miles", "mi"], ["Kilometres", "km"]],
        this.cfg.distance_unit || "auto",
      ) +
      '</select></label><label class="check"><input type="checkbox" data-key="enable_3d" ' +
      (this.cfg.enable_3d ? "checked" : "") +
      '>Interactive 3D vehicle</label><label>History period<select data-key="history_hours">' +
      opts(
        [
          ["6 hours", 6],
          ["24 hours", 24],
          ["7 days", 168],
        ],
        Number(this.cfg.history_hours),
      ) +
      '</select></label><label class="check"><input type="checkbox" data-key="show_history" ' +
      (this.cfg.show_history ? "checked" : "") +
      '>Embedded energy history</label><label class="check"><input type="checkbox" data-key="show_location" ' +
      (this.cfg.show_location ? "checked" : "") +
      '>Location section (map requires a click)</label><label class="check"><input type="checkbox" data-key="demo" ' +
      (this.cfg.demo ? "checked" : "") +
      '>Demo mode (no real commands)</label><label class="check"><input type="checkbox" data-key="remote_controls" ' +
      (this.cfg.remote_controls ? "checked" : "") +
      '>Enable remote commands</label><label class="check"><input type="checkbox" data-key="confirm_commands" ' +
      (confirmationsEnabled(this.cfg, this._hass) ? "checked" : "") +
      ">Confirm vehicle commands</label><small>Ask before sending commands. Turn this on to restore prompts after choosing “Don’t show this again” on this browser.</small><fieldset><legend>Card order</legend>" +
      cardOrder(this.cfg.card_order)
        .map(
          (key, i, all) =>
            `<div class="order-row"><span>${key[0].toUpperCase() + key.slice(1)}</span><button type="button" data-order="${i}" data-direction="-1" aria-label="Move ${key} up" ${i === 0 ? "disabled" : ""}>↑</button><button type="button" data-order="${i}" data-direction="1" aria-label="Move ${key} down" ${i === all.length - 1 ? "disabled" : ""}>↓</button></div>`,
        )
        .join("") +
      "</fieldset>";
    this.shadowRoot.querySelectorAll("[data-order]").forEach((button) =>
      button.addEventListener("click", () => {
        const order = cardOrder(this.cfg.card_order),
          from = Number(button.dataset.order),
          to = from + Number(button.dataset.direction);
        if (to < 0 || to >= order.length) return;
        [order[from], order[to]] = [order[to], order[from]];
        this.change("card_order", order);
      }),
    );
    this.shadowRoot
      .querySelectorAll("[data-key]")
      .forEach((el) =>
        el.addEventListener("change", () =>
          this.change(
            el.dataset.key,
            el.type === "checkbox"
              ? el.checked
              : el.dataset.key === "history_hours"
                ? Number(el.value)
                : el.value,
          ),
        ),
      );
  }
}
if (!customElements.get("ocean-control-centre-editor"))
  customElements.define(
    "ocean-control-centre-editor",
    OceanControlCentreEditor,
  );
