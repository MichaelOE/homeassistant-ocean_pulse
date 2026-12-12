import * as THREE from "three";
import { bindWindowPanes, applyWindowPane } from "./ocean-windows.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

export class OceanRenderer {
  constructor(host, url, failure, ready = () => {}) {
    this.host = host;
    this.failure = failure;
    this.dead = false;
    this.values = {};
    this.current = {};
    this.nodes = new Map();
    this.materials = new Map();
    this.rest = new Map();
    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    this.camera.position.set(4.8, 2.8, -5.8);
    // Ordinary wheels scroll the dashboard. Trackpad pinch is delivered as
    // Ctrl+wheel; touchscreen pinch continues through OrbitControls pointers.
    this.renderer.domElement.addEventListener(
      "wheel",
      (event) => {
        if (!event.ctrlKey) event.stopImmediatePropagation();
      },
      { capture: true, passive: true },
    );
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.mouseButtons.MIDDLE = null;
    this.controls.target.set(0, 0.7, 0);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 15;
    this.controls.update();
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x657080, 2.2));
    const key = new THREE.DirectionalLight(0xffffff, 2.5);
    key.position.set(5, 8, -4);
    this.scene.add(key);
    const fill = new THREE.DirectionalLight(0xb9d6ff, 1.5);
    fill.position.set(-5, 4, 5);
    this.scene.add(fill);
    host.append(this.renderer.domElement);
    this.renderer.domElement.style.cssText =
      "width:100%;height:100%;display:block;touch-action:pan-y";
    this.resize = new ResizeObserver(() => {
      const w = host.clientWidth,
        h = host.clientHeight;
      if (w && h) {
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h, false);
      }
    });
    this.resize.observe(host);
    this.visibility = new IntersectionObserver((entries) => {
      this.visible = entries[0].isIntersecting;
    });
    this.visibility.observe(host);
    this.renderer.domElement.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.dispose();
      failure("3D context lost");
    });
    new GLTFLoader().load(
      url,
      (g) => {
        if (this.dead) {
          this.release(g.scene);
          return;
        }
        try {
          this.bind(g);
          ready();
        } catch (e) {
          this.dispose();
          failure("Model binding failed");
        }
      },
      undefined,
      () => {
        if (this.dead) return;
        this.dispose();
        failure("Model could not load");
      },
    );
    this.reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.roll = 0;
    this.renderedAt = 0;
    this.renderer.domElement.tabIndex = 0;
    this.renderer.domElement.setAttribute("role", "img");
    this.renderer.domElement.setAttribute(
      "aria-label",
      "Interactive Fisker Ocean. Arrow keys rotate; plus and minus zoom; Home resets view.",
    );
    this.renderer.domElement.addEventListener("keydown", (e) => {
      const offset = this.camera.position.clone().sub(this.controls.target);
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        offset.applyAxisAngle(
          new THREE.Vector3(0, 1, 0),
          e.key === "ArrowLeft" ? 0.15 : -0.15,
        );
      } else if (e.key === "+" || e.key === "=") offset.multiplyScalar(0.9);
      else if (e.key === "-") offset.multiplyScalar(1.1);
      else if (e.key === "Home") offset.set(4.8, 2.1, -5.8);
      else return;
      e.preventDefault();
      offset.clampLength(4, 15);
      this.camera.position.copy(this.controls.target).add(offset);
      this.controls.update();
    });
    this.last = performance.now();
    this.renderer.setAnimationLoop((t) => this.frame(t));
  }
  bind(g) {
    this.asset = g.scene;
    this.scene.add(this.asset);
    this.asset.traverse((o) => {
      if (o.name) {
        this.nodes.set(o.name, o);
        this.rest.set(o.name, {
          p: o.position.clone(),
          q: o.quaternion.clone(),
          morphs: o.morphTargetInfluences?.slice(),
        });
      }
      if (o.isMesh)
        for (const m of [].concat(o.material)) {
          if (!this.materials.has(m.name))
            this.materials.set(m.name, new Set());
          this.materials.get(m.name).add(m);
        }
    });
    this.contract = g.parser.json.asset.extras?.digitalTwin;
    if (
      !this.contract?.openings ||
      !this.contract?.handles ||
      !this.contract?.wheelOptions?.length
    )
      throw Error("Missing model contract");
    for (const x of [
      ...Object.values(this.contract.openings.doors),
      this.contract.openings.tailgate,
      ...Object.values(this.contract.handles.nodes),
    ])
      if (!this.nodes.has(x.node)) throw Error("Missing pivot");
    this.windowPanes = bindWindowPanes(this.contract, this.nodes, this.rest);
    this.renderer.domElement.dataset.modelRevision =
      this.contract.assetRevision;
    this.renderer.domElement.dataset.windowPanes = String(
      this.windowPanes.length,
    );
    for (const side of ["L", "R"])
      for (const mode of ["Dipped", "High"]) {
        const n = this.nodes.get("Spot_" + mode + "_" + side);
        if (n) n.intensity = 0;
      }
    this.applyAppearance();
  }
  update(values) {
    const changed =
      values.colour !== this.values.colour ||
      values.wheel !== this.values.wheel;
    this.values = values;
    if (changed && this.asset) this.applyAppearance();
  }
  flashLocks(count) {
    this.lockFlash = { start: performance.now(), count: count === 2 ? 2 : 1 };
  }
  applyAppearance() {
    const hex = /^#[0-9a-f]{6}$/i.test(this.values.colour)
      ? this.values.colour
      : "#46515c";
    for (const m of this.materials.get("Paint_Body") || []) {
      m.color.set(hex);
      for (const c of ["r", "g", "b"]) m.color[c] = 0.022 + 0.978 * m.color[c];
      m.roughness = 0.76;
      m.metalness = 0.12;
      if ("clearcoat" in m) m.clearcoat = 0;
    }
    const w =
      this.contract.wheelOptions.find((x) => x.id === this.values.wheel) ||
      this.contract.wheelOptions[0];
    for (const k of ["FL", "FR", "RL", "RR"])
      for (const f of ["F3", "F5", "F6", "F7"]) {
        const n = this.nodes.get("WheelStyle_" + f + "_" + k);
        if (n) {
          n.scale.setScalar(1);
          n.visible = f === w.family;
        }
      }
    for (const m of this.materials.get(w.accent_material) || []) {
      m.color.set(w.accent_hex);
      m.roughness = w.accent_roughness;
    }
    const yaw = this.nodes.get("VehicleYaw"),
      rest = this.rest.get("VehicleYaw");
    if (yaw && rest) yaw.position.y = rest.p.y + w.radius_m - 0.39415;
    this.captureTopView();
  }
  captureTopView() {
    // One still image per appearance change. Restore the live pose and canvas
    // immediately; the security panel never owns another animation loop.
    if (!this.asset) return;
    const size = this.renderer.getSize(new THREE.Vector2());
    const pose = [];
    for (const [name, node] of this.nodes) {
      if (!this.rest.has(name)) continue;
      pose.push([
        node,
        node.position.clone(),
        node.quaternion.clone(),
        node.morphTargetInfluences?.slice(),
      ]);
      this.rest.get(name).morphs?.forEach((value, i) => {
        node.morphTargetInfluences[i] = value;
      });
      node.position.copy(this.rest.get(name).p);
      node.quaternion.copy(this.rest.get(name).q);
    }
    try {
      const camera = new THREE.OrthographicCamera(-1.6, 1.6, 3, -3, 0.1, 30);
      camera.position.set(0, 12, 0);
      camera.up.set(0, 0, -1);
      camera.lookAt(0, 0, 0);
      this.renderer.setSize(320, 600, false);
      this.renderer.render(this.scene, camera);
      this.topSnapshot = this.renderer.domElement.toDataURL("image/png");
    } finally {
      for (const [node, position, quaternion, morphs] of pose) {
        morphs?.forEach((value, i) => {
          node.morphTargetInfluences[i] = value;
        });
        node.position.copy(position);
        node.quaternion.copy(quaternion);
      }
      this.renderer.setSize(size.x, size.y, false);
      this.renderer.render(this.scene, this.camera);
    }
  }
  frame(t) {
    const dt = Math.min(0.1, Math.max(0, (t - this.last) / 1000));
    if (this.dead || this.visible === false || document.hidden) return;
    if (t - this.renderedAt < 1000 / 30) return;
    this.renderedAt = t;
    this.last = t;
    if (this.asset) {
      const smooth = (key, target) => {
        if (target === null || target === undefined || !Number.isFinite(target))
          return this.current[key] ?? 0;
        target = Math.max(0, Math.min(1, target));
        if (this.reduced.matches) return (this.current[key] = target);
        if (this.current[key] === undefined) this.current[key] = target;
        return (this.current[key] +=
          (target - this.current[key]) * (1 - Math.exp(-dt / 0.18)));
      };
      const rotate = (key, c) => {
        const n = this.nodes.get(c.node),
          r = this.rest.get(c.node);
        const v = smooth(key, this.values[key]);
        n.quaternion
          .copy(r.q)
          .multiply(
            new THREE.Quaternion().setFromAxisAngle(
              new THREE.Vector3(...c.axis),
              ((c.open_degrees * Math.PI) / 180) * v,
            ),
          );
      };
      for (const [k, c] of Object.entries(this.contract.openings.doors))
        rotate(k, c);
      rotate("hatch", this.contract.openings.tailgate);
      const roof = this.contract.openings.sunroof,
        roofNode = this.nodes.get(roof.node),
        f = smooth("roof", this.values.roof);
      if (roofNode) {
        const r = this.rest.get(roof.node).p;
        roofNode.position.copy(r);
        roofNode.position.y +=
          roof.translation_open[1] * Math.min(1, f / roof.lift_fraction);
        roofNode.position.z +=
          roof.translation_open[2] *
          Math.max(0, (f - roof.lift_fraction) / (1 - roof.lift_fraction));
      }
      for (const pane of this.windowPanes)
        applyWindowPane(
          pane,
          smooth("window:" + pane.key, this.values.windows?.[pane.key]),
        );
      this.applySignals(t, dt);
      const v = smooth("handles", this.values.handles);
      for (const c of Object.values(this.contract.handles.nodes)) {
        const n = this.nodes.get(c.node);
        n.position
          .copy(this.rest.get(c.node).p)
          .addScaledVector(new THREE.Vector3(...c.translation_extended), v);
      }
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
  // Optional renderer inputs. The card binds only signals actually supplied by
  // OceanPulse; absent light/driving/solar telemetry is never inferred.
  applySignals(t, dt) {
    const v = this.values;
    const emission = (name, colour, intensity) => {
      for (const m of this.materials.get(name) || []) {
        m.emissive.setRGB(...colour);
        m.emissiveIntensity = intensity;
      }
    };
    let lockFlashOn = false;
    if (this.lockFlash) {
      const elapsed = t - this.lockFlash.start;
      if (elapsed >= this.lockFlash.count * 440) this.lockFlash = null;
      else lockFlashOn = elapsed >= 0 && elapsed % 440 < 220;
    }
    const high = v.headlights === "HIGH",
      dip = high || v.headlights === "DIPPED",
      phase = ((t / 1000) * 1.4) % 1 < 0.5;
    for (const side of ["L", "R"]) {
      emission(
        "Mat_Head_" + side,
        [0.9, 0.96, 1],
        dip ? 2 + (high ? 5 : 0) : 0,
      );
      emission(
        "Mat_Tail_" + side,
        [1, 0.007, 0.012],
        v.brake === true ? 7 : v.tailLights === true ? 0.4 : 0,
      );
      emission(
        "Mat_Reverse_" + side,
        [0.85, 0.95, 1],
        v.reverse === true ? 4 : 0,
      );
      emission(
        "Mat_Indicator_" + side,
        [1, 0.025, 0.001],
        lockFlashOn ||
          (phase &&
            (v.hazards === true ||
              (side === "L" ? v.leftIndicator : v.rightIndicator) === true))
          ? 4
          : 0,
      );
    }
    emission("Mat_Brake_Centre", [1, 0.007, 0.012], v.brake === true ? 10 : 0);
    for (const mode of ["Dipped", "High"])
      for (const side of ["L", "R"]) {
        const n = this.nodes.get("Beam_" + mode + "_" + side);
        if (n) {
          n.scale.setScalar(1);
          n.visible = v.spill === true && (mode === "High" ? high : dip);
        }
      }
    const yaw = this.nodes.get("VehicleYaw");
    if (yaw && Number.isFinite(v.yaw))
      yaw.quaternion
        .copy(this.rest.get("VehicleYaw").q)
        .multiply(
          new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(0, 1, 0),
            v.yaw,
          ),
        );
    const speed =
      Number.isFinite(v.speedMps) &&
      Number.isFinite(v.speedAt) &&
      Date.now() - v.speedAt < 5000
        ? v.speedMps
        : 0;
    const wheel =
      this.contract.wheelOptions.find((x) => x.id === v.wheel) ||
      this.contract.wheelOptions[0];
    this.roll = (this.roll - (speed * dt) / wheel.radius_m) % (Math.PI * 2);
    for (const k of ["FL", "FR", "RL", "RR"]) {
      const roll = this.nodes.get("Roll_" + k);
      if (roll)
        roll.quaternion
          .copy(this.rest.get("Roll_" + k).q)
          .multiply(
            new THREE.Quaternion().setFromAxisAngle(
              new THREE.Vector3(1, 0, 0),
              this.roll,
            ),
          );
      const steer = this.nodes.get("Steer_" + k);
      if (steer && Number.isFinite(v.steering))
        steer.quaternion
          .copy(this.rest.get("Steer_" + k).q)
          .multiply(
            new THREE.Quaternion().setFromAxisAngle(
              new THREE.Vector3(0, 1, 0),
              Math.max(-0.7, Math.min(0.7, v.steering)),
            ),
          );
    }
    if (Number.isFinite(v.solar) && this.solarValue !== v.solar) {
      this.solarValue = v.solar;
      this.applySolar(v.solar);
    }
  }
  applySolar(power) {
    if (!this.solarTexture) {
      this.solarTexture = new THREE.DataTexture(
        new Uint8Array(256 * 2 * 4),
        256,
        2,
        THREE.RGBAFormat,
      );
      this.solarTexture.colorSpace = THREE.SRGBColorSpace;
      this.solarTexture.magFilter = this.solarTexture.minFilter =
        THREE.LinearFilter;
      this.solarTexture.wrapS = this.solarTexture.wrapT =
        THREE.ClampToEdgeWrapping;
      for (const name of ["Mat_SolarCells", "Mat_SolarPower"])
        for (const m of this.materials.get(name) || []) {
          m.map = this.solarTexture;
          m.needsUpdate = true;
        }
    }
    const a = new THREE.Color("#228bdf"),
      b = new THREE.Color("#f8c94a"),
      neutral = new THREE.Color("#293b48"),
      rgb = this.solarTexture.image.data;
    for (let y = 0; y < 2; y++)
      for (let x = 0; x < 256; x++) {
        const c = a
          .clone()
          .lerp(b, x / 255)
          .lerp(neutral, 1 - Math.max(0, Math.min(1, power)))
          .convertLinearToSRGB();
        const i = (y * 256 + x) * 4;
        rgb[i] = Math.round(c.r * 255);
        rgb[i + 1] = Math.round(c.g * 255);
        rgb[i + 2] = Math.round(c.b * 255);
        rgb[i + 3] = 255;
      }
    this.solarTexture.needsUpdate = true;
  }
  release(root) {
    const gs = new Set(),
      ms = new Set(),
      ts = new Set();
    root.traverse((o) => {
      if (o.isMesh) {
        gs.add(o.geometry);
        for (const m of [].concat(o.material)) {
          ms.add(m);
          for (const v of Object.values(m)) if (v?.isTexture) ts.add(v);
        }
      }
    });
    for (const g of gs) g.dispose();
    for (const m of ms) m.dispose();
    for (const t of ts) t.dispose();
  }
  dispose() {
    if (this.dead) return;
    this.dead = true;
    this.renderer.setAnimationLoop(null);
    this.resize.disconnect();
    this.visibility.disconnect();
    this.controls.dispose();
    if (this.asset) this.release(this.asset);
    this.solarTexture?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
