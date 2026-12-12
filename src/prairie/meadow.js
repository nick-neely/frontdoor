import * as T from "three";

import { createBlossom } from "./blossom.js";
import { createFirefly } from "./firefly.js";
import { startKeepers } from "./keepers.ts";

const { sin, cos, PI, max, min, hypot, atan2 } = Math;
const V = (...a) => new T.Vector3(...a);
const ease = (n) => {
  const x = min(1, max(0, n));
  return x * x * (3 - 2 * x);
};
const delta = (a) => atan2(sin(a), cos(a));
const damp = (a, b, h) => a + (b - a) * h;
function lightTrail(ground, disc) {
  const count = 64;
  const g = new T.BufferGeometry();
  const pos = new Float32Array(3 * count);
  const col = new Float32Array(3 * count);
  g.setAttribute("position", new T.BufferAttribute(pos, 3));
  g.setAttribute("color", new T.BufferAttribute(col, 3));
  const material = new T.PointsMaterial({
    blending: T.AdditiveBlending,
    depthWrite: false,
    map: disc,
    size: 0.19,
    transparent: true,
    vertexColors: true,
  });
  const trail = new T.Points(g, material);
  trail.frustumCulled = false;
  ground.add(trail);
  const previous = V();
  let warm = false;
  return (tip, t, dt, light, active) => {
    const a = Math.min(1, dt * 26);
    if (!warm || tip.distanceToSquared(previous.fromArray(pos)) > 36) {
      for (let i = 0; i < count; i += 1) {
        tip.toArray(pos, 3 * i);
      }
      warm = true;
    }
    for (let j = count - 1; j > 0; j -= 1) {
      const k = j * 3;
      for (let i = 0; i < 3; i += 1) {
        pos[k + i] = damp(pos[k + i], pos[k - 3 + i], a);
      }
      pos[k + 1] += dt * (0.084 + 0.026 * cos(j * 0.64 + t * 2));
      pos[k] += 0.003 * a * sin(j * 0.38 + t * 2.4);
      const l =
        (0.16 + 0.82 * light) *
        (1 - j / count) ** 2 *
        (0.43 + 0.56 * cos(55 * j) * cos(55 * j));
      col[k] = l;
      col[k + 1] = l * 0.44;
      col[k + 2] = l * 0.073;
    }
    tip.toArray(pos, 0);
    g.attributes.position.needsUpdate = true;
    g.attributes.color.needsUpdate = true;
    material.opacity = active;
    material.size = 0.165 + 0.11 * light;
  };
}
export function createMeadow(
  ground,
  rail,
  { yAt, glow, group, ball, cyl, ring, batch, disc }
) {
  const light = new T.Color(0xff_de_71).multiplyScalar(1.83);
  const dark = new T.Color(0x38_1e_0e);
  const tint = new T.Color();
  const lamps = [];
  const flowers = [];
  const bugs = [];
  const posts = group(ground);
  const total = 16;
  const glass = new T.InstancedMesh(
    new T.CylinderGeometry(0.123, 0.102, 0.3, 8),
    new T.MeshBasicMaterial(),
    total
  );
  ground.add(glass);
  for (let i = 0; i < total; i += 1) {
    const s = ((i + 0.5) * rail.lap) / total;
    const { x, z, yaw } = rail.pose(s, 1.024);
    const y = yAt(x, z);
    const a = group(posts, x, y, z);
    a.rotation.y = yaw;
    const br = 0xd2_99_42;
    const iron = 0x33_20_15;
    cyl(a, 0, 0.61, 0, 0.055, 1.29, iron, 0.041, 8);
    cyl(a, 0, 0.105, 0, 0.154, 0.237, 0x49_26_19, 0.111, 8);
    for (const h of [0.216, 0.9, 1.08, 1.186, 1.543]) {
      cyl(a, 0, h, 0, h > 1.1 ? 0.166 : 0.079, 0.054, br, undefined, 8);
    }
    cyl(a, 0, 1.615, 0, 0.209, 0.124, iron, 0.079, 8);
    ball(a, 0, 1.72, 0, 0.047, 0.067, 0.047, br);
    for (let j = 0; j < 4; j += 1) {
      cyl(
        a,
        sin(j * PI * 0.5) * 0.12,
        1.36,
        cos(j * PI * 0.5) * 0.12,
        0.013,
        0.345,
        iron,
        0.014,
        4
      );
    }
    glass.setMatrixAt(i, new T.Matrix4().makeTranslation(x, y + 1.36, z));
    const aura = glow(ground, x, y + 1.35, z, 2, 0.72, 0xff_a1_29);
    const spot = glow(ground, x, y + 0.076, z, 2.2, 0.32, 0xff_92_0d);
    const pulse = ring(
      ground,
      x,
      y + 1.39,
      z,
      0.37,
      0.013,
      new T.MeshBasicMaterial({
        color: 0xff_dc_7c,
        depthWrite: false,
        transparent: true,
      }),
      true
    );
    const p = V(x - 0.24 * sin(yaw), y + 2.06, z - 0.24 * cos(yaw));
    lamps.push({
      aura,
      flash: 0,
      index: i,
      kind: "lamp",
      level: 0.44 + (0.48 * ((i * 11 + 8) % 17)) / 16,
      p,
      pulse,
      s,
      spot,
      wind: -9,
    });
  }
  batch(posts);
  const homes = [
    [-2.05, 5.41],
    [2.78, 5.46],
    [-6.53, 3.68],
    [6.48, 3.64],
    [-9.33, -1.57],
    [-5.54, -4.12],
    [0.33, -5.75],
    [5.63, -4.06],
    [9.15, -1.68],
  ];
  for (const [i, [x, z]] of homes.entries()) {
    const f = createBlossom(i);
    ground.add(f.root);
    f.root.position.set(x, yAt(x, z), z);
    f.root.rotation.y = atan2(x * 0.6, z);
    f.animate(0, 1, 0, 1);
    const p = f.head.getWorldPosition(V());
    p.y += 0.205;
    flowers.push({
      ...f,
      index: i,
      kind: "flower",
      level: 0.57 + (0.4 * ((4 * i + 5) % 9)) / 8,
      p,
    });
  }
  const sim = startKeepers(rail, lamps, flowers);
  // In close-up, a little run of sparks makes the handoff of light legible.
  const signalGeo = new T.BufferGeometry();
  const sparks = new Float32Array(3 * 3 * 18);
  signalGeo.setAttribute("position", new T.BufferAttribute(sparks, 3));
  const transfer = new T.Points(
    signalGeo,
    new T.PointsMaterial({
      blending: T.AdditiveBlending,
      color: 0xff_df_76,
      depthWrite: false,
      size: 0.066,
      transparent: true,
    })
  );
  transfer.frustumCulled = false;
  ground.add(transfer);
  const pathGeo = new T.BufferGeometry();
  const pathPts = new Float32Array(28 * 3);
  pathGeo.setAttribute("position", new T.BufferAttribute(pathPts, 3));
  const plan = new T.Points(
    pathGeo,
    new T.PointsMaterial({
      blending: T.AdditiveBlending,
      color: 0xff_df_a6,
      depthWrite: false,
      opacity: 0.74,
      size: 0.052,
      transparent: true,
    })
  );
  plan.frustumCulled = false;
  ground.add(plan);
  const carrierLight = new T.PointLight(0xff_ab_3d, 0, 3.6);
  ground.add(carrierLight);
  for (let i = 0; i < 3; i += 1) {
    const b = createFirefly(i);
    ground.add(b.root);
    const aura = glow(b.root, 0, -0.015, -0.3, 2.7, 0.42, 0xff_a2_1b);
    const trail = lightTrail(ground, disc);
    bugs.push({ ...b, actor: sim.crew[i], aura, tip: V(), trail });
  }
  const transferPoint = V();
  const flowerTip = V();
  let followed = 0;
  let settled = false;
  function identify(i) {
    followed = i;
    settled = false;
  }
  function limit(dt) {
    return sim.limit(dt);
  }
  function update(t, dt, gust, passage, enter, tracking) {
    if (enter > 0.755) {
      sim.update(dt);
    }
    for (const l of lamps) {
      const hot = ease((l.level - 0.11) / 0.24);
      const pulse =
        hot * (0.52 + 0.48 * l.level) * (0.93 + 0.07 * sin(3 * t + l.s));
      const { flash } = l;
      glass.setColorAt(
        l.index,
        tint.copy(dark).lerp(light, hot * (0.47 + 0.53 * l.level))
      );
      l.aura.material.opacity = pulse + flash * 0.57;
      l.aura.scale.setScalar(1.3 + pulse * 1.16 + flash);
      l.spot.material.opacity = pulse * 0.24 + flash * 0.3;
      const blown = max(0, 1 - (sim.time - l.wind) * 0.79);
      l.pulse.visible = flash > 0.001 || blown > 0.001;
      if (l.pulse.visible) {
        l.pulse.scale.setScalar(
          flash > 0 ? 0.44 + (1 - flash) * 2.72 : 2.42 - blown * 0.98
        );
        l.pulse.material.opacity = max(flash, blown) * 0.76;
        l.pulse.position.y = l.p.y - 0.68 + (1 - blown) * blown * 1.35;
      }
    }
    glass.instanceColor.needsUpdate = true;
    for (const f of flowers) {
      f.animate(t, f.level, 0.27 + 0.73 * gust, 1);
    }
    let next = 0;
    for (const [i, bug] of bugs.entries()) {
      const b = bug.actor;
      const q = b.p;
      const wave = t * (2.68 + 0.39 * i) + i * 2.13;
      const model = bug.root;
      const jump = passage && i === 0 ? 1 - ease((enter - 0.655) / 0.247) : 0;
      const energy = damp(b.light, 1, jump);
      model.position.set(
        q.x + 0.066 * sin(wave),
        q.y + 0.082 * sin(wave) + 0.19 * gust,
        q.z + 0.053 * cos(wave * 0.8)
      );
      if (jump > 0) {
        model.position.lerp(passage.guide, jump);
      }
      let head = b.yaw;
      if (jump > 0) {
        const y = PI - passage.heading - 0.44 + 0.44 * sin(enter * 16.72);
        head = y + delta(b.yaw - y) * (1 - jump);
      }
      model.rotation.order = "YXZ";
      model.rotation.set(
        0.075 * sin(wave * 0.87),
        head,
        0.125 * sin(wave * 0.63 + i)
      );
      const tending = b.phase === "lighting" || b.phase === "gathering";
      const dip = tending ? sin(PI * b.light) : 0;
      bug.animate(t, damp(b.wing, 1, jump), energy, dip * (1 - jump));
      bug.aura.material.opacity = 0.14 + energy * 0.36;
      bug.tip
        .set(0, -0.02, -0.441)
        .applyQuaternion(model.quaternion)
        .add(model.position);
      bug.trail(
        bug.tip,
        t,
        dt,
        energy,
        Math.min(1, b.wing + 2 * jump) * (0.93 - 0.7 * jump)
      );
      if (!jump && b.target && tending) {
        const lighting = b.phase === "lighting";
        const site = lighting
          ? b.target.aura.position
          : b.target.head.getWorldPosition(flowerTip);
        for (let k = 0; k < 18; k += 1) {
          const l = (b.time * 1.4 + k / 18) % 1;
          const q = lighting ? l : 1 - l;
          const p = transferPoint.copy(bug.tip).lerp(site, q);
          const a = t * 8 + l * 13;
          const r = 0.118 * sin(PI * l);
          p.x += sin(a) * r;
          p.z += cos(a) * r;
          p.y += 0.09 * sin(PI * l);
          p.toArray(sparks, next * 3);
          next += 1;
        }
      }
    }
    signalGeo.setDrawRange(0, next);
    signalGeo.attributes.position.needsUpdate = true;
    transfer.visible = next > 0;
    const follow = bugs[followed];
    const worker = follow.actor;
    plan.visible =
      tracking &&
      (worker.phase === "delivering" || worker.phase === "foraging");
    if (plan.visible) {
      for (let i = 0; i < 28; i += 1) {
        const p = sim.nextPoint(worker, (i + 1) / 28);
        pathPts[3 * i] = p.x;
        pathPts[3 * i + 1] = p.y;
        pathPts[3 * i + 2] = p.z;
      }
      pathGeo.attributes.position.needsUpdate = true;
    }
    carrierLight.position.copy(follow.tip);
    carrierLight.intensity = 0.81 + 2.03 * follow.actor.light;
  }
  function hit(x, y, camera, w, h, tour) {
    let best = Infinity;
    let match = null;
    const check = (p, r, item) => {
      const q = p.clone().project(camera);
      if (q.z >= 1 || q.z <= -1) {
        return;
      }
      const dx = ((q.x + 1) * w) / 2 - x;
      const dy = ((1 - q.y) * h) / 2 - y;
      const range = Math.max(
        15,
        (r * h) / (1.33 * camera.position.distanceTo(p))
      );
      const value = hypot(dx, dy) / range;
      if (value < 1 && value < best) {
        best = value;
        match = item;
      }
    };
    for (let i = 0; i < bugs.length; i += 1) {
      check(bugs[i].root.position, 1.14, { i, kind: "fly" });
    }
    if (!match && !tour) {
      for (const l of lamps) {
        check(l.aura.position, 0.64, { i: l.index, kind: "lamp" });
      }
    }
    return match;
  }
  const aim = V();
  const perch = V();
  let camAngle = 0;
  function cameraFor(pos, look, aspect, orbit, dt, still) {
    const b = bugs[followed];
    const a = b.root.position;
    const az = atan2(a.x / 11, a.z / 7.65);
    const factor = still || !settled ? 1 : 1 - Math.exp(-dt * 4.7);
    camAngle += delta(az - camAngle) * factor;
    aim.lerp(a, factor);
    const offset = aim.distanceTo(a);
    if (offset > 0.3) {
      aim.lerp(a, 1 - 0.3 / offset);
    }
    // Frame a flight from just outside the railway. A high enough eye
    // keeps the nearest carriage from crossing the line of sight.
    const r = 5.72 * max(1, 0.735 / aspect);
    const yaw = camAngle + 0.458 + orbit;
    perch.set(sin(yaw) * r, r * 0.479, cos(yaw) * r);
    look.copy(aim);
    look.y -= 0.22;
    pos.copy(look).add(perch);
    settled = true;
  }
  return {
    blow(i) {
      sim.blow(lamps[i] ?? null);
      sim.update(0.01);
    },
    cameraFor,
    chooseNext() {
      identify((followed + 1) % 3);
    },
    get current() {
      return sim.crew[followed];
    },
    get followed() {
      return followed;
    },
    hit,
    identify,
    limit,
    sim,
    step(dt) {
      for (let left = dt; left > 0.001; left -= 0.05) {
        const d = min(0.05, left);
        rail.update(d, 0.77 * limit(d), sim.time);
        sim.update(d);
      }
    },
    get target() {
      return bugs[followed].root.position;
    },
    update,
  };
}
