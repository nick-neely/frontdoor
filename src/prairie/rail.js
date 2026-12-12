import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const { PI } = Math;
const TAU = PI * 2;
const V = T.Vector3;
const black = 0x17_11_0d;
const iron = 0x33_29_21;
const bronze = 0x93_55_1e;
const gold = 0xe5_9a_39;
const glint = 0xff_cf_76;
const timber = 0x64_2e_10;
const ember = 0xff_ad_33;
const cream = 0xff_ec_aa;
const sides = [-1, 1];
function batch() {
  const chunks = [[], []];
  function place(
    g,
    c,
    x = 0,
    y = 0,
    z = 0,
    rx = 0,
    ry = 0,
    rz = 0,
    lit = false
  ) {
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
    if (!g.index) {
      g.setIndex(
        Array.from({ length: g.attributes.position.count }, (_, i) => i)
      );
    }
    g.deleteAttribute("uv");
    const color = new T.Color(c);
    const data = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < data.length; i += 3) {
      color.toArray(data, i);
    }
    g.setAttribute("color", new T.BufferAttribute(data, 3));
    chunks[+lit].push(g);
  }
  function box(c, x, y, z, w, h, d, rz = 0, ry = 0, rx = 0, lit = false) {
    place(new T.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz, lit);
  }
  function cyl(c, x, y, z, r, h, axis = "y", top = r, n = 16, lit = false) {
    place(
      new T.CylinderGeometry(top, r, h, n),
      c,
      x,
      y,
      z,
      axis === "z" ? PI / 2 : 0,
      0,
      axis === "x" ? -PI / 2 : 0,
      lit
    );
  }
  function bar(c, a, b, r) {
    const delta = new V(...b).sub(new V(...a));
    const pos = new V(...a).addScaledVector(delta, 0.5);
    const g = new T.CylinderGeometry(r, r, delta.length(), 7);
    g.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(new V(0, 1, 0), delta.normalize())
    );
    place(g, c, ...pos.toArray());
  }
  function finish(parent) {
    chunks.forEach((list, i) => {
      if (!list.length) {
        return;
      }
      const mesh = new T.Mesh(
        mergeGeometries(list),
        i
          ? new T.MeshBasicMaterial({ vertexColors: true })
          : new T.MeshPhongMaterial({
              shininess: 24,
              specular: 0x37_26_14,
              vertexColors: true,
            })
      );
      parent.add(mesh);
      list.length = 0;
    });
    return parent;
  }
  return { bar, box, cyl, finish, place };
}

// A cumulative arc-length table keeps the consist together through tight curves.
const rx = 11;
const rz = 7.65;
const steps = 1024;
const lengths = [0];
for (let i = 1; i <= steps; i += 1) {
  const a = ((i - 0.5) * TAU) / steps;
  lengths.push(
    lengths[i - 1] +
      (Math.hypot(rx * Math.cos(a), rz * Math.sin(a)) * TAU) / steps
  );
}
const lap = lengths[steps];
function pose(distance, offset = 0) {
  const s = ((distance % lap) + lap) % lap;
  let lo = 0;
  let hi = steps;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (lengths[mid] > s) {
      hi = mid;
    } else {
      lo = mid;
    }
  }
  const a =
    (TAU * (lo + (s - lengths[lo]) / (lengths[hi] - lengths[lo]))) / steps;
  const yaw = Math.atan2(rz * Math.sin(a), rx * Math.cos(a));
  return {
    x: rx * Math.sin(a) + offset * Math.sin(yaw),
    yaw,
    z: rz * Math.cos(a) + offset * Math.cos(yaw),
  };
}
function permanentWay() {
  const b = batch();
  const count = 176;
  for (let i = 0; i < count; i += 1) {
    const { x, z, yaw } = pose((i * lap) / count);
    b.box(
      [0x54_35_1d, 0x42_28_12, 0x71_46_27, 0x4f_31_1b, 0x37_21_15][i % 5],
      x,
      0.023,
      z,
      0.134,
      0.062,
      0.91,
      0,
      yaw
    );
    for (const side of sides) {
      const p = pose((i * lap) / count, 0.308 * side);
      b.box(bronze, p.x, 0.064, p.z, 0.05, 0.027, 0.054, 0, yaw);
    }
  }
  for (const side of sides) {
    const n = 194;
    for (let i = 0; i < n; i += 1) {
      const a = pose((i * lap) / n, 0.265 * side);
      const d = pose(((i + 1) * lap) / n, 0.265 * side);
      const x = (a.x + d.x) / 2;
      const z = (a.z + d.z) / 2;
      const yaw = Math.atan2(a.z - d.z, d.x - a.x);
      const w = Math.hypot(d.x - a.x, d.z - a.z) + 0.002;
      b.box(iron, x, 0.075, z, w, 0.05, 0.046, 0, yaw);
      b.box(0xbf_82_41, x, 0.103, z, w, 0.014, 0.046, 0, yaw);
    }
  }
  return b.finish(new T.Group());
}
function radial(power) {
  const n = 64;
  const a = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i += 1) {
    const d = Math.hypot((i % n) - 31.5, Math.floor(i / n) - 31.5) / 32;
    a.set([255, 255, 255, 255 * Math.max(0, 1 - d * d) ** power], i * 4);
  }
  const tex = new T.DataTexture(a, n, n);
  tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
function curvedRoof(b, x, y, length, width) {
  const section = new T.Shape();
  const r = width / 2;
  section.moveTo(-r, 0);
  section.quadraticCurveTo(0, 0.22, r, 0);
  section.lineTo(r, -0.046);
  section.quadraticCurveTo(0, 0.174, -r, -0.046);
  section.closePath();
  b.place(
    new T.ExtrudeGeometry(section, {
      bevelEnabled: false,
      curveSegments: 10,
      depth: length,
    }),
    black,
    x - length / 2,
    y,
    0,
    0,
    PI / 2
  );
  for (const h of sides) {
    b.box(gold, x, y - 0.028, r * h, length, 0.019, 0.02);
  }
}
function wheelPair(radius) {
  const b = batch();
  const large = radius > 0.15;
  b.cyl(iron, 0, 0, 0, 0.035, 0.57, "z");
  for (const s of sides) {
    const z = s * 0.265;
    b.cyl(black, 0, 0, z, radius, 0.073, "z", radius, 24);
    b.cyl(iron, 0, 0, z + s * 0.039, radius * 0.83, 0.012, "z");
    b.place(
      new T.TorusGeometry(radius * 0.89, radius * 0.072, 5, 24),
      large ? gold : bronze,
      0,
      0,
      z + s * 0.045
    );
    for (let j = 0; j < 5; j += 1) {
      b.box(
        large ? bronze : black,
        0,
        0,
        z + s * 0.052,
        radius * 1.52,
        0.018,
        0.018,
        (j * PI) / 5
      );
    }
    b.cyl(gold, 0, 0, z + s * 0.067, radius * 0.235, 0.04, "z");
    b.cyl(iron, 0, 0, z + s * 0.09, radius * 0.122, 0.012, "z");
  }
  return b.finish(new T.Group());
}
function locomotive(b) {
  const { box, cyl, bar } = b;
  // Smokebox, boiler jacket, washout plugs and raised bands.
  cyl(iron, 0.176, 0.748, 0, 0.247, 1.18, "x", 0.247, 32);
  cyl(black, 0.655, 0.748, 0, 0.254, 0.345, "x", 0.254, 32);
  for (const x of [-0.35, -0.105, 0.19, 0.46, 0.806]) {
    cyl(gold, x, 0.748, 0, 0.261, 0.028, "x", 0.261, 32);
  }
  cyl(bronze, 0.832, 0.748, 0, 0.235, 0.04, "x");
  cyl(black, 0.862, 0.748, 0, 0.211, 0.044, "x", 0.19, 24);
  cyl(gold, 0.894, 0.748, 0, 0.076, 0.028, "x");
  cyl(iron, 0.91, 0.748, 0, 0.05, 0.012, "x");
  for (let j = 0; j < 12; j += 1) {
    cyl(
      glint,
      0.89,
      0.748 + 0.161 * Math.sin((j * PI) / 6),
      0.161 * Math.cos((j * PI) / 6),
      0.011,
      0.018,
      "x",
      0.011,
      6
    );
  }
  // Diamond stack, domes and whistle.
  for (const [y, r, t, h, c] of [
    [1, 0.122, 0.071, 0.09, bronze],
    [1.09, 0.074, 0.085, 0.13, black],
    [1.18, 0.085, 0.16, 0.085, iron],
    [1.235, 0.16, 0.16, 0.035, gold],
    [1.29, 0.16, 0.115, 0.077, black],
    [1.334, 0.122, 0.122, 0.021, bronze],
    [1.346, 0.102, 0.102, 0.012, 0x0e_0b_08],
  ]) {
    cyl(c, 0.565, y, 0, r, h, "y", t);
  }
  for (const x of [-0.203, 0.149]) {
    cyl(bronze, x, 1.007, 0, 0.126, 0.076, "y", 0.093);
    cyl(iron, x, 1.084, 0, 0.091, 0.106);
    cyl(gold, x, 1.134, 0, 0.105, 0.035);
    b.place(
      new T.SphereGeometry(0.092, 14, 8).scale(1, 0.59, 1),
      bronze,
      x,
      1.148,
      0
    );
  }
  cyl(gold, -0.304, 1.075, 0.158, 0.022, 0.254);
  cyl(glint, -0.304, 1.2, 0.158, 0.037, 0.027);
  // Headlight bracket, housing and lens.
  box(black, 0.825, 0.998, 0, 0.115, 0.152, 0.12);
  cyl(iron, 0.862, 1.098, 0, 0.107, 0.17, "x");
  cyl(gold, 0.954, 1.098, 0, 0.114, 0.037, "x");
  cyl(cream, 0.977, 1.098, 0, 0.086, 0.02, "x", 0.082, 20, true);
  // Open pilot with a fan of brass slats.
  box(timber, 0.836, 0.406, 0, 0.122, 0.142, 0.76);
  box(gold, 0.905, 0.43, 0, 0.022, 0.028, 0.751);
  for (const s of sides) {
    bar(iron, [0.876, 0.16, 0.381 * s], [1.153, 0.16, 0], 0.022);
    for (let i = 0; i < 6; i += 1) {
      bar(
        bronze,
        [0.89, 0.351, s * (i + 0.5) * 0.056],
        [1.145 - i * 0.049, 0.164, s * (i + 0.5) * 0.064],
        0.015
      );
    }
    bar(gold, [-0.397, 0.816, s * 0.267], [0.68, 0.816, s * 0.267], 0.014);
    for (const x of [-0.27, 0.06, 0.37, 0.68]) {
      bar(bronze, [x, 0.816, s * 0.228], [x, 0.816, s * 0.267], 0.017);
    }
    cyl(iron, 0.498, 0.307, 0.346 * s, 0.092, 0.281, "x");
    for (const x of [0.362, 0.624]) {
      cyl(gold, x, 0.307, 0.346 * s, 0.094, 0.024, "x");
    }
  }
  // Cab with inset glazing, mullions and eaves.
  box(timber, -0.688, 0.865, 0, 0.582, 0.734, 0.677);
  box(black, -0.688, 0.63, 0, 0.604, 0.214, 0.697);
  for (const s of sides) {
    for (const x of [-0.813, -0.56]) {
      box(gold, x, 1.004, s * 0.346, 0.218, 0.322, 0.018);
      box(ember, x, 1.004, s * 0.358, 0.176, 0.28, 0.01, 0, 0, 0, true);
      box(iron, x, 1.08, s * 0.369, 0.184, 0.022, 0.012);
    }
    box(gold, -0.688, 0.784, s * 0.356, 0.626, 0.033, 0.026);
    box(gold, -0.688, 0.568, s * 0.356, 0.626, 0.025, 0.026);
    box(gold, -0.985, 1.016, s * 0.157, 0.022, 0.281, 0.232);
    box(ember, -1.001, 1.016, s * 0.157, 0.014, 0.242, 0.191, 0, 0, 0, true);
    box(iron, -1.01, 1.069, s * 0.157, 0.018, 0.023, 0.199);
    box(ember, -0.392, 1.087, s * 0.212, 0.014, 0.186, 0.14, 0, 0, 0, true);
  }
  curvedRoof(b, -0.694, 1.266, 0.747, 0.837);
}
function tender(b) {
  b.box(iron, 0, 0.588, 0, 1.25, 0.427, 0.672);
  b.box(black, 0, 0.82, 0, 1.14, 0.115, 0.633);
  for (const s of sides) {
    for (const y of [0.44, 0.76, 0.842]) {
      b.box(gold, 0, y, s * 0.344, 1.267, 0.023, 0.026);
    }
    for (const x of [-0.583, -0.35, 0.35, 0.583]) {
      b.box(bronze, x, 0.602, s * 0.343, 0.025, 0.296, 0.019);
    }
    b.box(gold, 0, 0.596, s * 0.345, 0.198, 0.198, 0.02, PI / 4);
    b.box(iron, 0, 0.596, s * 0.359, 0.136, 0.136, 0.02, PI / 4);
    b.box(glint, 0, 0.596, s * 0.376, 0.348, 0.023, 0.015);
  }
  for (let i = 0; i < 38; i += 1) {
    const x = Math.sin(i * 32.67) * 0.465;
    const z = Math.cos(i * 7.81) * 0.214;
    b.place(
      new T.DodecahedronGeometry(0.098 + (i % 4) * 0.009),
      i % 3 === 0 ? iron : black,
      x,
      0.921 - 0.15 * Math.abs(x) - 0.18 * Math.abs(z),
      z,
      i,
      0,
      i * 7
    );
  }
}
function carriage(b) {
  const { box, bar } = b;
  box(timber, 0, 0.804, 0, 1.976, 0.824, 0.682);
  box(iron, 0, 1.222, 0, 2.052, 0.09, 0.73);
  curvedRoof(b, 0, 1.282, 2.304, 0.814);
  box(iron, 0, 1.39, 0, 1.78, 0.105, 0.386);
  for (const s of sides) {
    for (let i = -3; i <= 3; i += 1) {
      const x = i * 0.261;
      box(bronze, x, 0.649, s * 0.345, 0.225, 0.205, 0.022);
      box(timber, x, 0.649, s * 0.358, 0.191, 0.171, 0.012);
      box(gold, x, 0.997, s * 0.348, 0.218, 0.334, 0.02);
      box(
        i % 3 ? ember : 0xff_ca_68,
        x,
        0.997,
        s * 0.361,
        0.179,
        0.294,
        0.012,
        0,
        0,
        0,
        true
      );
      box(timber, x, 1.062, s * 0.371, 0.192, 0.022, 0.017);
      box(timber, x, 1.108, s * 0.372, 0.016, 0.079, 0.017);
      box(ember, x * 0.88, 1.399, s * 0.198, 0.181, 0.054, 0.02, 0, 0, 0, true);
    }
    for (const y of [0.484, 0.785, 1.207]) {
      box(gold, 0, y, s * 0.359, 2.017, 0.029, 0.03);
    }
    box(iron, s * 0.997, 0.822, 0, 0.044, 0.794, 0.343);
    box(ember, s * 1.023, 0.981, 0, 0.013, 0.297, 0.208, 0, 0, 0, true);
    box(black, s * 1.047, 0.362, 0, 0.172, 0.072, 0.693);
    for (const k of sides) {
      bar(
        gold,
        [s * 1.108, 0.392, k * 0.31],
        [s * 1.108, 0.825, k * 0.31],
        0.013
      );
      bar(
        gold,
        [s * 1.108, 0.825, k * 0.31],
        [s * 0.991, 0.825, k * 0.31],
        0.013
      );
      box(bronze, s * 1.046, 0.289, k * 0.345, 0.157, 0.035, 0.107);
    }
    for (const x of [-0.69, 0.69]) {
      box(iron, x, 0.321, s * 0.299, 0.493, 0.093, 0.049);
    }
  }
  curvedRoof(b, 0, 1.451, 1.886, 0.448);
}
export function addRail(ground) {
  const track = permanentWay();
  const train = new T.Group();
  const steam = new T.Group();
  ground.add(track, train, steam);
  const soft = radial(2);
  const glowMap = radial(7);
  const drivers = wheelPair(0.197);
  const small = wheelPair(0.115);
  const wheels = [];
  const rods = [];
  const offsets = [0, 1.842, 3.85, 6.371];
  const stock = [locomotive, tender, carriage, carriage].map((build, i) => {
    const group = new T.Group();
    const b = batch();
    const length = [1.91, 1.296, 2.258, 2.258][i];
    train.add(group);
    build(b);
    b.box(black, i ? 0 : -0.05, i ? 0.397 : 0.485, 0, length, 0.107, 0.715);
    b.box(bronze, i ? 0 : -0.05, i ? 0.442 : 0.531, 0, length, 0.03, 0.733);
    b.box(iron, 0, 0.334, 0, length + 0.289, 0.064, 0.081);
    if (i) {
      for (const side of sides) {
        for (const x of i === 1 ? [-0.422, 0.422] : [-0.69, 0.69]) {
          for (let k = 0; k < 3; k += 1) {
            b.box(
              k === 0 ? bronze : iron,
              x,
              0.269 + 0.026 * k,
              0.342 * side,
              0.164 + 0.064 * k,
              0.021,
              0.038
            );
          }
          b.box(gold, x, 0.296, 0.366 * side, 0.032, 0.09, 0.022);
        }
      }
    }
    b.finish(group);
    const shade = new T.Mesh(
      new T.PlaneGeometry(length * 1.46, 1.27),
      new T.MeshBasicMaterial({
        color: 0x0e_0b_08,
        depthWrite: false,
        map: soft,
        opacity: 0.89,
        transparent: true,
      })
    );
    shade.rotation.x = -PI / 2;
    shade.position.y = 0.012;
    group.add(shade);
    const axles =
      i === 0
        ? [-0.725, -0.306, 0.113, 0.68]
        : i === 1
          ? [-0.422, 0.422]
          : [-0.826, -0.552, 0.552, 0.826];
    for (const x of axles) {
      const large = !i && x < 0.2;
      const w = (large ? drivers : small).clone();
      const r = large ? 0.197 : 0.115;
      w.position.set(x, 0.11 + r, 0);
      group.add(w);
      wheels.push({ r, w });
    }
    return group;
  });
  const engine = stock[0];
  const chimney = new T.Object3D();
  chimney.position.set(0.565, 1.354, 0);
  engine.add(chimney);
  train.userData.chimney = chimney;
  for (const side of sides) {
    const b = batch();
    const link = new T.Group();
    const piston = new T.Group();
    const p = batch();
    b.box(glint, -0.306, 0, 0, 0.862, 0.042, 0.028);
    for (const x of [-0.725, -0.306, 0.113]) {
      b.cyl(gold, x, 0, 0, 0.047, 0.04, "z");
      b.cyl(black, x, 0, 0, 0.022, 0.05, "z");
    }
    b.finish(link);
    p.box(gold, 0, 0, 0, 1, 0.036, 0.025);
    p.finish(piston);
    engine.add(link, piston);
    rods.push({ link, piston, side });
  }
  const glow = new T.Sprite(
    new T.SpriteMaterial({
      blending: T.AdditiveBlending,
      color: 0xff_ab_38,
      depthWrite: false,
      map: glowMap,
      transparent: true,
    })
  );
  glow.position.set(1.001, 1.098, 0);
  glow.scale.setScalar(1.27);
  engine.add(glow);
  const puffs = Array.from({ length: 20 }, () => {
    const puff = new T.Sprite(
      new T.SpriteMaterial({
        color: 0xe8_c1_8d,
        depthWrite: false,
        map: soft,
        transparent: true,
      })
    );
    steam.add(puff);
    puff.visible = false;
    return puff;
  });
  let distance = 0;
  let emitted = 0;
  let next = 0;
  function update(dt, speed, time) {
    distance += dt * 2.6 * speed;
    stock.forEach((group, i) => {
      const s = -3.25 + distance - offsets[i];
      const half = i === 0 ? 0.675 : i === 1 ? 0.422 : 0.691;
      const front = pose(s + half);
      const back = pose(s - half);
      group.position.set((front.x + back.x) * 0.5, 0, (front.z + back.z) * 0.5);
      group.rotation.y = Math.atan2(back.z - front.z, front.x - back.x);
    });
    for (const { w, r } of wheels) {
      w.rotation.z = -distance / r;
    }
    for (const { side, link, piston } of rods) {
      const angle = -distance / 0.197 + (side * PI) / 4;
      const dx = 0.107 * Math.cos(angle);
      const dy = 0.107 * Math.sin(angle);
      link.position.set(dx, 0.307 + dy, side * 0.378);
      const run = 0.736 - dx;
      piston.position.set(-0.306 + dx + run / 2, 0.307 + dy / 2, side * 0.411);
      piston.rotation.z = Math.atan2(-dy, run);
      piston.scale.x = Math.hypot(run, dy);
    }
    emitted += dt * (3 + speed * 8);
    if (emitted >= 1) {
      emitted %= 1;
      const puff = puffs[next % puffs.length];
      next += 1;
      puff.visible = true;
      puff.userData.age = 0;
      puff.userData.phase = time * 8;
      puff.position
        .copy(chimney.position)
        .applyQuaternion(engine.quaternion)
        .add(engine.position);
    }
    for (const puff of puffs) {
      if (!puff.visible) {
        continue;
      }
      const age = (puff.userData.age += dt);
      const { phase } = puff.userData;
      if (age >= 1.8) {
        puff.visible = false;
        continue;
      }
      puff.position.y += dt * (0.99 - 0.26 * age);
      puff.position.x += dt * (-0.34 + 0.095 * Math.cos(phase));
      puff.position.z += dt * 0.119 * Math.sin(phase);
      puff.scale.setScalar(0.212 + age * (0.515 + 0.079 * Math.sin(phase)));
      puff.material.opacity = 0.55 * (1 - age / 1.8) ** 1.42;
    }
  }
  update(0, 0, 0);
  return {
    lap,
    pose,
    get position() {
      return (((distance - 3.25) % lap) + lap) % lap;
    },
    track,
    train,
    update,
  };
}
