import crossing from "./crossing.webp";
import { CAT_DEPTH_SCALE, hingeAngle, previewPose } from "./hinge.ts";
import { makeStarMap } from "./star-map.js";

async function readModel(path, signal, priority) {
  async function download(url) {
    const response = await fetch(url, { priority, signal });
    if (!response.ok) {
      throw new Error(`Prairie model unavailable (${response.status})`);
    }
    return response;
  }
  if (import.meta.env.PROD && typeof DecompressionStream === "function") {
    try {
      const packed = await download(`${path}.deflate`);
      const bytes = packed.body.pipeThrough(new DecompressionStream("deflate"));
      return await new Response(bytes).arrayBuffer();
    } catch {
      // A missing or damaged compressed copy can still use the original.
      signal.throwIfAborted();
    }
  }
  const original = await download(path);
  return await original.arrayBuffer();
}

async function loadInterior(signal) {
  try {
    return await Promise.all([
      import("./miniature.js"),
      readModel("/prairie/farm.glb", signal, "low"),
    ]);
  } catch {
    return null;
  }
}

// Keep the WebGL and canvas projections in the same coordinate system.
// The compact Blender export stores millimetres, material and a hinge bit.
export async function mountDoor(box, signal, onHinge) {
  const $ = (q) => box.querySelector(q);
  const scene = $("#scene");
  const sky = $("#sky");
  const model = $("#model");
  const handle = $("#handle");
  const travel = $("#travel");
  const back = $("#back");
  const caption = $("#caption");
  const ctx = sky.getContext("2d");
  const art = $("#art");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const { min, max, cos, sin, hypot, sqrt, abs } = Math;
  const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
  const smooth = (x) => {
    const t = clamp(x);
    return t * t * (3 - 2 * t);
  };
  const lerp = (a, b, t) => a + (b - a) * t;
  let seed = 134;
  const rand = () =>
    (seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0) / 4_294_967_296;
  const gl = model.getContext("webgl2", {
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  // The hinge can move before Three and the island arrive. Use a frame
  // from the crossing behind it until the live camera takes over.
  const threshold = readModel("/prairie/threshold.bin", signal, "high");
  const print = gl && !reduced.matches ? new Image() : null;
  if (print) {
    print.fetchPriority = "high";
    print.src = crossing;
  }
  const interior = gl ? loadInterior(signal) : null;
  const buffer = await threshold;
  signal.throwIfAborted();
  const count = new Uint32Array(buffer, 0, 1)[0];
  const packed = new Int16Array(buffer, 4, count * 4);
  const tri = new Uint16Array(buffer, 4 + count * 8);
  const xyz = new Float32Array(count * 5);
  for (let i = 0; i < count; i += 1) {
    const a = i * 4;
    const k = i * 5;
    for (let j = 0; j < 3; j += 1) {
      xyz[k + j] = packed[a + j] / 1000;
    }
    xyz[k + 3] = packed[a + 3] & 255;
    xyz[k + 4] = packed[a + 3] >> 8;
  }
  let CX;
  let CY;
  let D;
  let F;
  let H;
  let W;
  let angle;
  let dist;
  let eyeX;
  function initGL() {
    const shader = (kind, s) => {
      const sh = gl.createShader(kind);
      gl.shaderSource(sh, `#version 300 es\n${s}`);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(sh));
      }
      return sh;
    };
    const program = gl.createProgram();
    gl.attachShader(
      program,
      shader(
        gl.VERTEX_SHADER,
        `
layout(location=0)in vec3 pos;layout(location=1)in vec2 part;
uniform vec2 size,center;uniform vec4 pose;out vec3 wp,lp;flat out int mat;
void main(){
 vec3 p=pos;mat=int(part.x);lp=pos;
 if(part.y>.5){
 float c=cos(pose.z),s=sin(pose.z);
 p.xy=mat2(c,s,-s,c)*(p.xy-vec2(.5,-.05))+vec2(.5,-.05);
 }
 wp=p;
 float d=p.y+pose.x;
 vec2 q=vec2(p.x-pose.y,p.z-.96)*pose.w;
 vec2 o=vec2(center.x,size.y-center.y);
 float scale=mat==4?${CAT_DEPTH_SCALE}:1.;
 gl_Position=vec4((2.*o/size-1.)*d+2.*q/size,d*1.003-.06/scale,d);
}`
      )
    );
    gl.attachShader(
      program,
      shader(
        gl.FRAGMENT_SHADER,
        `
precision highp float;
uniform vec4 pose;
in vec3 wp,lp;flat in int mat;out vec4 color;
float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
void main(){
 vec3 n=normalize(cross(dFdx(wp),dFdy(wp)));
 vec3 light=normalize(vec3(-wp.x,.32-wp.y,1.25-wp.z));
 float lit=max(0.,dot(n,light)),edge=pow(1.-abs(n.y),2.2),r=hash(floor(gl_FragCoord.xy));
 float t=mat==1?lp.z:lp.x+lp.y*.74,v=mat==1?lp.x:lp.z;
 float grain=hash(vec2(floor(t*530.+sin(v*9.+t*35.)*1.55+sin(v*17.)*.82),floor(v*4.)));
 float b=.06+.42*lit+.5*edge+.11*max(0.,n.z)+.25*grain*grain-.135*r;
 if(mat==5)b*=.33;
 if(mat==2){
 // Brass catches the moving light when the door opens.
 vec3 view=normalize(vec3(-wp.x,-5.4-wp.y,.96-wp.z));
 float spec=pow(max(dot(reflect(-light,n),view),0.),24.);
 b=.28+.47*lit+.25*n.z+.5*edge+.18*r+.68*spec;
 }
 if(mat==4){
 // Catch the last sliver of light against the dark wood.
 float closing=1.-smoothstep(.31,1.11,pose.z);
 b=.009+smoothstep(.47,.96,lit)*(.3+r*.48)+edge*(.09+closing*(.38+.3*r)*(.7-.3*n.x));
 }
 vec3 c=mix(vec3(.038,.021,.012),vec3(1.,.53,.067),clamp(b,0.,1.));
 c+=max(0.,b-1.)*vec3(.6,1.,.68);
 color=vec4(c,1.);
}`
      )
    );
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program));
    }
    gl.useProgram(program);
    gl.enable(gl.DEPTH_TEST);
    for (const [type, arr] of [
      [gl.ARRAY_BUFFER, xyz],
      [gl.ELEMENT_ARRAY_BUFFER, tri],
    ]) {
      gl.bindBuffer(type, gl.createBuffer());
      gl.bufferData(type, arr, gl.STATIC_DRAW);
    }
    for (let i = 0; i < 2; i += 1) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, i === 0 ? 3 : 2, gl.FLOAT, false, 20, i * 12);
    }
    const uni = (n) => gl.getUniformLocation(program, n);
    const size = uni("size");
    const center = uni("center");
    const pose = uni("pose");
    return () => {
      gl.viewport(0, 0, model.width, model.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform2f(size, W, H);
      gl.uniform2f(center, CX, CY);
      gl.uniform4f(pose, dist, eyeX, angle, F);
      gl.drawElements(gl.TRIANGLES, tri.length, gl.UNSIGNED_SHORT, 0);
    };
  }
  function fallback() {
    const c = model.getContext("2d");
    const inks = [
      "#482009",
      "#69300c",
      "#de871a",
      "#ffb43e",
      "#0b0704",
      "#211008",
    ];
    return () => {
      c.setTransform(model.width / W, 0, 0, model.height / H, 0, 0);
      c.clearRect(0, 0, W, H);
      const points = [];
      const faces = [];
      for (let k = 0; k < xyz.length; k += 5) {
        let x = xyz[k];
        let y = xyz[k + 1];
        const z = xyz[k + 2];
        if (xyz[k + 4]) {
          const a = x - 0.5;
          const b = y + 0.05;
          x = 0.5 + cos(angle) * a - sin(angle) * b;
          y = -0.05 + sin(angle) * a + cos(angle) * b;
        }
        points.push([
          CX + (F * (x - eyeX)) / (dist + y),
          CY - (F * (z - 0.96)) / (dist + y),
          (y + dist) * (xyz[k + 3] === 4 ? CAT_DEPTH_SCALE : 1),
          xyz[k + 3],
        ]);
      }
      for (let i = 0; i < tri.length; i += 3) {
        const a = points[tri[i]];
        const b = points[tri[i + 1]];
        const d = points[tri[i + 2]];
        if (min(a[2], b[2], d[2]) > 0.03) {
          faces.push([a[2] + b[2] + d[2], a, b, d]);
        }
      }
      faces.sort((a, b) => b[0] - a[0]);
      for (const [, a, b, d] of faces) {
        c.fillStyle = c.strokeStyle = inks[a[3]];
        c.lineWidth = 0.6;
        c.beginPath();
        c.moveTo(...a.slice(0, 2));
        c.lineTo(b[0], b[1]);
        c.lineTo(d[0], d[1]);
        c.closePath();
        c.fill();
        c.stroke();
      }
    };
  }
  const renderDoor = gl ? initGL() : fallback();
  const isle = $("#isle");
  const hud = $("#hud");
  const journey = $("#journey");
  let island = null;
  let onScreen = true;
  // Move the existing canvas with the camera so the native modal can
  // contain both the controls and the interactive landscape. The box
  // stays in flow and remains the destination for the return flight.
  function lockOutside(active) {
    document.body.classList.toggle("explore", active);
    if (active) {
      travel.prepend(scene);
      travel.showModal();
    } else if (travel.open) {
      travel.close();
      box.prepend(scene);
      document.body.style.removeProperty("--outside");
    }
  }
  let lens;
  let parallax = 1;
  function showIsland(dt) {
    if (!island) {
      return;
    }
    if (mode === "inside") {
      if (!scene.classList.contains("inWorld")) {
        scene.classList.add("inWorld");
        isle.style.clipPath = "none";
      }
    } else {
      const q = F / dist;
      const frameX = CX - q * eyeX;
      const left = frameX - 0.503 * q;
      const right = frameX + 0.503 * q;
      const top = CY - 1.042 * q;
      const bottom = CY + 0.962 * q;
      const crop = [top, W - right, H - bottom, left].map((v) =>
        Math.max(0, v - 1)
      );
      isle.style.clipPath = `inset(${crop.map((v) => `${v}px`).join(" ")})`;
      // Match the still's head-on view on the first live frame. A held drag
      // then reveals the depth of the path without moving the hinge again.
      if (parallax < 1) {
        parallax = reduced.matches ? 1 : min(1, parallax + min(dt, 1 / 30) * 6);
        request();
      }
      lens = {
        crop,
        h: H,
        leaving: side === -1,
        peek: eyeX * smooth(parallax),
        w: W,
        x: frameX,
        y: CY,
      };
    }
    island.frame(
      mode === "idle" ? 0 : dt,
      walk,
      mode === "inside" ? null : lens
    );
  }

  // Sample triangle surfaces by area so the tips of the ears, the tail and
  // the broad faces don't disappear when the model becomes a constellation.
  const skin = [];
  let area = 0;
  for (let i = 0; i < tri.length; i += 3) {
    const a = tri[i] * 5;
    const b = tri[i + 1] * 5;
    const c = tri[i + 2] * 5;
    if (xyz[a + 3] !== 4) {
      continue;
    }
    const u = [0, 1, 2].map((k) => xyz[b + k] - xyz[a + k]);
    const v = [0, 1, 2].map((k) => xyz[c + k] - xyz[a + k]);
    area += hypot(
      u[1] * v[2] - u[2] * v[1],
      u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0]
    );
    skin.push({ a, area, u, v });
  }
  function sample() {
    const r = rand() * area;
    let lo = 0;
    let hi = skin.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (skin[mid].area < r) {
        lo = mid + 1;
      } else {
        hi = mid;
      }
    }
    const { a, u, v } = skin[lo];
    const s = sqrt(rand());
    const t = rand();
    return [0.21, 0.33, -0.3].map(
      (offset, k) => xyz[a + k] + offset + u[k] * s * (1 - t) + v[k] * s * t
    );
  }
  let drawStars;
  let loading = true;
  let clock = 0;
  let initial;
  let look = 0;
  let mode = "idle";
  let opened = 0;
  let pitch = 0;
  let raf = 0;
  let side = 1;
  let travelStart = 0;
  let turn = null;
  let walk = 0;
  let yaw = 0;
  function resize(w, h) {
    W = w;
    H = h;
    const moving = mode !== "idle";
    const dw = moving ? innerWidth : W;
    const dh = moving ? innerHeight : H;
    D = Math.min(
      devicePixelRatio || 1,
      moving ? 1.32 : 1.75,
      Math.sqrt(1_800_000 / (dw * dh))
    );
    for (const c of [sky, model]) {
      if (c.width !== Math.round(dw * D)) {
        c.width = Math.round(dw * D);
      }
      if (c.height !== Math.round(dh * D)) {
        c.height = Math.round(dh * D);
      }
    }
    ctx.setTransform(sky.width / W, 0, 0, sky.height / H, 0, 0);
  }
  function draw() {
    const zoom = smooth((walk - 0.051) / 0.58);
    const blend = smooth((walk - 0.36) / 0.64);
    if (mode === "idle") {
      const r = box.getBoundingClientRect();
      resize(r.width, r.height);
    } else if (mode === "traveling" || mode === "inside") {
      const r = initial;
      const s = smooth((walk - 0.02) / 0.535);
      const width = lerp(r.width, innerWidth, s);
      const height = lerp(r.height, innerHeight, s);
      scene.style.cssText = `left:${lerp(r.left, 0, s)}px;top:${lerp(
        r.top,
        0,
        s
      )}px;width:${width}px;height:${height}px`;
      resize(width, height);
    }
    const narrow = innerWidth <= 760;
    F = H * 1.635;
    dist = 5.4 * (F / Math.max(H * 1.69, W * 1.28) / 5.4) ** zoom;
    CX = W * lerp(narrow ? 0.537 : 0.605, 0.5, zoom);
    CY = H * lerp(0.483, 0.5, zoom);
    eyeX = look * (1 - zoom);
    angle = hingeAngle(opened);
    ctx.clearRect(0, 0, W, H);
    const q = F / dist;
    const frameX = CX - q * eyeX;
    if (mode !== "idle") {
      document.body.style.setProperty(
        "--outside",
        1 - smooth((walk - 0.041) / 0.2)
      );
    }
    scene.style.backgroundColor = `rgba(14,11,8,${smooth((walk - 0.25) / 0.31)})`;
    const left = frameX - 0.503 * q;
    const right = frameX + 0.503 * q;
    const top = CY - 1.05 * q;
    const bottom = CY + 0.96 * q;
    ctx.save();
    ctx.beginPath();
    ctx.rect(left - 1, top - 1, right - left + 2, bottom - top + 2);
    ctx.clip();
    if (loading && print?.naturalWidth) {
      // Use the original 1200px projection, independent of the mask's bleed.
      const scale = H / 1200;
      ctx.drawImage(
        print,
        frameX - (print.naturalWidth * scale) / 2,
        200 * scale,
        print.naturalWidth * scale,
        print.naturalHeight * scale
      );
    } else if (drawStars) {
      drawStars(W, H, CX, CY, eyeX, F, dist, pitch, yaw, blend, clock);
    }
    ctx.restore();
    if (walk < 0.671) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const spill = ctx.createLinearGradient(0, bottom, 0, H);
      spill.addColorStop(0, "#ffa01aeb");
      spill.addColorStop(1, "#ff9e1200");
      ctx.fillStyle = spill;
      ctx.beginPath();
      ctx.moveTo(left, bottom - 1);
      ctx.lineTo(frameX + q * (0.07 + 0.43 * opened), bottom - 1);
      const rake = min(opened, 0) * 0.6;
      ctx.lineTo(frameX + q * (0.06 + 0.43 * opened + rake), H);
      ctx.lineTo(left - q * 0.92, H);
      ctx.fill();
      ctx.restore();
      const shadow = ctx.createLinearGradient(0, bottom, 0, H);
      shadow.addColorStop(0, "#160a02e3");
      shadow.addColorStop(1, "#160a0200");
      ctx.fillStyle = shadow;
      ctx.beginPath();
      ctx.moveTo(frameX - 0.36 * q, bottom);
      ctx.lineTo(frameX - 0.1 * q, bottom);
      ctx.lineTo(frameX + (rake - 0.36) * q, H);
      ctx.lineTo(frameX + (rake - 0.76) * q, H);
      ctx.fill();
      renderDoor();
    }
    model.style.visibility = walk >= 0.671 ? "hidden" : "";
    art.style.opacity = 1 - smooth((walk - 0.34) / 0.305);
    art.style.transform = `scale(${1 + 0.72 * zoom})`;
  }
  let doorSettle = 0;
  let grip;
  let settleTarget = 0;
  let duration = 3480;
  let endTime = 0;
  let lastTime = 0;
  let settleAngle = 0;
  let settleLook = 0;
  let startLook = 0;
  let startOpen = 0;
  let startWalk = 0;
  let targetYaw = 0;
  function request() {
    if (!raf && !signal.aborted) {
      raf = requestAnimationFrame(tick);
    }
  }
  function step() {
    const i = clamp(Math.round(yaw / 0.87) + 1, 0, 2);
    caption.textContent = ["The spiral", "Drag to look around", "The knot"][i];
  }
  function settle(target) {
    grip = undefined;
    settleTarget = target;
    doorSettle = performance.now();
    settleAngle = opened;
    settleLook = look;
    request();
  }
  function tick(t) {
    raf = 0;
    if (mode === "idle" && !scene.classList.contains("live")) {
      return;
    }
    if (doorSettle && mode === "idle") {
      const k = reduced.matches
        ? 1
        : smooth((t - doorSettle) / (settleTarget ? 440 : 280));
      opened = lerp(settleAngle, settleTarget, k);
      look = settleLook * (1 - k);
      if (k < 1) {
        request();
      } else {
        doorSettle = 0;
        if (!island && !settleTarget) {
          scene.classList.remove("live");
        }
      }
    }
    const dt = clamp((t - lastTime) / 1000, 0, 0.28);
    lastTime = t;
    if (mode === "traveling") {
      const p = reduced.matches ? 1 : clamp((t - travelStart) / duration);
      walk = side === 1 ? lerp(startWalk, 1, p) : startWalk * (1 - p);
      opened =
        side === 1
          ? lerp(startOpen, 1, smooth(p / 0.232))
          : startOpen * smooth((1 - p) * max(1, startWalk / 0.255));
      clock = side === 1 ? max(0, (walk - 0.55) * 2) : clock;
      if (side === -1) {
        look = startLook * (1 - smooth(p));
        yaw *= smooth(walk / 0.85);
        pitch *= smooth(walk / 0.85);
      }
      if (p === 1) {
        if (side === 1) {
          mode = "inside";
          back.hidden = false;
          hud.hidden = !island;
          journey.hidden = Boolean(island);
          back.focus({ preventScroll: true });
          endTime = t + 6900;
          step();
        } else {
          scene.removeAttribute("style");
          scene.classList.remove("traveling");
          lockOutside(false);
          if (!island) {
            scene.classList.remove("live");
          }
          handle.hidden = false;
          handle.focus({ preventScroll: true });
          mode = "idle";
          scene.classList.remove("inWorld");
          look = 0;
          clock = 0;
          yaw = targetYaw = pitch = 0;
        }
      }
    }
    if (mode === "inside" && island) {
      if (walk === 1 && !scene.classList.contains("inWorld")) {
        draw();
      }
      showIsland(dt);
      if (
        !reduced.matches &&
        !island.paused() &&
        onScreen &&
        !document.hidden
      ) {
        request();
      }
      return;
    }
    if (mode === "inside") {
      clock = reduced.matches ? 4.4 : clock + dt;
      if (!turn) {
        yaw = lerp(yaw, targetYaw, reduced.matches ? 1 : min(1, dt * 7));
        step();
      }
    }
    draw();
    if (island) {
      showIsland(dt);
    }
    if (
      mode === "traveling" ||
      (mode === "inside" && !reduced.matches && t < endTime)
    ) {
      request();
    }
  }
  function go(direction) {
    if (mode === "traveling") {
      return;
    }
    grip = undefined;
    doorSettle = 0;
    if (direction === 1) {
      if (island) {
        island.start();
      }
      initial = box.getBoundingClientRect();
      scene.classList.add("traveling", "live");
      handle.hidden = true;
      back.hidden = false;
      lockOutside(true);
    } else {
      if (island) {
        island.exit();
      }
      hud.hidden = true;
      journey.hidden = true;
      back.hidden = true;
      scene.classList.remove("inWorld");
      turn = null;
    }
    side = direction;
    mode = "traveling";
    travelStart = performance.now();
    startLook = look;
    startOpen = opened;
    startWalk = direction === 1 ? 0 : 1;
    duration = direction === 1 ? 3480 : 2350;
    if (direction === 1) {
      yaw = targetYaw = pitch = 0;
      // Anchor the top-layer scene to the print before the browser can paint.
      draw();
    }
    request();
  }
  function turnTo(i) {
    if (mode !== "inside") {
      return;
    }
    targetYaw = clamp(i, -1, 1) * 0.87;
    endTime = performance.now() + 4300;
    request();
  }
  function shift(n) {
    let i = Math.round(targetYaw / 0.87) + n;
    if (abs(i) > 1) {
      i = -i / 2;
    }
    turnTo(i);
  }
  $("#prev").addEventListener(
    "click",
    () => {
      shift(-1);
    },
    { signal }
  );
  $("#next").addEventListener(
    "click",
    () => {
      shift(1);
    },
    { signal }
  );
  function leave() {
    if (mode === "inside") {
      go(-1);
    } else if (mode === "traveling" && side === 1) {
      island?.abort();
      side = -1;
      startLook = look;
      startWalk = walk;
      startOpen = opened;
      duration = Math.max(320, walk * 2100);
      travelStart = performance.now();
      request();
    }
  }
  back.addEventListener("click", leave, { signal });
  travel.addEventListener(
    "cancel",
    (event) => {
      event.preventDefault();
      leave();
    },
    { signal }
  );
  scene.addEventListener(
    "pointerdown",
    (e) => {
      if (island || mode !== "inside" || e.button !== 0) {
        return;
      }
      turn = {
        az: yaw,
        el: pitch,
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
      };
      scene.setPointerCapture(e.pointerId);
    },
    { signal }
  );
  scene.addEventListener(
    "pointermove",
    (e) => {
      if (!turn || turn.id !== e.pointerId) {
        return;
      }
      yaw = clamp(
        turn.az + (turn.x - e.clientX) / min(H * 0.79, W * 0.58),
        -1.08,
        1.08
      );
      pitch = clamp(turn.el + (e.clientY - turn.y) / H, -0.15, 0.16);
      step();
      endTime = performance.now() + 3700;
      request();
    },
    { signal }
  );
  scene.addEventListener(
    "lostpointercapture",
    (e) => {
      if (!turn || turn.id !== e.pointerId) {
        return;
      }
      const target = Math.round(yaw / 0.87);
      turn = null;
      turnTo(target);
    },
    { signal }
  );
  window.addEventListener(
    "keydown",
    (e) => {
      if (mode !== "inside" || e.altKey || e.ctrlKey || e.metaKey) {
        return;
      }
      if (island && island.key(e)) {
        e.preventDefault();
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        leave();
      } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        shift(e.key === "ArrowLeft" ? -1 : 1);
      }
    },
    { signal }
  );
  const visibility = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    if (onScreen && mode === "inside") {
      request();
    }
  });
  visibility.observe(scene);
  const sizing = new ResizeObserver(request);
  sizing.observe(box);
  isle.addEventListener("motionchange", request, { signal });
  document.addEventListener(
    "visibilitychange",
    () => {
      if (!document.hidden && mode === "inside") {
        request();
      }
    },
    { signal }
  );
  window.addEventListener(
    "resize",
    () => {
      if (mode !== "idle") {
        initial = box.getBoundingClientRect();
      }
      request();
    },
    { signal }
  );
  reduced.addEventListener("change", request, { signal });
  signal.addEventListener(
    "abort",
    () => {
      cancelAnimationFrame(raf);
      sizing.disconnect();
      visibility.disconnect();
      lockOutside(false);
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    },
    { once: true }
  );
  const controls = {
    nudge() {
      if (reduced.matches) {
        return;
      }
      scene.classList.add("live");
      settle(max(opened, 0.52));
    },
    open() {
      if (mode === "idle") {
        go(1);
      }
    },
    preview(distance) {
      if (mode !== "idle") {
        return;
      }
      grip ??= { look, opened };
      const next = previewPose(grip, distance, box.clientWidth);
      if (opened === next.opened && look === next.look && !doorSettle) {
        return;
      }
      doorSettle = 0;
      scene.classList.add("live");
      ({ opened, look } = next);
      request();
    },
    release() {
      if (mode === "idle") {
        settle(0);
      }
    },
  };
  async function prepareHinge() {
    try {
      await print.decode();
    } catch {
      // The original print stays visible until the island is ready.
      return;
    }
    if (loading && !signal.aborted) {
      onHinge(controls);
    }
  }
  if (print) {
    void prepareHinge();
  }

  const assets = await interior;
  signal.throwIfAborted();
  if (assets) {
    try {
      const [{ createWorld }, farm] = assets;
      island = await createWorld(isle, xyz, tri, sample, signal, farm);
    } catch {
      signal.throwIfAborted();
    }
  }
  loading = false;
  if (island) {
    island.start();
    if (look) {
      parallax = 0;
    }
    // Warm the first frame behind the print so a later grab won't stall.
    draw();
    showIsland(0);
    isle.hidden = false;
  } else {
    drawStars = makeStarMap(ctx, sample, rand, reduced);
    request();
  }
  return controls;
}
