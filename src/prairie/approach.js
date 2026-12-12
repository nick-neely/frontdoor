import * as T from "three";

const { sin, cos, max, min, PI, pow } = Math;
const V = (...p) => new T.Vector3(...p);
const ease = (n) => {
  const x = min(1, max(0, n));
  return x * x * (3 - 2 * x);
};
const ramp = (a, b, t) => ease((t - a) / (b - a));
const mix = (a, b, u) => a + (b - a) * u;

// Coordinates of the first bend, relative to the opening in the door.
// The first stretch is side-on to the island. The curve itself leads to it.
const yaw = -0.976;
const sn = sin(yaw);
const cs = cos(yaw);
const point = (x, y, d) => V(cs * x + sn * d, y, sn * x - cs * d);
const control = [
  [0, 1.53, 2.2],
  [-0.1, 2.42, 4.7],
  [0.44, 2.83, 7.22],
  [0.37, 3.08, 8.52],
  [-0.52, 3.42, 11.4],
  [-0.65, 3.67, 13.5],
  [1.65, 3.95, 16.6],
  [6.5, 4.21, 18.36],
  [14.6, 4.1, 18.52],
  [19.49, 3.08, 21.48],
  [24.86, 2.36, 26.58],
  [32.3, 1.78, 28.42],
  [40.1, 1.53, 28.66],
  [44.1, 1, 32],
].map((a) => point(...a));
const curve = new T.CatmullRomCurve3(control);
function river(parent, disc) {
  let seed = 82_846;
  const random = () =>
    (seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0) / 4_294_967_296;
  const colors = [
    0xff_fa_e1, 0xff_df_75, 0xf4_86_18, 0xfe_b7_3e, 0xb9_6b_1e,
  ].map((c) => new T.Color(c));
  const pos = [];
  const tint = [];
  const phase = [];
  const size = [];
  const particle = (v, c, sz, brightness) => {
    pos.push(v.x, v.y, v.z);
    tint.push(c.r * brightness, c.g * brightness, c.b * brightness);
    size.push(sz);
    phase.push(random() * PI * 2);
  };
  const stream = new T.Group();
  parent.add(stream);
  const at = (t, salt) => {
    const p = curve.getPoint(t);
    const fwd = curve.getTangent(t);
    const right = V(-fwd.z, 0, fwd.x).normalize();
    const edge = sin(salt + 34 * t + sin(t * 23) * 0.42);
    const spread = 0.24 + 0.14 * sin(38 * t) + 0.31 * t;
    return p
      .addScaledVector(right, edge * spread)
      .add(V(0, 0.096 * cos(salt + 26 * t), 0));
  };
  const threadMats = [];
  for (let j = 0; j < 10; j += 1) {
    const points = [];
    const salt = j * 2.4;
    for (let i = 0; i <= 344; i += 1) {
      const t = i / 344;
      points.push(at(t, salt));
    }
    const ribbon = new T.BufferGeometry().setFromPoints(points);
    const m = new T.LineBasicMaterial({
      blending: T.AdditiveBlending,
      color: j % 2 ? 0xff_96_18 : 0xff_e4_8e,
      depthWrite: false,
      opacity: 0.27,
      transparent: true,
    });
    threadMats.push(m);
    stream.add(new T.Line(ribbon, m));
  }
  // Braided strands with a diffuse falloff of finer grains.
  for (let i = 0; i < 14_100; i += 1) {
    const t = pow(random(), 1.16);
    const p = at(t, Math.floor(random() * 11) * 2.4);
    const r = 0.014 + pow(random(), 3) * (0.37 + random() * 0.52);
    p.x += (random() - 0.5) * r * 2;
    p.y += (random() - 0.5) * r;
    p.z += (random() - 0.5) * r * 1.7;
    const c = colors[Math.floor(random() * 5)];
    particle(
      p,
      c,
      0.006 + pow(random(), 4) * 0.038,
      (0.44 + 0.8 * random()) * (1 - 0.5 * r)
    );
  }
  // Loose stars come much closer to the viewer than the strands do.
  for (let i = 0; i < 2300; i += 1) {
    const d = 3 + random() * 32;
    const a = (random() - 0.5) * 2;
    const b = random() + random() - 1;
    const p = point(a * d * 0.89, 4 + b * d * 0.69, d);
    particle(
      p,
      colors[Math.floor(random() * 5)],
      0.005 + pow(random(), 5) * 0.075,
      0.21 + random() * 0.8
    );
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("col", new T.Float32BufferAttribute(tint, 3));
  g.setAttribute("angle", new T.Float32BufferAttribute(phase, 1));
  g.setAttribute("size", new T.Float32BufferAttribute(size, 1));
  const material = new T.ShaderMaterial({
    blending: T.AdditiveBlending,
    depthWrite: false,
    fragmentShader: `
   uniform float lum;varying vec3 dye;
   void main(){float l=length(gl_PointCoord-.5);gl_FragColor=vec4(dye,lum*(1.-smoothstep(.1,.51,l)));
   #include <colorspace_fragment>
   }`,
    transparent: true,
    uniforms: { lum: { value: 1 }, scale: { value: 600 }, time: { value: 0 } },
    vertexShader: `
   attribute float angle,size;attribute vec3 col;uniform float time,scale;varying vec3 dye;
   void main(){vec3 p=position;
    p.y+=.028*sin(time*1.8+angle);
    vec4 v=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*v;
    gl_PointSize=clamp(size*scale/(-v.z),1.22,11.);
    dye=col*(.63+.33*sin(time*3.+angle));
   }`,
  });
  stream.add(new T.Points(g, material));
  const starMats = [];
  function glint(p, r, shine) {
    const sp = new T.Group();
    sp.position.copy(p);
    sp.rotation.y = -yaw;
    stream.add(sp);
    const shape = new T.Shape();
    shape.moveTo(0, 1.42 * r);
    shape.quadraticCurveTo(0.06 * r, 0.09 * r, r, 0);
    shape.quadraticCurveTo(0.057 * r, -0.06 * r, 0, -1.42 * r);
    shape.quadraticCurveTo(-0.057 * r, -0.06 * r, -r, 0);
    shape.quadraticCurveTo(-0.057 * r, 0.06 * r, 0, 1.42 * r);
    const m = new T.MeshBasicMaterial({
      color: 0xff_f2_bf,
      depthWrite: false,
      side: T.DoubleSide,
      transparent: true,
    });
    sp.add(new T.Mesh(new T.ShapeGeometry(shape, 7), m));
    const glow = new T.SpriteMaterial({
      blending: T.AdditiveBlending,
      color: 0xff_99_17,
      depthWrite: false,
      map: disc,
      transparent: true,
    });
    const sprite = new T.Sprite(glow);
    sprite.scale.setScalar(r * 6.2);
    sp.add(sprite);
    starMats.push({ glow, m, shine });
  }
  glint(point(0.065, 8.71, 18), 0.615, 1);
  glint(point(-1.02, 7.86, 15), 0.159, 0.85);
  glint(point(1.52, 7.25, 19), 0.203, 0.9);
  glint(point(-0.73, 6.02, 12.9), 0.142, 1);
  for (let i = 0; i < 17; i += 1) {
    const d = 8 + random() * 16;
    glint(
      point(
        (0.18 + random() * 0.83) * d * (i % 2 ? 1 : -1),
        4 + (random() - 0.44) * d,
        d
      ),
      0.125 + random() * 0.3,
      0.92
    );
  }
  return {
    draw(progress, time, px, written) {
      const a = 1 - ramp(0.51, 0.872, progress);
      stream.visible = a > 0.001;
      material.uniforms.lum.value = a;
      material.uniforms.time.value = time;
      material.uniforms.scale.value = px;
      for (const m of threadMats) {
        m.opacity = 0.28 * a;
      }
      for (const [i, s] of starMats.entries()) {
        const b = a * (written && i < 4 ? 0 : 1);
        s.m.opacity = s.shine * b;
        s.glow.opacity = s.shine * b * 0.75;
      }
    },
  };
}

export function makeApproach(scene, camera, disc) {
  const crossing = new T.Group();
  scene.add(crossing);
  const ribbon = river(crossing, disc);
  const flightPosition = V();
  const flightAim = V();
  const guide = V();
  const dir = V();
  let retreatPos;
  let retreatAim;
  function retreat(aim) {
    retreatPos = camera.position.clone();
    retreatAim = aim.clone();
  }
  function glide(
    progress,
    target,
    aim,
    camTarget,
    lens,
    portal,
    leaving,
    t,
    written
  ) {
    const { w, h, x, y, peek } = portal;
    const dune = ramp(0.037, 0.752, progress);
    const turn = ramp(0.224, 0.727, progress);
    const arrive = ramp(0.522, 1, progress);
    const center = ramp(0.05, 0.62, progress);
    const shift = 1 - center;
    const base = 62 + max(0, target.length() - 34.8);
    const rise = ramp(0.25, 0.91, progress);
    crossing.visible = true;
    crossing.position.z = base;
    ribbon.draw(progress, t, h, written);
    const travel = 16.8 * dune;
    flightPosition.copy(
      point(peek * 1.9 * (1 - dune) + 1.86 * turn, 4 + 0.37 * dune, travel)
    );
    flightPosition.z += base;
    camera.position.lerpVectors(flightPosition, target, arrive);
    const desired = dir.subVectors(aim, camera.position).normalize();
    const right = Math.atan2(desired.x, -desired.z);
    const heading = mix(yaw, right, turn);
    const pitch = mix(
      0.029 + 0.02 * sin(dune * PI),
      Math.asin(desired.y),
      turn
    );
    flightAim.set(
      sin(heading) * cos(pitch),
      sin(pitch),
      -cos(heading) * cos(pitch)
    );
    camTarget
      .copy(camera.position)
      .addScaledVector(flightAim, camera.position.distanceTo(aim));
    if (leaving && retreatPos) {
      const k = ramp(0.65, 1, progress);
      camera.position.lerp(retreatPos, k);
      camTarget.lerp(retreatAim, k);
      camera.position.y +=
        sin(k * PI) * min(5, retreatPos.distanceTo(target) * 0.19);
    }
    camera.aspect = w / h;
    camera.fov = mix(mix(67, 54, dune), lens, arrive);
    camera.lookAt(camTarget);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = 1 - (2 * (x - 0.074 * h * shift)) / w;
    camera.projectionMatrix.elements[9] = (2 * y) / h - 1;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    // A close firefly is our guide. It unhooks from the moving viewpoint
    // on the last bend and flies to the first patch of wildflowers.
    const near = 8.5 - 3.1 * sin(dune * PI) + 2 * turn;
    guide.copy(camera.position).addScaledVector(flightAim, near);
    const side = min(1, camera.aspect / 0.9);
    const lead =
      side * (0.1 + 0.57 * sin(progress * 14.9) - 0.34 * sin(progress * 7.5));
    guide.addScaledVector(V(cos(heading), 0, sin(heading)), lead);
    guide.y += 0.34 + 0.48 * sin(progress * 12.6) - 0.63 * turn;
    return { guide, heading, high: rise };
  }
  return {
    glide,
    hide() {
      retreatPos = retreatAim = null;
      crossing.visible = false;
    },
    retreat,
    skyMark() {
      return point(0, 8.71, 18).add(crossing.position);
    },
  };
}
