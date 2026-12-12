import * as T from "three";

const { sin, cos, PI } = Math;
const tau = PI * 2;
const V = (x, y, z) => new T.Vector3(x, y, z);
const up = V(0, 1, 0);
const earth = new T.MeshStandardMaterial({
  flatShading: true,
  roughness: 0.9,
  side: T.DoubleSide,
  vertexColors: true,
});
const silk = new T.MeshStandardMaterial({
  emissive: 0x58_29_05,
  flatShading: true,
  roughness: 0.8,
  side: T.DoubleSide,
  vertexColors: true,
});
const bead = new T.IcosahedronGeometry(1, 1);
const seed = new T.OctahedronGeometry(1);

// Build the folded blades, rays and pollen as two vertex-painted meshes.
function surface() {
  const positions = [];
  const colors = [];
  const indices = [];
  function vertex(v, color, shade = 1) {
    const c = new T.Color(color).multiplyScalar(shade);
    positions.push(v.x, v.y, v.z);
    colors.push(c.r, c.g, c.b);
    return positions.length / 3 - 1;
  }
  function grid(rows, cols, point) {
    for (let i = 0; i <= rows; i += 1) {
      for (let j = 0; j <= cols; j += 1) {
        const v = point(i, j);
        if (i && j) {
          indices.push(v - cols - 2, v - cols - 1, v, v - cols - 2, v, v - 1);
        }
      }
    }
  }
  function oval(p, rx, ry, rz, color, geometry = bead) {
    const attr = geometry.attributes.position;
    for (let i = 0; i < attr.count; i += 1) {
      const v = V().fromBufferAttribute(attr, i);
      v.set(v.x * rx, v.y * ry, v.z * rz).add(p);
      indices.push(vertex(v, color));
    }
  }
  function build(material) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    const mesh = new T.Mesh(g, material);
    mesh.userData.fixed = true;
    return mesh;
  }
  return { build, grid, oval, vertex };
}

let halo;
function glowMap() {
  if (halo) {
    return halo;
  }
  const pixels = new Uint8Array(64 * 64 * 4);
  for (let i = 0; i < 4096; i += 1) {
    const d = Math.hypot((i % 64) - 31.5, Math.floor(i / 64) - 31.5) / 32;
    pixels.set([255, 255, 255, 255 * Math.max(0, 1 - d) ** 3], i * 4);
  }
  halo = new T.DataTexture(pixels, 64, 64);
  halo.magFilter = halo.minFilter = T.LinearFilter;
  halo.needsUpdate = true;
  return halo;
}

export function createBlossom(index) {
  let state = (index + 1) * 733;
  const random = () =>
    (state = (Math.imul(1_664_525, state) + 1_013_904_223) >>> 0) /
    4_294_967_296;
  const root = new T.Group();
  const head = new T.Object3D();
  const plant = surface();
  const petals = surface();
  const sign = index % 2 ? -1 : 1;
  const height = 1.43 + random() * 0.43;
  const ivory = index % 3 === 1;
  const warm = [0x8b_29_04, 0xf4_82_08, 0xff_be_24, 0xff_d7_54, 0xff_ed_9b];
  const cream = [0xaf_49_07, 0xff_be_4d, 0xff_eb_a7, 0xff_f8_db, 0xff_fd_f4];

  function shoot(end, bow, radius, leaves) {
    function axis(t) {
      return end
        .clone()
        .multiplyScalar(t)
        .addScaledVector(bow, sin(PI * t));
    }
    plant.grid(9, 6, (i, j) => {
      const a = (tau * j) / 6;
      const r = radius * (1 - i * 0.04);
      return plant.vertex(
        axis(i / 9).add(V(r * cos(a), 0, r * sin(a))),
        0x99_51_26,
        0.58 + i * 0.081
      );
    });
    for (let k = 0; k < leaves; k += 1) {
      const base = axis(0.1 + (0.51 * k) / leaves);
      const a = 2.55 * k + index * 0.77 + random();
      const length =
        ((0.52 + random() * 0.26) * (1 - (0.38 * k) / leaves) * radius) / 0.032;
      const tip = 0.27 + random() * 0.52;
      plant.grid(6, 2, (i, j) => {
        const t = i / 6;
        const w = (j - 1) * sin(PI * t) ** 0.83 * 0.166;
        const lift =
          t * tip + 0.21 * sin(PI * t) + 0.32 * Math.abs(w) + w * 0.52 * cos(a);
        const p = V(cos(a) * t - sin(a) * w, lift, sin(a) * t + cos(a) * w);
        return plant.vertex(
          p.multiplyScalar(length).add(base),
          j === 1 ? 0xe3_9b_46 : 0x91_48_14,
          0.38 + 0.82 * t
        );
      });
    }
  }

  function flower(center, size, normal, main, palette) {
    const x = up.clone().cross(normal).normalize();
    const y = normal.clone().cross(x);
    function local(u, v, z) {
      return center
        .clone()
        .addScaledVector(x, u * size)
        .addScaledVector(y, v * size)
        .addScaledVector(normal, z * size);
    }
    const count = main ? 13 + (index % 3) : 10;
    const phase = random() * tau;
    for (let k = 0; k < count; k += 1) {
      const angle = phase + (tau * (k + 0.15 * random())) / count;
      const length = 0.535 + random() * 0.094;
      const width = 0.082 + random() * 0.032;
      const curl = random() * 0.16 - 0.12;
      const twist = random() * 0.38 - 0.19;
      const shade = 0.76 + 0.34 * random();
      petals.grid(4, 4, (i, j) => {
        const t = i / 4;
        const across = (j - 2) / 2;
        const a = angle + twist * t;
        const r =
          0.105 +
          (length - 0.105) * [0, 0.31, 0.68, 0.9, 1][i] -
          (i === 4 ? [0.044, 0, 0.017, 0, 0.044][j] : 0);
        const w = width * across * [0.38, 0.8, 1, 0.91, 0.65][i];
        const z =
          0.039 * sin(PI * t) +
          curl * t * t +
          0.03 * across * across +
          t * (k % 2 ? 0.014 : -0.048) +
          twist * w;
        return petals.vertex(
          local(r * cos(a) - w * sin(a), r * sin(a) + w * cos(a), z),
          palette[i],
          shade * (j === 2 ? 0.87 : 1)
        );
      });
    }
    plant.oval(
      local(0, 0, -0.04),
      0.146 * size,
      0.139 * size,
      0.11 * size,
      0x76_36_09
    );
    plant.oval(
      local(0, 0, 0.055),
      0.194 * size,
      0.185 * size,
      0.168 * size,
      0x33_13_08
    );
    // Spiral rows of tiny florets catch the light around the dark cone.
    const n = main ? 61 : 21;
    for (let k = 0; k < n; k += 1) {
      const a = k * 2.39996;
      const r = 0.183 * Math.sqrt((k + 1) / n);
      const p = local(
        r * cos(a),
        r * sin(a),
        0.055 + 0.165 * Math.sqrt(1 - (r / 0.19) ** 2)
      );
      const d = size * (0.014 + random() * 0.009);
      plant.oval(p, d, d, d, r > 0.151 ? 0xff_b3_39 : 0x85_38_07, seed);
    }
    if (main) {
      head.position.copy(local(0, 0, 0.32));
      const light = new T.Mesh(
        bead,
        new T.MeshBasicMaterial({ color: 0xff_ee_97 })
      );
      light.userData.fixed = true;
      light.position.copy(local(0, 0, 0.224));
      const bloom = new T.Sprite(
        new T.SpriteMaterial({
          blending: T.AdditiveBlending,
          color: 0xff_98_19,
          depthWrite: false,
          map: glowMap(),
          transparent: true,
        })
      );
      bloom.position.copy(local(0, 0, 0.37));
      bloom.scale.setScalar(1.9 * size);
      root.add(light, bloom, head);
      return (nectar) => {
        light.visible = bloom.visible = nectar > 0;
        light.scale.setScalar(size * 0.137 * Math.sqrt(nectar));
        bloom.material.opacity = nectar;
      };
    }
    return null;
  }

  const apex = V(-sign * (0.08 + random() * 0.18), height, 0.04);
  shoot(apex, V(sign * 0.11, 0, -0.11), 0.032, 6);
  const setLight = flower(
    apex,
    0.95 + random() * 0.1,
    V(0.42 * random() - 0.21, 0.48 + random() * 0.41, 1).normalize(),
    true,
    ivory ? cream : warm
  );
  const side = V(sign * (0.49 + random() * 0.24), height * 0.61, 0.16);
  shoot(side, V(sign * 0.06, 0, -0.075), 0.023, 4);
  flower(
    side,
    0.52,
    V(sign * 0.56, 0.62, 1).normalize(),
    false,
    index % 3 === 2 ? cream : warm
  );
  const bud = V(-sign * 0.62, height * 0.49, -0.19);
  shoot(bud, V(-sign * 0.135, 0, 0.06), 0.019, 3);
  plant.oval(bud, 0.087, 0.126, 0.087, 0x70_33_11);
  petals.oval(bud.clone().add(V(0, 0.094, 0)), 0.067, 0.093, 0.065, 0xff_bb_36);
  root.add(plant.build(earth), petals.build(silk));

  function animate(t, nectar, gust, growth) {
    const phase = t * 1.85 + index * 2.4;
    root.visible = growth > 0;
    root.scale.setScalar(growth);
    root.rotation.z = gust * (0.062 * sin(phase) + 0.024 * sin(phase * 1.73));
    root.rotation.x = gust * 0.034 * cos(phase * 0.83);
    setLight(nectar);
  }
  animate(0, 0, 0, 1);
  return { animate, head, root };
}
