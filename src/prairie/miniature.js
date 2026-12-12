import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

import { makeApproach } from "./approach.js";
import { createMeadow } from "./meadow.js";
import { addRail } from "./rail.js";

const { PI, sin, cos, min, max, sqrt, pow, abs, hypot } = Math;
const TAU = 2 * PI;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const clamp = (t, a = 0, b = 1) => min(b, max(a, t));
const smooth = (x) => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;
let seed = 3411;
function rand() {
  seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0;
  return seed / 4_294_967_296;
}
const pick = (a) => a[Math.floor(rand() * a.length)];
const $ = (q) => document.querySelector(q);
const amber = 0xff_b4_44;
const bright = 0xff_ed_9e;
const ink = 0x19_0f_09;
const mats = new Map();
function mat(h, em = false) {
  if (h.isMaterial) {
    return h;
  }
  const key = `${h}-${em}`;
  if (!mats.has(key)) {
    mats.set(
      key,
      em
        ? new T.MeshBasicMaterial({ color: h })
        : new T.MeshStandardMaterial({
            color: h,
            flatShading: true,
            metalness: 0.09,
            roughness: 0.79,
          })
    );
  }
  return mats.get(key);
}
const gold = mat(amber, true);
const light = mat(bright, true);
const put = (parent, o, x, y, z) => {
  parent.add(o);
  o.position.set(x, y, z);
  return o;
};
const group = (parent, x = 0, y = 0, z = 0) =>
  put(parent, new T.Group(), x, y, z);
const boxGeo = new T.BoxGeometry(1, 1, 1);
const ballGeo = mergeVertices(
  new T.IcosahedronGeometry(1, 1).deleteAttribute("uv")
);
function mesh(p, geo, m, x, y, z) {
  return put(p, new T.Mesh(geo, mat(m)), x, y, z);
}
function box(p, x, y, z, sx, sy, sz, m) {
  const a = mesh(p, boxGeo, m, x, y, z);
  a.scale.set(sx, sy, sz);
  return a;
}
function ball(p, x, y, z, sx, sy, sz, m) {
  const a = mesh(p, ballGeo, m, x, y, z);
  a.scale.set(sx, sy, sz);
  return a;
}
function cyl(p, x, y, z, r, h, m, r2 = r, n = 16) {
  return mesh(p, new T.CylinderGeometry(r2, r, h, n), m, x, y, z);
}
function ring(p, x, y, z, r, t, c, hor = false) {
  const o = mesh(p, new T.TorusGeometry(r, t, 6, 56), c, x, y, z);
  if (hor) {
    o.rotation.x = PI * 0.5;
  }
  return o;
}
function rod(p, a, b, r, m, n = 6) {
  const d = b.clone().sub(a);
  const c = cyl(
    p,
    (a.x + b.x) / 2,
    (a.y + b.y) / 2,
    (a.z + b.z) / 2,
    r,
    d.length(),
    m,
    r,
    n
  );
  c.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  return c;
}
// Bake static colored geometry into two draw calls per assembly.
function batch(parent, side = T.DoubleSide) {
  parent.updateWorldMatrix(true, true);
  const inverse = parent.matrixWorld.clone().invert();
  for (const em of [false, true]) {
    const pos = [];
    const col = [];
    const index = [];
    const remove = [];
    parent.traverse((o) => {
      if (
        !o.isMesh ||
        !o.geometry ||
        o.material.transparent ||
        !!o.material.isMeshBasicMaterial !== em ||
        o.userData.fixed
      ) {
        return;
      }
      const model = new T.Matrix4().multiplyMatrices(inverse, o.matrixWorld);
      const q = V();
      const base = pos.length / 3;
      const attr = o.geometry.attributes.position;
      const c = o.material.color;
      for (let i = 0; i < attr.count; i += 1) {
        q.fromBufferAttribute(attr, i).applyMatrix4(model);
        pos.push(q.x, q.y, q.z);
        col.push(c.r, c.g, c.b);
      }
      if (o.geometry.index) {
        for (const i of o.geometry.index.array) {
          index.push(i + base);
        }
      } else {
        for (let i = 0; i < attr.count; i += 1) {
          index.push(i + base);
        }
      }
      remove.push(o);
    });
    if (!pos.length) {
      continue;
    }
    for (const o of remove) {
      o.removeFromParent();
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    geo.setIndex(index);
    const m = em
      ? new T.MeshBasicMaterial({ side, vertexColors: true })
      : new T.MeshStandardMaterial({
          flatShading: true,
          roughness: 0.91,
          side,
          vertexColors: true,
        });
    mesh(parent, geo, m, 0, 0, 0).userData.fixed = true;
  }
  return parent;
}
function textureGlow() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  [
    [0, 1],
    [0.11, 0.74],
    [0.28, 0.33],
    [0.56, 0.098],
    [1, 0],
  ].forEach(([x, v]) => {
    grad.addColorStop(x, `rgba(255,255,255,${v})`);
  });
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
}
let disc;
function glow(p, x, y, z, r, opacity = 0.52, c = 0xff_97_23) {
  const m = new T.SpriteMaterial({
    blending: T.AdditiveBlending,
    color: c,
    depthWrite: false,
    map: disc,
    opacity,
    transparent: true,
  });
  const g = put(p, new T.Sprite(m), x, y, z);
  g.scale.set(r, r, 1);
  return g;
}
function shade(parent, x, z, w, d, height = 0.025, strength = 0.95) {
  const m = new T.MeshBasicMaterial({
    color: 0x08_05_03,
    depthWrite: false,
    map: disc,
    opacity: strength,
    transparent: true,
  });
  const shadow = mesh(parent, new T.PlaneGeometry(w, d), m, x, height, z);
  shadow.rotation.x = -PI / 2;
  return shadow;
}
function skyDome(root) {
  const geom = new T.SphereGeometry(170, 48, 28);
  const material = new T.ShaderMaterial({
    depthWrite: false,
    fragmentShader: `
  varying vec3 v;uniform float time,night,elevation;
  float hash(vec2 p){vec3 p3=fract(p.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
  float noise(vec2 p){vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
  void main(){
   vec3 d=normalize(v);
   float y=d.y+mix(.045,.305,elevation);
   vec3 sky=mix(vec3(.045,.028,.017),vec3(.112,.057,.03),.5+.5*sin(4.*y));
   float a=atan(d.x,-d.z);
   vec2 p=vec2(a*6.,y*42.+sin(a*7.)*.89);
   float n=noise(p)*.6+noise(p*2.1)*.25+noise(p*4.)*.15;
   float layer=exp(-abs(y+.015)*11.);
   sky+=vec3(.87,.37,.046)*layer*(.48+n*.71)*(1.-night*.79);
   sky+=vec3(.43,.19,.037)*smoothstep(.29,.94,n)*exp(-abs(y-.08)*5.8)*(1.-night*.6);
   float m=sin(a*2.5)*.22;
   float milky=exp(-abs(d.y-.46-m)*10.);
   sky+=vec3(.36,.19,.063)*milky*n*(.64+night*.88);
   vec3 sun=normalize(mix(vec3(.016,.246,-1.),vec3(.108,-.128,-1.),elevation));
   float r=length(d-sun);
   sky+=vec3(.88,.39,.10)*exp(-r*6.5)*.75;
   float size=mix(.052,.073,elevation);float moon=1.-smoothstep(size,size+.001,r);
   vec3 moonink=vec3(1.,.81,.43)+vec3(.18,.31,.27)*(n-.4);
   sky=mix(sky,moonink,moon);
   float rings=1.-smoothstep(.0003,.00089,min(abs(r-size-.013),abs(r-size-.017)));
   sky+=vec3(.52,.23,.04)*rings;
   sky+=vec3(.52,.207,.03)*exp(-abs(y-.025)*9.)*(1.-elevation);
   sky*=1.-.16*(1.-elevation)*smoothstep(.15,.48,y);
   float grain=hash(floor(gl_FragCoord.xy))-.5;
   float turn=smoothstep(.04,.81,elevation);
  float fold=abs(d.y-.024+.089*sin(6.*a)+.081*cos(a*3.9));
  vec3 dark=vec3(.041,.023,.014)+vec3(.74,.28,.037)*(n*n+.11)*exp(-fold*8.4);
  dark+=vec3(.23,.077,.013)*exp(-15.*abs(fold-.16))*n;
  dark+=vec3(.15,.05,.005)*n*n;
  sky=mix(dark,sky,turn);
  sky+=grain*.042;
   gl_FragColor=vec4(sky,1.);
  }`,
    side: T.BackSide,
    uniforms: {
      elevation: { value: 0 },
      night: { value: 0 },
      time: { value: 0 },
    },
    vertexShader:
      "varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
  });
  const dome = mesh(root, geom, material, 0, 0, 0);
  dome.renderOrder = -20;
  const stars = group(root);
  const vertices = [];
  const colors = [];
  for (let k = 0; k < 5900; k += 1) {
    const a = TAU * rand();
    const el =
      k < 2750
        ? Math.asin(rand() * 1.98 - 0.98)
        : 0.47 +
          0.21 * sin(a * 2.5) +
          (0.17 + 0.25 * rand()) * (rand() + rand() - 1);
    const x = sin(a) * cos(el);
    const y = sin(el);
    const z = -cos(a) * cos(el);
    if (hypot(x - 0.108, y + 0.128, z + 1) < 0.078) {
      continue;
    }
    vertices.push(x * 91, y * 91, z * 91);
    const c = 0.12 + 0.88 * pow(rand(), 3);
    colors.push(c, c * 0.71, c * 0.37);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  stars.add(
    new T.Points(
      g,
      new T.PointsMaterial({
        blending: T.AdditiveBlending,
        depthWrite: false,
        size: 1.83,
        sizeAttenuation: false,
        transparent: true,
        vertexColors: true,
      })
    )
  );
  const diamonds = group(stars);
  for (let i = 0; i < 146; i += 1) {
    const a = rand() * TAU;
    const h = rand() * 1.8 - 0.85;
    const x = 87 * cos(h) * sin(a);
    const z = -87 * cos(h) * cos(a);
    const y = 87 * sin(h);
    const v = group(diamonds, x, y, z);
    v.lookAt(0, 0, 0);
    const s = 0.11 + 0.32 * pow(rand(), 3);
    const shape = new T.Shape();
    shape.moveTo(0, s * 1.8);
    shape.lineTo(s * 0.13, s * 0.19);
    shape.lineTo(s, 0);
    shape.lineTo(s * 0.13, -s * 0.17);
    shape.lineTo(0, -s * 1.8);
    shape.lineTo(-s * 0.13, -s * 0.17);
    shape.lineTo(-s, 0);
    shape.lineTo(-s * 0.13, s * 0.19);
    shape.closePath();
    mesh(v, new T.ShapeGeometry(shape), light, 0, 0, 0);
  }
  batch(diamonds);
  return (camera, time, night, elevation) => {
    material.uniforms.elevation.value = elevation;
    dome.position.copy(camera.position);
    stars.position.copy(camera.position);
    material.uniforms.night.value = night;
    material.uniforms.time.value = time;
  };
}
function yAt(x, z) {
  const r = hypot(x / 11, z / 7.65);
  const wave =
    sin(0.52 * x + z * 0.65) * 0.18 +
    0.22 * cos(0.92 * z - 0.23 * x) +
    0.1 * sin(1.6 * x + 0.56 * z);
  const hill =
    1.25 * Math.exp(-((x - 6.2) ** 2 + (z + 1.75) ** 2) / 8.4) +
    0.4 * Math.exp(-((x + 6.1) ** 2 + (z + 1.9) ** 2) / 9);
  const outside = smooth((r - 1.08) / 0.25);
  const inside =
    smooth((0.95 - r) / 0.145) *
    smooth(Math.max(abs(x) - 2.8, abs(z + 0.82) - 3.25) / 0.9);
  return (wave + hill) * inside + outside * (wave - 0.34);
}
function land(parent) {
  const model = group(parent);
  const pos = [];
  const colors = [];
  const idx = [];
  const n = 110;
  const rows = 39;
  const brick = new T.Color();
  for (let i = 0; i <= rows; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const a = (j / n) * TAU;
      const r = i / rows;
      const off =
        1 +
        pow(r, 8) *
          (0.025 * sin(7 * a) +
            0.018 * cos(11 * a) +
            0.017 * sin(15 * a) +
            0.007 * rand());
      const x = 14.1 * r * off * cos(a);
      const z = 10.25 * r * off * sin(a);
      const y = yAt(x, z);
      pos.push(x, y, z);
      const field = Math.sin(x * 0.67 + z * 0.38) * 0.085;
      brick
        .set(pick([0x80_50_1e, 0x9e_66_26, 0x69_41_1c, 0x68_3e_11, 0x72_45_1e]))
        .multiplyScalar(0.86 + field);
      colors.push(brick.r, brick.g, brick.b);
      if (i) {
        const a = (i - 1) * n + j;
        const b = (i - 1) * n + ((j + 1) % n);
        idx.push(a, b, a + n, b, b + n, a + n);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(idx);
  geometry.computeVertexNormals();
  mesh(
    parent,
    geometry,
    new T.MeshStandardMaterial({
      flatShading: true,
      roughness: 1,
      side: T.DoubleSide,
      vertexColors: true,
    }),
    0,
    0,
    0
  );
  const cliff = group(parent);
  for (let j = 0; j < n; j += 1) {
    const k = (rows * n + j) * 3;
    const x = pos[k];
    const z = pos[k + 2];
    const y = pos[k + 1];
    const drop = 1.25 + rand() * 1.22 + 0.29 * sin(j * 0.56);
    const a = Math.atan2(z * 1.6, x);
    const c = cyl(
      cliff,
      x * 0.968,
      y - drop * 0.5 - 0.015,
      z * 0.968,
      0.42 + rand() * 0.25,
      drop,
      pick([0x39_23_13, 0x45_26_12, 0x21_14_0f, 0x2c_1c_0c, 0x3f_28_19]),
      0.72,
      6
    );
    c.rotation.y = a * 0.7;
    if (j % 3 === 0) {
      cyl(
        cliff,
        x * 0.966,
        y - 0.14,
        z * 0.966,
        0.713,
        0.15,
        0x9a_5a_1d,
        0.71,
        6
      );
    }
    if (j % 7 === 0) {
      cyl(cliff, x * 0.963, y - 0.19, z * 0.963, 0.717, 0.022, gold, 0.732, 6);
    }
  }
  for (let j = 0; j < 146; j += 1) {
    const a = TAU * rand();
    const r = rand() ** 0.48;
    const x = r * cos(a) * 12.9;
    const z = r * sin(a) * 9;
    const h = 0.9 + (1 - r) * 4.3 + rand() * 1.43;
    cyl(
      cliff,
      x,
      -0.42 - h * 0.5,
      z,
      0.14 + rand() * 0.4,
      h,
      pick([0x24_15_0f, 0x17_0e_07, 0x39_25_19, 0x34_1e_10]),
      1.65,
      5
    );
  }
  batch(cliff, T.FrontSide);
  const bottom = group(parent);
  for (let i = 0; i < 85; i += 1) {
    const a = TAU * rand();
    const r = sqrt(rand()) * 15;
    const x = cos(a) * r;
    const z = sin(a) * r * 0.81;
    const y = -3.5 - rand() * 7;
    const sz = 0.04 + rand() ** 2 * 0.34;
    const o = mesh(
      bottom,
      new T.OctahedronGeometry(sz),
      i % 8 ? 0x47_2b_10 : gold,
      x,
      y,
      z
    );
    o.scale.y = 2.1;
    o.rotation.z = rand() * 0.48;
  }
  batch(bottom, T.FrontSide);
  // Narrow meandering path, porch to the two outbuildings.
  const path = (a, b, amount, count) => {
    for (let i = 0; i < count; i += 1) {
      const t = i / count;
      const x = mix(a[0], b[0], t) + amount * sin(t * PI);
      const z = mix(a[1], b[1], t) + amount * 0.6 * sin(t * TAU);
      const g = cyl(
        model,
        x,
        yAt(x, z) + 0.025,
        z,
        0.3 + rand() * 0.15,
        0.057,
        pick([0xb5_84_4a, 0x98_63_25, 0xad_72_41]),
        0.35,
        8
      );
      g.scale.z = 0.81;
      g.rotation.y = rand() * 0.46;
    }
  };
  path([0.43, 2.95], [0.22, 7.1], 0.49, 13);
  path([0.75, 4.4], [6.3, 0.5], 0.45, 20);
  path([0.6, 4.1], [-6.48, -0.45], -0.3, 26);
  const fence = (x, z, step, n) => {
    let v;
    for (let j = 0; j <= n; j += 1) {
      const px = x + j * step;
      const py = yAt(px, z);
      const p = V(px, py, z);
      box(model, px, py + 0.36, z, 0.102, 0.76, 0.11, 0x4d_29_10);
      box(model, px, py + 0.76, z, 0.144, 0.08, 0.15, 0xdf_9d_4c);
      if (v) {
        for (const h of [0.29, 0.57]) {
          rod(
            model,
            v.clone().add(V(0, h)),
            p.clone().add(V(0, h)),
            0.049,
            0xbb803b,
            4
          );
        }
      }
      v = p;
    }
  };
  fence(-6.8, 4.37, 1.06, 5);
  fence(2.65, 4.72, 1.11, 3);
  fence(-4.28, -4.85, 1.17, 7);
  function pine(x, z, h) {
    const y = yAt(x, z);
    cyl(
      model,
      x,
      y + h * 0.32,
      z,
      h * 0.059,
      h * 0.64,
      0x35_1f_13,
      h * 0.038,
      6
    );
    const tint = pick([
      [0x2b_21_14, 0x47_35_1a, 0x68_47_23],
      [0x4e_2a_0b, 0x93_57_1b, 0xc6_7a_22],
      [0x2b_1d_14, 0x40_2d_14, 0x56_44_1b],
    ]);
    for (let b = 0; b < 3; b += 1) {
      const v = cyl(
        model,
        x,
        y + h * (0.427 + b * 0.204),
        z,
        h * (0.284 - b * 0.048),
        h * (0.54 - b * 0.038),
        tint[b],
        0.012,
        8
      );
      v.rotation.y = rand() * TAU;
      v.rotation.z = (rand() - 0.5) * 0.095;
    }
  }
  for (let i = 0; i < 112; i += 1) {
    const a = TAU * rand();
    const r = 1.176 + rand() * 0.056;
    const x = 11 * r * cos(a);
    const z = 7.65 * r * sin(a);
    if (z > 3.5 && abs(x) < 9.5) {
      continue;
    }
    const h = 0.46 + pow(rand(), 1.65) * 1.55 * clamp((5 - z) / 9, 0.26, 1);
    pine(x, z, h);
  }
  for (let i = 0; i < 42; i += 1) {
    const x = rand() * 13 - 6.5;
    const z = -6 + rand() * 1.7;
    if (hypot(x / 11, z / 7.65) > 0.625) {
      continue;
    }
    pine(x, z, 1.37 + rand() * 2.45);
  }
  for (let i = 0; i < 340; i += 1) {
    const a = TAU * rand();
    const r = 1.1 + rand() * 0.147;
    const x = 11 * r * cos(a);
    const z = 7.65 * r * sin(a);
    const s = 0.13 + rand() ** 2 * 0.42;
    ball(
      model,
      x,
      yAt(x, z) + s * 0.24,
      z,
      s,
      s * (0.4 + rand() * 0.6),
      s * 0.8,
      pick([0xd3_8c_2a, 0x57_36_1d, 0x4c_37_1c, 0x68_4b_24, 0x9a_5f_1b])
    );
  }
  for (const [x, z] of [
    [-4.3, -0.9],
    [-3.75, 1.02],
    [3.8, -1.86],
    [7.66, 1.59],
    [-8.5, -0.56],
    [-7.5, 1.5],
    [8.3, -0.5],
    [3.1, -3.75],
  ]) {
    const y = yAt(x, z);
    const h = 2.2 + rand() * 1.19;
    cyl(model, x, y + h * 0.29, z, 0.116, h * 0.58, 0x36_1d_0c, 0.088, 8);
    for (let i = 0; i < 16; i += 1) {
      const t = i * 2.4;
      const r = rand() * 0.82;
      const q = V(
        x + sin(t) * r,
        y + h * (0.54 + rand() * 0.4),
        z + cos(t) * r
      );
      rod(model, V(x, y + h * 0.24, z), q, 0.043, 0x41_22_11);
      ball(
        model,
        q.x,
        q.y,
        q.z,
        0.51,
        0.58,
        0.48,
        pick([0xea_8d_18, 0xa4_50_0e, 0x76_41_11, 0xbd_69_0b, 0xcb_77_10])
      );
    }
  }
  batch(model, T.FrontSide);
  // Wind bends the tips of each blade independently in the vertex shader.
  const grass = [];
  const tones = [];
  const flex = [];
  for (let i = 0; i < 13_800; i += 1) {
    const a = rand() * TAU;
    const r = sqrt(rand()) * 1.245;
    const x = 11 * r * cos(a);
    const z = 7.65 * r * sin(a);
    if (
      abs(r - 1) < 0.065 ||
      (abs(x) < 2.93 && z < 2.45 && z > -3.1) ||
      (abs(x - 0.7) < 0.51 && z > 2) ||
      (x < 1 && x > -6.5 && abs(z - (3.93 + x * 0.63)) < 0.53) ||
      (x > 1 && x < 6.6 && abs(z - (5.05 - 0.68 * x)) < 0.68)
    ) {
      continue;
    }
    const y = yAt(x, z);
    const sz = (0.27 + rand() * 0.58) * (z > 3 ? 0.65 : 1);
    const w = 0.015 + rand() * 0.027;
    const color = new T.Color(
      pick([
        0xcb_84_2d, 0x96_60_22, 0xd8_95_2d, 0xff_bc_48, 0x85_57_1a, 0xed_d0_7f,
      ])
    );
    grass.push(
      x - w,
      y - 0.09,
      z,
      x + w,
      y - 0.09,
      z + 0.028,
      x + 0.058,
      y + sz,
      z - 0.01
    );
    flex.push(0, 0, sz);
    for (const k of [0.24, 0.32, 1]) {
      tones.push(color.r * k, color.g * k, color.b * k);
    }
  }
  const v = new T.BufferGeometry();
  v.setAttribute("position", new T.Float32BufferAttribute(grass, 3));
  v.setAttribute("color", new T.Float32BufferAttribute(tones, 3));
  v.setAttribute("flex", new T.Float32BufferAttribute(flex, 1));
  const grassMat = new T.ShaderMaterial({
    fragmentShader: `
 varying vec3 col;void main(){gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
    side: T.DoubleSide,
    uniforms: { gust: { value: 0 }, t: { value: 0 } },
    vertexColors: true,
    vertexShader: `
 attribute float flex;uniform float t,gust;varying vec3 col;
 void main(){vec3 p=position;float wave=sin(p.x*1.47-p.z*.38-t*2.86)+sin(p.z*2.3+t*1.65)*.38;
 p.x+=flex*(.07*wave+gust*(.48+wave*.27));p.y-=gust*flex*(.125+.085*wave);col=color*(.7+gust*.54+.18*wave);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
  });
  mesh(parent, v, grassMat, 0, 0, 0);
  return (t, g) => {
    grassMat.uniforms.t.value = t;
    grassMat.uniforms.gust.value = g;
  };
}
function windmill(parent) {
  const x = -6.38;
  const z = -1.92;
  const root = group(parent, x, yAt(x, z), z);
  root.rotation.y = 0.28;
  const tower = group(root);
  const bronze = 0x9e_62_2f;
  const steel = 0x37_20_19;
  for (let side = 0; side < 4; side += 1) {
    const p = group(tower);
    p.rotation.y = (side * PI) / 2;
    const corner = (y, k) => V(k * (1 - y * 0.132), y, 1 - y * 0.132);
    rod(p, corner(0, 1), corner(6.28, 1), 0.071, steel, 8);
    for (let j = 0; j < 5; j += 1) {
      const h = j * 1.17;
      rod(p, corner(h, 1), corner(h, -1), 0.048, bronze);
      rod(p, corner(h, 1), corner(h + 1.17, -1), 0.031, bronze);
      rod(p, corner(h, -1), corner(h + 1.17, 1), 0.035, steel);
      ball(p, ...corner(h, 1).toArray(), 0.09, 0.09, 0.09, 0xee_aa_47);
    }
    box(p, 1, 0, 1, 0.25, 0.16, 0.25, 0x58_32_19);
  }
  for (let i = 0; i < 18; i += 1) {
    box(tower, 0, 0.28 + i * 0.264, 0.13, 0.46, 0.045, 0.05, 0x81_53_25);
  }
  for (const i of [-1, 1]) {
    box(tower, i * 0.232, 2.53, 0.12, 0.047, 5, 0.06, steel);
  }
  box(tower, 0, 4.89, 0, 1.55, 0.17, 1.52, 0x72_45_18);
  box(tower, 0, 4.98, 0, 1.56, 0.039, 1.55, 0xdc_96_33);
  cyl(tower, 0, 5.54, 0, 0.128, 1.29, bronze);
  rod(tower, V(0, 6.21, -2.7), V(0, 6.21, 0.88), 0.093, steel);
  box(tower, 0, 6.23, -2.29, 0.092, 0.91, 1.06, 0x92_53_20);
  for (const a of [-1, 1]) {
    box(tower, 0, 6.23 + a * 0.34, -2.29, 0.102, 0.046, 1.06, gold);
  }
  ball(tower, 0, 6.22, -0.013, 0.32, 0.36, 0.56, 0x4e_35_23);
  batch(tower, T.FrontSide);
  shade(root, 0, 0, 3.42, 3.42);
  const rotor = group(root, 0, 6.21, 0.91);
  ring(rotor, 0, 0, 0, 1.23, 0.035, 0x56_30_13);
  ring(rotor, 0, 0, 0, 2.35, 0.035, 0x96_59_13);
  for (let i = 0; i < 18; i += 1) {
    const p = group(rotor);
    p.rotation.z = (i / 18) * TAU;
    rod(p, V(0, 0, 0.012), V(0, 2.4, 0.025), 0.032, bronze);
    const a = 0.133;
    const sail = group(p, 0, 1.78, 0);
    sail.rotation.y = 0.49;
    const geo = new T.BufferGeometry();
    geo.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        [-0.145, -0.62, 0, 0.145, -0.62, 0, 0.34, 0.62, 0, -0.34, 0.62, 0],
        3
      )
    );
    geo.setIndex([0, 1, 2, 2, 3, 0]);
    geo.computeVertexNormals();
    mesh(sail, geo, i % 3 ? 0xba_76_2f : 0xe9_b3_5f, 0, 0, 0);
    box(sail, 0, 0.52, 0, 0.658, 0.057, 0.04, i % 3 ? gold : light);
    box(sail, -0.215, 0, 0.014, 0.037, 1.25, 0.042, 0x66_38_18).rotation.z = a;
    box(sail, 0, -0.43, 0.008, 0.339, 0.027, 0.046, 0xf7_c3_77);
  }
  for (const [r, z, c] of [
    [0.49, 0.05, 0x67_3d_15],
    [0.36, 0.11, 0xb8_7a_3d],
    [0.23, 0.17, 0xff_b8_4a],
    [0.15, 0.225, gold],
  ]) {
    cyl(rotor, 0, 0, z, r, 0.14, c).rotation.x = PI / 2;
  }
  batch(rotor);
  glow(rotor, 0, 0, 0.35, 1.22, 0.53);
  return { center: V(x + 0.28, 6.21 + root.position.y, z + 0.89), root, rotor };
}
function observatory(parent) {
  const x = 6.05;
  const z = -1.5;
  const ground = yAt(x, z);
  const root = group(parent, x, ground, z);
  root.rotation.y = -0.4;
  const base = group(root);
  const edge = 0xb2_7b_43;
  const dark = 0x41_28_17;
  cyl(base, 0, 1.1, 0, 1.73, 2.53, 0x68_3d_20, 1.63, 32);
  for (let i = 0; i < 24; i += 1) {
    const p = group(base);
    p.rotation.y = (i * TAU) / 24;
    box(p, 0, 1.26, 1.672, 0.059, 2.33, 0.08, i % 2 === 0 ? edge : dark);
    if (i % 2 !== 1) {
      continue;
    }
    for (let k = 0; k < 2; k += 1) {
      box(
        p,
        (k - 0.5) * 0.18,
        1.6,
        1.671,
        0.155,
        0.54,
        0.085,
        i % 4 === 3 ? gold : light
      );
    }
    box(p, 0, 1.59, 1.743, 0.49, 0.048, 0.061, 0x49_26_0e);
  }
  for (const h of [0.06, 0.4, 1.08, 2.09, 2.48]) {
    cyl(base, 0, h, 0, 1.8, 0.118, dark, 1.8, 40);
    cyl(base, 0, h + 0.065, 0, 1.786, 0.036, edge, 1.786, 40);
  }
  for (let i = 0; i < 5; i += 1) {
    box(base, 0, 0.09 * i - 0.02, 2.24 - i * 0.145, 1, 0.13, 0.3, 0x8e_59_2a);
  }
  box(base, 0, 0.95, 1.709, 0.78, 1.45, 0.146, dark);
  box(base, 0, 0.91, 1.795, 0.565, 1.12, 0.056, 0x99_50_1c);
  box(base, 0, 1.218, 1.83, 0.345, 0.358, 0.045, gold);
  cyl(base, 0, 2.4, 0, 1.91, 0.115, dark, 1.9, 48);
  ring(base, 0, 2.43, 0, 1.9, 0.03, gold, true);
  batch(base, T.FrontSide);
  const halves = [];
  for (const side of [-1, 1]) {
    const half = group(root, 0, 2.49, 0);
    halves.push(half);
    const start = side < 0 ? -PI / 2 : PI / 2;
    for (let i = 0; i < 9; i += 1) {
      const a = start + (i * PI) / 9;
      const cap = new T.SphereGeometry(1.73, 5, 14, a, PI / 9, 0, PI / 2);
      mesh(half, cap, i % 2 ? 0x86_50_26 : 0x71_37_13, 0, 0, 0);
      for (let j = 0; j < 9; j += 1) {
        const pos = (t) =>
          V(-1.755 * cos(a) * sin(t), 1.755 * cos(t), 1.755 * sin(a) * sin(t));
        rod(
          half,
          pos((j * PI) / 18),
          pos(((j + 1) * PI) / 18),
          0.028,
          0xc2_89_42
        );
      }
    }
    batch(half);
  }
  const scope = group(root, 0, 2.778, 0.15);
  for (const [z, r, h, c] of [
    [0, 0.265, 2.42, 0x40_23_1b],
    [1, 0.334, 1.04, 0xa1_65_28],
    [1.57, 0.404, 0.2, 0xe1_a1_49],
    [1.69, 0.347, 0.04, 0x17_10_0b],
    [1.714, 0.227, 0.03, light],
    [-1.36, 0.12, 0.47, 0x2e_22_16],
    [-1.56, 0.19, 0.07, edge],
  ]) {
    cyl(scope, 0, 0, z, r, h, c, r, 24).rotation.x = PI / 2;
  }
  for (let j = 0; j < 5; j += 1) {
    ring(scope, 0, 0, -1.13 + j * 0.385, 0.277, 0.027, edge);
  }
  batch(scope, T.FrontSide);
  glow(scope, 0, 0, 1.825, 1.28, 0.81);
  const lightBeam = mesh(
    scope,
    new T.ConeGeometry(0.79, 11, 24, 1, true),
    new T.MeshBasicMaterial({
      blending: T.AdditiveBlending,
      color: 0xe7_9c_4a,
      depthWrite: false,
      opacity: 0.025,
      side: T.DoubleSide,
      transparent: true,
    }),
    0,
    0,
    7.12
  );
  lightBeam.rotation.x = -PI / 2;
  function run(t, v) {
    halves[0].position.x = -v * 1.45;
    halves[1].position.x = v * 1.45;
    halves[0].position.y = halves[1].position.y = 2.49 - 0.75 * v;
    scope.rotation.x = -v * 1.06;
    scope.rotation.y = -v * 0.44;
    lightBeam.visible = v > 0.76;
  }
  return { place: V(x, ground + 2.3, z), root, run };
}
function makeCat(xyz, tri) {
  const vertices = [];
  for (const index of tri) {
    const k = index * 5;
    if (xyz[k + 3] !== 4) {
      continue;
    }
    vertices.push(xyz[k] + 0.21, xyz[k + 2], -xyz[k + 1] - 0.33);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.computeVertexNormals();
  return (p, x, y, z, spin, sz, c = 0x0f_0a_07) => {
    const pet = group(p, x, y, z);
    pet.rotation.y = PI + spin;
    pet.scale.setScalar(sz);
    mesh(
      pet,
      geo,
      new T.MeshStandardMaterial({
        color: c,
        roughness: 0.91,
        side: T.DoubleSide,
      }),
      0,
      0,
      0
    );
    for (const i of [-1, 1]) {
      ball(pet, 0.044 * i, 0.476, -0.115, 0.017, 0.011, 0.012, light);
    }
    return pet;
  };
}
function makeStudio(parent, cat) {
  const room = group(parent, 0, 2.815, 0);
  const stuff = group(room);
  const timber = 0x90_50_20;
  const metal = 0x27_17_14;
  box(stuff, 0, 0.006, 0, 5.44, 0.022, 3.93, 0x64_3a_21);
  for (let j = -6; j <= 6; j += 1) {
    box(
      stuff,
      0,
      0.024,
      j * 0.307,
      5.39,
      0.022,
      0.289,
      j % 2 ? 0x9b_5e_28 : 0x76_45_20
    );
  }
  // Low walls, a stack of books, a desk with a warm pool of light.
  box(stuff, 0, 0.65, -1.83, 5.46, 1.31, 0.08, 0x49_28_14);
  for (const h of [0, 0.58, 1.23]) {
    box(stuff, -1.79, h + 0.095, -1.57, 1.48, 0.063, 0.43, 0x98_67_33);
  }
  for (const j of [-1.39, -1.62]) {
    for (let i = 0; i < 10; i += 1) {
      box(
        stuff,
        -2.4 + i * 0.135,
        0.305 + 0.61 * (j === -1.62),
        j,
        0.113,
        0.28 + rand() * 0.21,
        0.2,
        pick([0xd58927, 0x352216, 0x964017, 0xf5cc82])
      );
    }
  }
  for (const side of [-1, 1]) {
    box(stuff, -1.78 + side * 0.734, 0.69, -1.584, 0.07, 1.31, 0.5, timber);
  }
  box(stuff, 0.435, 0.835, -0.938, 2.62, 0.117, 1.22, 0xc1_85_40);
  for (const i of [-1, 1]) {
    for (const j of [-1, 1]) {
      box(
        stuff,
        0.43 + i * 1.16,
        0.42,
        -0.94 + j * 0.47,
        0.12,
        0.84,
        0.12,
        metal
      );
    }
  }
  box(stuff, 0.39, 1.045, -1.264, 0.12, 0.41, 0.115, metal);
  box(stuff, 0.39, 1.48, -1.264, 1.46, 0.765, 0.104, 0x1d_17_14);
  box(stuff, 0.39, 1.484, -1.204, 1.374, 0.676, 0.015, mat(0x24_17_0f, true));
  for (let i = 0; i < 10; i += 1) {
    box(
      stuff,
      -0.186 + rand() * 0.3,
      1.724 - i * 0.054,
      -1.19,
      0.06 + rand() * 0.34,
      0.018,
      0.009,
      i % 3 ? gold : light
    );
  }
  box(stuff, 0.917, 1.46, -1.187, 0.196, 0.396, 0.015, gold);
  box(stuff, 0.885, 1.442, -1.17, 0.125, 0.344, 0.015, ink);
  box(stuff, 0.335, 0.94, -0.65, 0.935, 0.092, 0.289, metal);
  for (let i = 0; i < 11; i += 1) {
    for (let j = 0; j < 4; j += 1) {
      box(
        stuff,
        -0.061 + i * 0.075,
        0.997,
        -0.722 + j * 0.055,
        0.063,
        0.025,
        0.047,
        i === 10 ? gold : 0xddd0ae
      );
    }
  }
  cyl(stuff, 1.211, 1.016, -0.728, 0.103, 0.242, 0xe1_a5_56);
  ring(stuff, 1.33, 1.055, -0.745, 0.072, 0.024, 0xe1_a5_56);
  cyl(stuff, 1.211, 1.14, -0.728, 0.083, 0.008, metal);
  box(stuff, 0.39, 0.475, 0.14, 0.72, 0.12, 0.69, 0x35_23_14);
  box(stuff, 0.39, 0.845, 0.434, 0.72, 0.74, 0.091, 0x40_29_1a);
  cyl(stuff, 0.39, 0.255, 0.14, 0.056, 0.43, metal);
  for (let j = 0; j < 5; j += 1) {
    rod(
      stuff,
      V(0.39, 0.107, 0.14),
      V(
        0.39 + 0.4 * cos((j * TAU) / 5),
        0.065,
        0.14 + 0.4 * sin((j * TAU) / 5)
      ),
      0.036,
      metal
    );
  }
  // A little 3D printer with a cat-sized golden model.
  const printer = group(stuff, 2.23, 0.05, -1.01);
  for (const i of [0, 0.31, 1.24]) {
    box(printer, 0, i, 0, 0.812, 0.064, 0.852, metal);
  }
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      box(printer, x * 0.377, 0.645, z * 0.386, 0.045, 1.23, 0.045, 0xa17741);
    }
  }
  box(printer, 0, 0.981, 0, 0.68, 0.071, 0.101, 0x24_17_14);
  cyl(printer, 0.043, 0.884, 0, 0.049, 0.179, gold);
  ring(printer, 0, 0.56, 0, 0.162, 0.029, gold);
  const lamp = group(stuff, -0.553, 0.92, -0.846);
  cyl(lamp, 0, 0.036, 0, 0.19, 0.054, metal);
  rod(lamp, V(), V(-0.13, 0.69, 0), 0.028, metal);
  rod(lamp, V(-0.13, 0.69, 0), V(0.194, 0.86, 0), 0.028, metal);
  cyl(lamp, 0.2, 0.755, 0, 0.234, 0.206, 0xbc_66_30, 0.079);
  ball(lamp, 0.2, 0.641, 0, 0.122, 0.087, 0.12, light);
  cyl(stuff, -1.359, 0.077, 0.61, 0.81, 0.047, 0xa0_4c_16, 0.81, 40);
  ring(stuff, -1.359, 0.114, 0.61, 0.68, 0.033, 0xe5_ac_51, true);
  batch(stuff);
  glow(room, -0.353, 1.55, -0.846, 0.73, 0.72);
  const lamplight = put(
    room,
    new T.PointLight(0xff_ad_4f, 3.8, 4),
    -0.347,
    1.493,
    -0.65
  );
  const cats = [
    cat(room, -1.36, 0.115, 0.61, 0.38, 1.3),
    cat(room, -1.93, 1.345, -1.56, 0.19, 0.91, 0x8d_51_1d),
    cat(room, 1.93, 0.036, 0.73, -0.61, 1.02, 0xd5_a5_59),
  ];
  // Ground the cats on the rug, shelf and floor without a shadow pass.
  const perches = cats.map((pet) => {
    const { x, y, z } = pet.position;
    const size = pet.scale.x;
    return { pet, shadow: shade(room, x, z, size, size * 0.69, y + 0.008), y };
  });
  shade(room, 0.43, -0.88, 4.53, 2.76, 0.042);
  shade(room, 0.39, 0.14, 1.43, 1.32, 0.043);
  return {
    room,
    update(t, hop) {
      for (const [i, { pet, y, shadow }] of perches.entries()) {
        const f = clamp((1 - hop) * 1.57 - i * 0.202);
        const jump = sin(f * PI);
        pet.rotation.y = PI + 0.34 * sin(i * 2 + t * 0.84) + TAU * smooth(f);
        pet.position.y = y + jump * 0.49;
        shadow.material.opacity = 0.93 - jump * 0.64;
      }
      lamplight.intensity = 3.8 + 0.1 * sin(t * 2);
    },
  };
}
// A hand-drawn path is only a guide. Each star chooses a nearby point and
// spirals into place at its own speed. The scene keeps the last drawing.
function starlight(sky, signal) {
  const paper = document.createElement("canvas");
  const ctx = paper.getContext("2d");
  $("#travel").prepend(paper);
  signal.addEventListener(
    "abort",
    () => {
      paper.remove();
    },
    { once: true }
  );
  paper.style.pointerEvents = "none";
  paper.setAttribute("aria-hidden", "true");
  let path = [];
  let length = 0;
  let pen = false;
  function start(x, y) {
    const d = Math.min(2, devicePixelRatio || 1);
    paper.width = innerWidth * d;
    paper.height = innerHeight * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    path = [{ at: 0, x, y }];
    length = 0;
    pen = true;
    ctx.shadowColor = "#ff8b12";
    ctx.shadowBlur = 11;
    ctx.fillStyle = "#ffefbe";
    ctx.lineWidth = 1.18;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#ffe3a3";
  }
  function append(x, y) {
    if (!pen) {
      return;
    }
    if (path.length >= 6000) {
      return;
    }
    const p = path.at(-1);
    const delta = hypot(x - p.x, y - p.y);
    if (delta < 1.8) {
      return;
    }
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(x, y);
    ctx.stroke();
    for (let i = 0; i < delta; i += 3) {
      const k = i / delta;
      const r = Math.floor(length + i) % 23 < 2 ? 3 : 1.22;
      ctx.globalAlpha = rand() * 0.81 + 0.19;
      const m = mix(p.x, x, k);
      const n = mix(p.y, y, k);
      ctx.beginPath();
      ctx.arc(m + rand() * 12 - 6, n + rand() * 12 - 6, r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    length += delta;
    path.push({ at: length, x, y });
  }
  function clean() {
    pen = false;
    ctx.clearRect(0, 0, paper.width, paper.height);
  }
  function finish() {
    clean();
    if (length < 14) {
      return false;
    }
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const { x, y } of path) {
      x0 = min(x, x0);
      y0 = min(y, y0);
      x1 = max(x, x1);
      y1 = max(y, y1);
    }
    const scale = min(2.37 / (y1 - y0), 3.06 / (x1 - x0));
    let j = 1;
    sky.write((f) => {
      const at = length * f;
      while (j + 1 < path.length && path[j].at < at) {
        j += 1;
      }
      const a = path[j - 1];
      const b = path[j];
      const k = (at - a.at) / (b.at - a.at);
      const x = (mix(a.x, b.x, k) - (x0 + x1) / 2) * scale;
      const y = ((y0 + y1) / 2 - mix(a.y, b.y, k)) * scale;
      const scatter = rand() ** 4 * 0.19 + 0.023;
      return V(
        x + (rand() - 0.5) * scatter,
        y + (rand() - 0.5) * scatter,
        0.1 * sin(f * 11) + 0.22 * (rand() - 0.5) + 0.27 * y
      );
    });
    return true;
  }
  return { append, clean, finish, start };
}

function skyAnimals(parent, sample, reduce) {
  const swarm = group(parent);
  const stars = 4100;
  const geo = new T.BufferGeometry();
  const v = new Float32Array(stars * 3);
  const c = new Float32Array(stars * 3);
  const shapes = [[], [], []];
  const random = [];
  const color = new T.Color();
  for (let j = 0; j < stars; j += 1) {
    const p = sample();
    const a = TAU * rand();
    const r = rand() ** 0.63;
    const spin = r * 4.6 + ((j % 3) * TAU) / 3 + 0.6 * rand();
    const e = rand();
    const k = rand();
    shapes[0].push(V((p[0] - 0.061) * 3.33, p[2] * 3.33, -p[1] * 3.33));
    shapes[1].push(
      V(
        1.32 * cos(spin) * r,
        0.52 * sin(spin) * r + cos(spin) * 0.35 * r,
        0.9 * r * sin(spin)
      )
    );
    shapes[2].push(
      V(
        (1.1 + 0.41 * cos(a * 3)) * cos(2 * a) * 0.73 + e * 0.064,
        (1.1 + 0.41 * cos(a * 3)) * sin(2 * a) * 0.73 + k * 0.064,
        0.52 * sin(a * 3)
      )
    );
    random.push(V((e - 0.5) * 5, (rand() - 0.5) * 4, (k - 0.5) * 3.6));
    color
      .set(pick([0xff_9f_1c, 0xff_de_8a, 0xff_f1_cb, 0xff_bf_50, 0xdf_73_1e]))
      .multiplyScalar(0.29 + rand() * 0.69);
    color.toArray(c, j * 3);
  }
  geo.setAttribute("position", new T.BufferAttribute(v, 3));
  geo.setAttribute("color", new T.BufferAttribute(c, 3));
  const m = new T.PointsMaterial({
    blending: T.AdditiveBlending,
    depthWrite: false,
    opacity: 0.96,
    size: 2.36,
    sizeAttenuation: false,
    transparent: true,
    vertexColors: true,
  });
  const cloud = new T.Points(geo, m);
  cloud.frustumCulled = false;
  swarm.add(cloud);
  let idx = 0;
  let change = 0;
  let prev = 0;
  let inkLevel = 0;
  const trace = Array.from({ length: stars }, () => V());
  const speeds = Array.from({ length: stars }, () => rand() * 0.9 + 0.84);
  let tracing = false;
  function write(generate) {
    shapes[3] = Array.from({ length: stars }, (_, j) =>
      generate((j + rand()) / stars)
    );
    for (let j = 0; j < stars; j += 1) {
      trace[j].fromArray(v, j * 3);
    }
    prev = 4;
    shapes[4] = trace;
    idx = 3;
    tracing = true;
    change = 0;
  }
  return {
    draw(t, amount, dt, ratio, overview, portalMark) {
      inkLevel = reduce.matches
        ? Number(tracing && overview)
        : mix(inkLevel, Number(tracing && overview), 1 - Math.exp(-3 * dt));
      const perched = smooth(inkLevel);
      const q = max(amount, perched);
      swarm.visible = q > 0.01;
      if (!swarm.visible) {
        return;
      }
      change = reduce.matches ? 1 : min(1, change + dt * 0.73);
      m.size = ratio * (tracing ? 1.84 - 0.53 * perched : 2.28);
      m.opacity = q * (tracing ? 0.72 - perched * 0.42 : 0.91);
      const next = shapes[idx];
      const old = shapes[prev];
      for (let i = 0; i < stars; i += 1) {
        const f = tracing
          ? smooth(change * speeds[i] * 1.32)
          : smooth(change * 1.57 - (i / stars) * 0.57);
        const s = 1 - q + sin(PI * f) * (tracing ? 0.28 : 0.71);
        const a = old[i];
        const b = next[i];
        const g = random[i];
        v[i * 3] = mix(a.x, b.x, f) + g.x * s;
        v[i * 3 + 1] = mix(a.y, b.y, f) + g.y * s;
        v[i * 3 + 2] = mix(a.z, b.z, f) + g.z * s;
      }
      geo.attributes.position.needsUpdate = true;
      swarm.position.set(
        6 - 6 * perched,
        9.3 - 0.61 * perched,
        -5.6 + 1.87 * perched
      );
      if (portalMark && tracing) {
        swarm.position.lerp(portalMark.pos, portalMark.weight);
      }
      swarm.rotation.set(
        0.04 * sin(t),
        0.23 * sin(t * 0.85) + (idx === 2 ? t * 0.32 : 0),
        0.04 * sin(t * 0.5)
      );
      if (portalMark) {
        swarm.rotation.y = mix(swarm.rotation.y, 0.976, portalMark.weight);
      }
      swarm.scale.setScalar(
        (1.93 - 0.73 * perched) * (1 - 0.29 * (portalMark?.weight ?? 0))
      );
    },
    ink: () => (tracing ? shapes[3] : null),
    next() {
      prev = idx;
      idx = idx === 3 ? 0 : (idx + 1) % 3;
      tracing = false;
      change = 0;
    },
    write,
  };
}
function motes(parent) {
  const g = new T.BufferGeometry();
  const N = 1230;
  const coords = new Float32Array(N * 3);
  const tones = new Float32Array(N * 3);
  const parts = [];
  for (let i = 0; i < N; i += 1) {
    parts.push([
      rand() * 23 - 11.5,
      rand() * 6.28,
      rand() * 16 - 8,
      rand(),
      rand(),
    ]);
    const q = rand();
    tones.set([0.89, q * 0.54 + 0.31, 0.1 * q], 3 * i);
  }
  g.setAttribute("position", new T.BufferAttribute(coords, 3));
  g.setAttribute("color", new T.BufferAttribute(tones, 3));
  const mat = new T.PointsMaterial({
    blending: T.AdditiveBlending,
    depthWrite: false,
    opacity: 0.75,
    size: 0.061,
    transparent: true,
    vertexColors: true,
  });
  const dots = new T.Points(g, mat);
  dots.frustumCulled = false;
  parent.add(dots);
  let drift = 0;
  return function driftAcrossField(t, dt, wind, build, opacity) {
    drift += dt * wind * 3.6;
    for (let i = 0; i < N; i += 1) {
      const [x, a, z, u, v] = parts[i];
      const s = t * (0.39 + u * 0.85) + a;
      const q = 1 - smooth((build - u * 0.4) / 0.6);
      coords[i * 3] =
        ((x + drift * (0.52 + u) + 12.5) % 25) -
        12.5 +
        sin(s) * 0.42 +
        q * (x * 0.9 + sin(4 * q) * 4);
      coords[i * 3 + 1] =
        0.35 +
        pow(v, 2) * 3.2 +
        0.41 * cos(s * 1.35) +
        wind * (0.5 + sin(s * 0.72) * 0.47) * 6.2 +
        q * (3 + a * 1.8);
      coords[i * 3 + 2] =
        z +
        0.52 * cos(s * 0.86) +
        wind * sin(a + t) * 1.7 +
        q * sin(q * 6 + a) * 7;
    }
    mat.opacity = opacity;
    mat.size = 0.047 + wind * 0.045 + 0.054 * (1 - build);
    g.attributes.position.needsUpdate = true;
  };
}
function chimes(signal) {
  let ac;
  const button = $("#listen");
  function pluck(
    hz,
    name = "sine",
    volume = 0.061,
    duration = 1.39,
    delay = 0
  ) {
    if (!ac) {
      return;
    }
    const t = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = name;
    osc.frequency.setValueAtTime(hz, t);
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(volume, t + 0.034);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(amp).connect(ac.destination);
    osc.start(t);
    osc.stop(t + duration + 0.01);
  }
  function play(id) {
    const groups = [
      [196, 294, 392],
      [293.66, 440, 587.33, 739.99],
      [329.6, 440, 554.37, 659.25],
      [392, 493.88, 587.33, 783.99],
      [523.25, 659.25, 784, 1046.5],
      [493.88, 739.99, 987.76],
    ];
    groups[id].forEach((n, i) => {
      pluck(n, "sine", 0.07, 1.85, 0.102 * i);
    });
  }
  function reflect() {
    button.setAttribute("aria-pressed", String(!!ac));
    button.querySelector("span").textContent = ac ? "Sound on" : "Sound off";
  }
  function mute() {
    // Closing cancels the notes already scheduled for the rest of a chord.
    if (ac && ac.state !== "closed") {
      void ac.close();
    }
    ac = null;
    reflect();
  }
  reflect();
  button.disabled = !window.AudioContext;
  signal.addEventListener("abort", mute, { once: true });
  button.addEventListener(
    "click",
    async () => {
      if (ac) {
        mute();
        return;
      }
      let context;
      try {
        context = new AudioContext();
        ac = context;
        reflect();
        await context.resume();
        if (ac === context) {
          play(0);
        }
      } catch {
        if (ac === context) {
          mute();
        }
      }
    },
    { signal }
  );
  return {
    delivered(who) {
      pluck([659.26, 783.99, 987.77][who], "sine", 0.043, 1.49);
      pluck(1318.51, "sine", 0.022, 0.92, 0.095);
    },
    mute,
    play,
    whistle() {
      if (!ac) {
        return;
      }
      [440, 554.37, 659.25].forEach((hz) => {
        pluck(hz, "triangle", 0.052, 1.42);
        pluck(hz * 0.99, "sine", 0.066, 0.77, 0.61);
      });
    },
  };
}
async function nextTask() {
  // oxlint-disable-next-line promise/avoid-new -- Safari exposes the timer only as a callback.
  return await new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

export async function createWorld(canvas, xyz, tri, sample, signal, farm) {
  // Let the browser paint the hinge and handle cancellation between builds.
  async function yieldToInput() {
    await (globalThis.scheduler?.yield?.() ?? nextTask());
    signal.throwIfAborted();
  }
  const gltf = await new GLTFLoader().parseAsync(farm, "");
  signal.throwIfAborted();
  seed = 3411;
  disc ??= textureGlow();
  const motion = matchMedia("(prefers-reduced-motion:reduce)");
  let frozen = false;
  const reduce = {
    get matches() {
      return motion.matches || frozen;
    },
  };

  const context = canvas.getContext("webgl2", {
    alpha: false,
    antialias: true,
    powerPreference: "high-performance",
  });
  if (!context) {
    throw new Error("WebGL2 unavailable");
  }
  const ext = context.getExtension("WEBGL_debug_renderer_info");
  const software =
    !!ext &&
    /SwiftShader|llvmpipe/iu.test(
      context.getParameter(ext.UNMASKED_RENDERER_WEBGL)
    );
  const renderer = new T.WebGLRenderer({
    alpha: false,
    antialias: true,
    canvas,
    context,
    powerPreference: "high-performance",
  });
  const world = new T.Scene();
  const camera = new T.PerspectiveCamera(39, 1, 0.085, 250);
  const ground = group(world);
  signal.addEventListener(
    "abort",
    () => {
      const resources = new Set();
      world.traverse((object) => {
        if (object.geometry) {
          resources.add(object.geometry);
        }
        if (object.isInstancedMesh) {
          resources.add(object);
        }
        if (object.shadow) {
          resources.add(object.shadow);
        }
        if (!object.material) {
          return;
        }
        for (const material of [object.material].flat()) {
          resources.add(material);
          for (const value of Object.values(material)) {
            if (value?.isTexture) {
              resources.add(value);
            }
          }
        }
      });
      for (const resource of resources) {
        resource.dispose();
      }
      renderer.dispose();
      // A connected canvas can be reused by a second mount.
      if (!canvas.isConnected) {
        renderer.forceContextLoss();
      }
    },
    { once: true }
  );
  const sky = skyDome(world);
  const approach = makeApproach(world, camera, disc);
  const sunlight = put(
    world,
    new T.DirectionalLight(0xff_e6_c1, 2.22),
    -8,
    14,
    9
  );
  const rim = put(world, new T.DirectionalLight(0xff_b0_3f, 3.24), 6, 7, -11);
  world.add(new T.HemisphereLight(0xff_ed_db, 0x98_50_1e, 1.18));
  await yieldToInput();
  const grass = land(ground);
  await yieldToInput();
  const wind = windmill(ground);
  const obs = observatory(ground);
  await yieldToInput();
  const rail = addRail(ground);
  await yieldToInput();
  const meadow = createMeadow(ground, rail, {
    ball,
    batch,
    cyl,
    disc,
    glow,
    group,
    ring,
    yAt,
  });
  const swarm = motes(ground);
  await yieldToInput();
  const shapes = skyAnimals(world, sample, reduce);
  const pen = starlight(shapes, signal);
  const sound = chimes(signal);
  const house = gltf.scene;
  ground.add(house);
  house.position.set(0, 0.017, -0.91);
  const roof = house.getObjectByName("FarmRoof");
  const cat = makeCat(xyz, tri);
  const porchCat = cat(house, -1.39, 0.339, 2.65, 0.26, 1.43);
  const loft = makeStudio(house, cat);
  put(house, new T.PointLight(0xff_b1_52, 3.8, 5), 0.42, 1.54, 2.65);
  for (const [x, y, z] of [
    [-0.363, 1.696, 2.48],
    [1.163, 1.696, 2.48],
    [-1.38, 1.41, 2.25],
    [1.91, 1.41, 2.25],
  ]) {
    glow(house, x, y, z, 1.66, 0.51);
  }
  glow(roof, -1.23, 3.4, 2.3, 1.67, 0.44);
  shade(ground, 0, -0.55, 11, 10);
  shade(house, -1.39, 2.65, 1.22, 0.71, 0.35);
  shade(ground, 6.1, -1.59, 5.6, 5.6, obs.root.position.y + 0.05, 0.67);

  const camTarget = V();
  const pos = V();
  const look = V();
  const ray = new T.Raycaster();
  const ndc = new T.Vector2();
  let aspect;
  let ratio;
  let w;
  let h;
  let started = false;
  let cur = 0;
  let t = 0;
  let orbit = 0.14;
  let tilt = 0.37;
  let zoom = 1;
  let velocity = 0;
  let speed = 1;
  let spin = 0.25;
  let blow = 0;
  let lift = 0;
  let dome = 0;
  let night = 0;
  let assembly = 0;
  let theta = 0;
  let drag = null;
  let focusAt = 0;
  const fromPos = V();
  const fromLook = V();
  let angleOffset = 0;
  let stargaze = 0;
  let rideMode = 0;
  let hop = 0;
  let fixedTime = 0;
  const control = $("#actions");
  const hint = $("#message");
  const focus = $("#focus");
  const home = $("#overview");
  const buttons = [...control.querySelectorAll("button")].toSorted(
    (a, b) => Number(a.dataset.place) - Number(b.dataset.place)
  );
  const gustBtn = $("#gust");
  const stepBtn = $("#step");
  const note = $("#notice");
  const noteText = $("#noteText");
  let lastDelivery = null;
  let lastHeadline = "";
  let lastWait = false;
  const crew = meadow.sim;
  function describe() {
    let label = hints[cur];
    if (!cur) {
      label = crew.headline();
    } else if (cur === 5) {
      label = crew.describe(meadow.current);
    } else if (cur === 4 && crew.stopped) {
      label = crew.headline();
    } else if (cur === 1 && crew.stopped) {
      label = crew.headline();
    }
    if (cur !== 3 && lastHeadline !== label) {
      hint.textContent = label;
      lastHeadline = label;
    }
    if (cur === 5) {
      const label = `Follow ${crew.crew[(meadow.followed + 1) % 3].name}`;
      if (focus.textContent !== label) {
        focus.textContent = label;
      }
    }
    const showGust = !cur || cur === 5 || cur === 4;
    if (gustBtn.hidden === showGust) {
      gustBtn.hidden = !showGust;
    }
    const allowStep = reduce.matches && showGust;
    if (stepBtn.hidden === allowStep) {
      stepBtn.hidden = !allowStep;
    }
    if (crew.recent !== lastDelivery) {
      lastDelivery = crew.recent;
      if (!reduce.matches && (cur === 5 || cur === 0 || cur === 4)) {
        sound.delivered(lastDelivery.keeper.i);
      }
    }
    if (
      lastWait &&
      !crew.stopped &&
      !reduce.matches &&
      cur !== 2 &&
      cur !== 3
    ) {
      sound.whistle();
    }
    lastWait = crew.stopped;
  }
  function blowOut(lamp) {
    spin = 6.8;
    blow = 1;
    meadow.blow(lamp);
    sound.play(1);
    if (reduce.matches) {
      update(0, 1);
    }
  }
  gustBtn.addEventListener(
    "click",
    () => {
      blowOut();
    },
    { signal }
  );
  stepBtn.addEventListener(
    "click",
    () => {
      meadow.step(2.3);
      fixedTime += 0.45;
      update(0, 1);
    },
    { signal }
  );
  function follow(i) {
    if (cur === 5) {
      meadow.identify(i);
      fromPos.copy(camera.position);
      fromLook.copy(camTarget);
      focusAt = t;
      angleOffset = 0;
      sound.play(5);
      describe();
      if (reduce.matches) {
        update(0, 1);
      }
    } else {
      choose(5, i);
    }
  }
  const hints = [
    "Drag to orbit or choose a place",
    "Turn the sails to stir the fields",
    "Three upstairs. One on the porch.",
    "Draw your own constellation in the sky",
    "Drag to look around the train",
    "Follow the fireflies",
  ];
  const more = [
    "",
    "Send a gust",
    "Wake the cats",
    "Next shape",
    "Ride up front",
    "Next firefly",
  ];
  function choose(i, bug) {
    if (cur === i && i) {
      act();
      return;
    }
    pen.clean();
    drag = null;
    canvas.style.cursor = i === 3 ? "crosshair" : "grab";
    fromPos.copy(camera.position);
    fromLook.copy(camTarget);
    focusAt = t;
    touches.clear();
    pinch = null;
    cur = i;
    note.hidden = true;
    lastHeadline = "";
    if (i === 5) {
      meadow.identify(bug ?? crew.needed().i);
    }
    angleOffset = 0;
    rideMode = 0;
    velocity = 0;
    if (!i) {
      orbit = aspect < 0.86 ? -0.027 : 0.14;
      zoom = 1;
      tilt = 0.34;
    }
    if (i === 1) {
      spin = 3.3;
      blow = 1;
    }
    if (i === 2) {
      hop = reduce.matches ? 0 : 1;
    }
    if (i === 3) {
      stargaze = t;
    }
    if (i === 4) {
      sound.whistle();
    } else {
      sound.play(cur);
    }
    buttons.forEach((b, j) =>
      b.setAttribute("aria-pressed", String(j + 1 === i))
    );
    home.hidden = !i;
    focus.hidden = !i;
    hint.textContent = hints[i];
    focus.textContent = more[i];
    describe();
    if (reduce.matches) {
      fixedTime += 0.2;
      update(0, 1);
    }
  }
  function act() {
    if (cur === 5) {
      follow((meadow.followed + 1) % 3);
      return;
    }
    if (cur === 1) {
      meadow.blow();
      spin = 5.9;
      blow = 1;
      if (reduce.matches) {
        theta += 0.82;
      }
    }
    if (cur === 2) {
      hop = reduce.matches ? (hop ? 0 : 0.42) : 1;
    }
    if (cur === 3) {
      shapes.next();
      hint.textContent = hints[3];
    }
    if (cur === 4) {
      rideMode = 1 - rideMode;
      fromPos.copy(camera.position);
      fromLook.copy(camTarget);
      focusAt = t;
      angleOffset = 0;
      focus.textContent = rideMode ? "Trackside view" : "Ride up front";
      sound.whistle();
    } else {
      sound.play(cur);
    }
    if (reduce.matches) {
      fixedTime += 0.75;
      update(0, 1);
    }
  }
  buttons.forEach((b, i) =>
    b.addEventListener(
      "click",
      () => {
        choose(i + 1);
      },
      { signal }
    )
  );
  home.addEventListener(
    "click",
    () => {
      choose(0);
    },
    { signal }
  );
  focus.addEventListener("click", act, { signal });
  function resize() {
    const density = min(
      devicePixelRatio || 1,
      1.6,
      sqrt((software ? 532_000 : 1_560_000) / (innerWidth * innerHeight))
    );
    if (w === innerWidth && h === innerHeight && ratio === density) {
      return;
    }
    w = innerWidth;
    h = innerHeight;
    ratio = density;
    aspect = w / h;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = aspect;
    camera.fov = 39;
    camera.updateProjectionMatrix();
  }
  function pose(dt) {
    const fit = max(1, 1.37 / aspect);
    const az = orbit;
    const radius = 34.8 * zoom * fit;
    look.set(0, 1.07, 0);
    pos
      .copy(look)
      .add(
        V(
          radius * cos(tilt) * sin(az),
          radius * sin(tilt),
          radius * cos(tilt) * cos(az)
        )
      );
    if (cur === 1) {
      look.copy(wind.center).add(V(0, -1.51, 0));
      const l = 14 * max(1, 0.76 / aspect);
      pos
        .copy(look)
        .add(V(sin(0.6 + angleOffset) * l, 2.44, cos(0.6 + angleOffset) * l));
    }
    if (cur === 2) {
      look.set(0.03, 3.56, -0.93);
      const l = 8.1 * max(1, 1.1 / aspect);
      pos
        .copy(look)
        .add(
          V(
            sin(0.26 + angleOffset) * l * 0.75,
            l * 0.664,
            cos(0.26 + angleOffset) * l * 0.75
          )
        );
    }
    if (cur === 3) {
      const v = night;
      look.lerpVectors(obs.place, V(6, 7.8, -5.2), v);
      const l = 12.4 * max(1, 0.95 / aspect);
      pos
        .copy(look)
        .add(
          V(
            sin(0.4 * (1 - v) + angleOffset) * l,
            2.78 * (1 - v) - 3.68 * v,
            cos(0.4 * (1 - v) + angleOffset) * l
          )
        );
    }
    if (cur === 5) {
      meadow.cameraFor(pos, look, aspect, angleOffset, dt, reduce.matches);
    }
    if (cur === 4) {
      const engine = rail.train.children[0];
      const out = V(0, 0, 1).applyQuaternion(engine.quaternion);
      const front = V(1, 0, 0).applyQuaternion(engine.quaternion);
      if (rideMode) {
        pos
          .copy(engine.position)
          .add(V(0, 2.11, 0))
          .addScaledVector(front, -0.33);
        look
          .copy(pos)
          .addScaledVector(front, 4 * cos(angleOffset - 0.32))
          .addScaledVector(out, 4 * sin(angleOffset - 0.32));
        look.y -= 0.98;
      } else {
        const l = 6.72 * max(1, 0.73 / aspect);
        look
          .copy(engine.position)
          .addScaledVector(front, -0.94)
          .add(V(0, 0.55, 0));
        pos
          .copy(look)
          .addScaledVector(out, cos(0.69 + angleOffset) * l)
          .addScaledVector(front, sin(0.69 + angleOffset) * l)
          .add(V(0, 4.68, 0));
      }
    }
  }
  function setCamera(progress, portal) {
    if (portal) {
      return approach.glide(
        progress,
        pos,
        look,
        camTarget,
        39,
        portal,
        portal.leaving,
        t,
        !!shapes.ink()
      );
    }
    approach.hide();
    if (
      camera.fov !== 39 ||
      camera.aspect !== aspect ||
      camera.projectionMatrix.elements[8] !== 0 ||
      camera.projectionMatrix.elements[9] !== 0
    ) {
      camera.fov = 39;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }
    if (started) {
      const q = reduce.matches ? 1 : smooth((t - focusAt) / 1.18);
      camera.position.lerpVectors(fromPos, pos, q);
      camTarget.lerpVectors(fromLook, look, q);
      // Preserve a lateral view when two stops face opposite directions.
      // Otherwise the camera passes directly over its aim and flips.
      if (q > 0 && q < 1) {
        const sweep = sin(q * PI);
        camera.position.y += min(6.7, fromPos.distanceTo(pos) * 0.35) * sweep;
        const a = fromPos.x - fromLook.x;
        const b = fromPos.z - fromLook.z;
        const c = pos.x - look.x;
        const d = pos.z - look.z;
        const length = max(0.001, hypot(a, b));
        const alignment = (a * c + b * d) / (length * max(0.001, hypot(c, d)));
        const bend = 4 * sweep * smooth((-alignment - 0.45) / 0.55);
        camera.position.x += (bend * b) / length;
        camera.position.z -= (bend * a) / length;
      }
    } else {
      camera.position.copy(pos);
      camTarget.copy(look);
    }
    camera.lookAt(camTarget);
    return null;
  }
  function update(dt, enter, portal) {
    if (!w || w !== innerWidth || h !== innerHeight) {
      resize();
    }
    const still = reduce.matches;
    const damping = still ? 1 : 1 - Math.exp(-dt * 5);
    t += dt;

    if (!drag) {
      orbit += velocity * dt;
      velocity *= Math.exp(-4.56 * dt);
    }
    theta -= spin * dt;
    spin = mix(spin, 0.32, 1 - Math.exp(-dt * 0.7));
    blow = max(0, blow - dt * 0.225);
    hop = max(0, hop - dt * 0.75);
    const gust = still ? (cur === 1 ? 0.95 : 0) : smooth(min(1, blow * 1.68));
    // A cloud shadows the landscape while a gust runs through the grass.
    sunlight.intensity = 2.22 - gust * 0.86;
    rim.intensity = 3.24 - gust * 0.54;

    wind.rotor.rotation.z = theta;
    grass(t + fixedTime, gust);
    speed = mix(speed, cur === 4 ? 1.19 : 0.59 + gust * 0.56, damping);
    rail.update(dt, speed * meadow.limit(dt), t);
    const q = (target, current) => mix(current, target, damping);
    lift = q(cur === 2 ? 1 : 0, lift);
    dome = q(cur === 3 ? 1 : 0, dome);
    night = q(
      cur === 3 ? (still ? 1 : smooth((t - stargaze - 0.66) / 1.36)) : 0,
      night
    );
    const raised = smooth(lift);
    roof.position.y = raised * 7.8;
    roof.position.z = -raised * 6.68;
    roof.rotation.x = -raised * 0.29;
    roof.visible = lift < 0.979;
    loft.room.visible = lift > 0.01;
    if (loft.room.visible) {
      loft.update(t + fixedTime, hop);
    }
    porchCat.rotation.y = PI + sin(t * 0.73) * 0.32;
    obs.run(t, dome);

    assembly = smooth(enter);
    swarm(t, dt, gust, assembly, cur === 2 ? 0.1 : cur === 4 ? 0.26 : 0.78);
    if (!portal) {
      meadow.update(t, dt, gust, null, enter, cur === 5);
    }
    pose(dt);
    const passage = setCamera(enter, portal);
    const mark = portal
      ? { pos: approach.skyMark(), weight: 1 - smooth((enter - 0.2) / 0.48) }
      : null;
    shapes.draw(t, night, dt, ratio, cur === 0, mark);
    if (portal) {
      meadow.update(t, dt, gust, passage, enter, false);
    }
    if (enter === 1) {
      describe();
    }
    sky(camera, t, night, passage?.high ?? 1);
    if (portal) {
      const [top, right, bottom, left] = portal.crop;
      renderer.setScissor(
        (left * w) / portal.w - 2,
        (bottom * h) / portal.h - 2,
        ((portal.w - left - right) * w) / portal.w + 4,
        ((portal.h - top - bottom) * h) / portal.h + 4
      );
    }
    renderer.setScissorTest(!!portal);
    renderer.render(world, camera);
  }
  function target(e) {
    if (!cur || cur === 5 || cur === 4) {
      return meadow.hit(e.clientX, e.clientY, camera, w, h, cur === 5);
    }
    return null;
  }
  function hit(e) {
    ndc.set((2 * e.clientX) / w - 1, 1 - (2 * e.clientY) / h);
    ray.setFromCamera(ndc, camera);
    const nearest = ray
      .intersectObjects([wind.root, house, obs.root, rail.train], true)
      .find((h) => {
        // Halos, light beams and floor shadows aren't interaction targets.
        if (!h.object.material?.depthWrite) {
          return false;
        }
        for (let o = h.object; o; o = o.parent) {
          if (!o.visible) {
            return false;
          }
        }
        return true;
      });
    if (!nearest) {
      return 0;
    }
    let target = nearest.object;
    while (target) {
      if (target === wind.root) {
        return 1;
      }
      if (target === house) {
        return 2;
      }
      if (target === obs.root) {
        return 3;
      }
      if (target === rail.train) {
        return 4;
      }
      target = target.parent;
    }
    return 0;
  }
  const touches = new Map();
  let pinch = null;
  let redraw = false;
  function requestRedraw() {
    if (reduce.matches && !redraw) {
      redraw = true;
      canvas.dispatchEvent(new Event("motionchange"));
    }
  }
  function down(e) {
    if (!cur && e.pointerType === "touch") {
      touches.set(e.pointerId, [e.clientX, e.clientY]);
      if (touches.size === 2) {
        const [a, b] = touches.values();
        pinch = { distance: max(2, hypot(a[0] - b[0], a[1] - b[1])), zoom };
        drag = null;
        velocity = 0;
        canvas.setPointerCapture(e.pointerId);
        return;
      }
    }
    if (e.button !== 0 || drag || pinch) {
      return;
    }
    note.hidden = true;
    if (cur === 3) {
      pen.start(e.clientX, e.clientY);
    }
    drag = {
      b: e.clientY,
      creature: target(e),
      hit: cur === 3 ? 0 : hit(e),
      id: e.pointerId,
      s: e.clientX,
      t: e.timeStamp,
      x: e.clientX,
      y: e.clientY,
    };
    velocity = 0;
    canvas.setPointerCapture(e.pointerId);
  }
  function move(e) {
    if (touches.has(e.pointerId)) {
      touches.set(e.pointerId, [e.clientX, e.clientY]);
    }
    if (pinch && touches.size >= 2 && !cur) {
      const [a, b] = touches.values();
      zoom = clamp(
        (pinch.zoom * pinch.distance) / max(2, hypot(a[0] - b[0], a[1] - b[1])),
        0.51,
        1.41
      );
      requestRedraw();
      return;
    }
    if (!drag) {
      if (e.pointerType === "mouse") {
        const cand = target(e);
        canvas.style.cursor =
          cur === 3 ? "crosshair" : cand || hit(e) ? "pointer" : "grab";
        if (cand && cur !== 5) {
          note.hidden = false;
          noteText.textContent =
            cand.kind === "fly"
              ? `Follow ${crew.crew[cand.i].name}`
              : "Blow out this lamp";
          note.style.left = `${clamp(e.clientX, 88, w - 88)}px`;
          note.style.top = `${clamp(e.clientY - 30, 51, h - 78)}px`;
        } else {
          note.hidden = true;
        }
      }
      return;
    }
    if (e.pointerId !== drag.id) {
      return;
    }
    if (cur === 3) {
      pen.append(e.clientX, e.clientY);
      return;
    }
    const dx = (e.clientX - drag.x) / min(w, h);
    const dy = (e.clientY - drag.y) / min(w, h);
    if (cur === 1 && drag.hit === 1) {
      if (!drag.gust && hypot(drag.s - e.clientX, drag.b - e.clientY) > 32) {
        drag.gust = true;
        meadow.blow();
      }
      const screen = wind.center.clone().project(camera);
      const x = (screen.x + 1) * w * 0.5;
      const y = (1 - screen.y) * h * 0.5;
      const a =
        Math.atan2(e.clientY - y, e.clientX - x) -
        Math.atan2(drag.y - y, drag.x - x);
      theta -= Math.atan2(sin(a), cos(a));
      spin = clamp(a * 44, -8, 8);
      blow = 1;
    } else if (cur) {
      angleOffset = clamp(angleOffset - dx * 3.62, -2.76, 2.76);
    } else {
      orbit -= dx * 4.28;
      velocity = clamp((-dx * 4100) / max(12, e.timeStamp - drag.t), -2.9, 2.9);
      tilt = clamp(tilt + dy * 1.69, 0.085, 1.15);
    }
    drag.x = e.clientX;
    drag.y = e.clientY;
    drag.t = e.timeStamp;
    requestRedraw();
  }
  function up(e) {
    touches.delete(e.pointerId);
    if (touches.size < 2) {
      pinch = null;
    }
    if (!drag || drag.id !== e.pointerId) {
      return;
    }
    if (cur === 3) {
      pen.append(e.clientX, e.clientY);
      if (pen.finish()) {
        sound.play(3);
        hint.textContent = "See your drawing above the farmhouse";
        if (reduce.matches) {
          update(0, 1);
        }
      } else {
        act();
      }
    } else if (hypot(drag.s - e.clientX, drag.b - e.clientY) < 7) {
      if (drag.creature) {
        if (drag.creature.kind === "fly") {
          follow(drag.creature.i);
        } else {
          blowOut(drag.creature.i);
        }
      } else if (drag.hit) {
        choose(drag.hit);
      } else if (cur) {
        choose(0);
      }
    }
    drag = null;
  }
  canvas.addEventListener(
    "pointerleave",
    () => {
      note.hidden = true;
    },
    { signal }
  );
  canvas.addEventListener("pointerdown", down, { signal });
  canvas.addEventListener("pointermove", move, { signal });
  canvas.addEventListener("pointerup", up, { signal });
  canvas.addEventListener(
    "pointercancel",
    () => {
      touches.clear();
      pinch = null;
      pen.clean();
      drag = null;
    },
    { signal }
  );
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (cur) {
        return;
      }
      e.preventDefault();
      zoom = clamp(zoom * Math.exp(e.deltaY * 0.001), 0.53, 1.43);
      requestRedraw();
    },
    { passive: false, signal }
  );
  function key(e) {
    if (e.key === "Escape") {
      if (cur) {
        choose(0);
        return true;
      }
      return false;
    }
    if (e.metaKey || e.altKey || e.ctrlKey) {
      return false;
    }
    if (e.key.toLowerCase() === "g") {
      blowOut();
      return true;
    }
    if (e.key.toLowerCase() === "f") {
      choose(5);
      return true;
    }
    if (e.key >= "1" && e.key <= "5") {
      choose(+e.key);
      return true;
    }
    if (!e.key.startsWith("Arrow")) {
      return false;
    }
    const s = e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1;
    if (cur === 5) {
      follow((meadow.followed + s + 3) % 3);
      return true;
    }
    if (cur === 1 || cur === 3) {
      act();
      return true;
    }
    if (cur) {
      angleOffset += s * 0.18;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      orbit += s * 0.22;
    } else {
      tilt = clamp(tilt + s * 0.09, 0.08, 1.18);
    }
    if (reduce.matches) {
      update(0, 1);
    }
    return true;
  }
  function start() {
    canvas.style.cursor = "grab";
    resize();
    started = false;
    orbit = aspect < 0.86 ? -0.027 : 0.14;
    tilt = 0.34;
    zoom = 1;
    cur = 0;
    velocity = 0;
    angleOffset = 0;
    rideMode = 0;
    lift = night = dome = 0;
    home.hidden = focus.hidden = true;
    hint.textContent = hints[0];
    lastHeadline = "";
    describe();
    note.hidden = true;
    buttons.forEach((b) => b.setAttribute("aria-pressed", "false"));
    approach.hide();
  }
  function frame(dt, enter, portal) {
    if (
      redraw ||
      !frozen ||
      !started ||
      enter < 1 ||
      portal ||
      innerWidth !== w ||
      innerHeight !== h
    ) {
      redraw = false;
      update(reduce.matches ? 0 : dt, enter, portal);
    }
    if (enter === 1 && !started) {
      started = true;
      focusAt = t - 2;
    }
  }
  const pause = $("#freeze");
  function reflectMotion() {
    pause.hidden = motion.matches;
    if (started) {
      describe();
    }
    pause.setAttribute(
      "aria-label",
      frozen ? "Resume animation" : "Pause animation"
    );
    pause.title = pause.getAttribute("aria-label");
    pause
      .querySelector("path")
      .setAttribute("d", frozen ? "M7 4 20 12 7 20Z" : "M8 5V19M16 5V19");
    pause
      .querySelector("path")
      .setAttribute("stroke-width", frozen ? "1.7" : "2.6");
  }
  pause.addEventListener(
    "click",
    () => {
      frozen = !frozen;
      reflectMotion();
      canvas.dispatchEvent(new Event("motionchange"));
    },
    { signal }
  );
  motion.addEventListener("change", reflectMotion, { signal });
  reflectMotion();
  await renderer.compileAsync(world, camera);
  signal.throwIfAborted();
  return {
    abort() {
      drag = null;
      touches.clear();
      pinch = null;
      velocity = 0;
      pen.clean();
      note.hidden = true;
    },
    exit() {
      sound.mute();
      approach.retreat(camTarget);
      cur = 0;
      orbit = aspect < 0.86 ? -0.027 : 0.14;
      tilt = 0.34;
      zoom = 1;
      velocity = 0;
      pen.clean();
      drag = null;
      touches.clear();
      pinch = null;
      note.hidden = true;
    },
    frame,
    ink: shapes.ink,
    key,
    paused: () => frozen,
    resize,
    start,
  };
}
