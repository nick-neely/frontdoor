// The lighter canvas-only route lets readers pan between three skies.
// The middle constellation uses the very same mesh as the cat at the sill.
const { PI, min, max, sin, cos, pow, abs, floor } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const smooth = (x) => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

export function makeStarMap(ctx, sample, rand, reduced) {
  const stars = Array.from({ length: 1600 }, () => [
    rand() * 4 - 2,
    rand() * 0.95,
    rand(),
    rand() * 6,
  ]);
  const paths = [];
  const souls = [];
  for (let j = 0; j < 2550; j += 1) {
    const p = sample();
    const r = pow(rand(), 0.62);
    const t = ((j % 3) * PI * 2) / 3 + 5 * r + rand() * 0.54;
    const a = rand() * PI * 2;
    const b = rand() * PI * 2;
    const ring = 0.25 + 0.06 * cos(b);
    souls.push([
      [r * cos(t), r * sin(t), 0.06 * (rand() - 0.5)],
      [p[0] * 2.76, p[1] * 2.76, p[2] * 2.76],
      [
        ring * (sin(a) + 2 * sin(2 * a)),
        0.33 * sin(3 * a) + 0.06 * sin(b),
        ring * (cos(a) - 2 * cos(2 * a)),
      ],
      rand(),
      rand(),
    ]);
  }
  function relief(r, t) {
    const x = sin(t) * r;
    const z = cos(t) * r;
    return (
      (0.57 * sin(0.86 * x + sin(z * 0.51) * 1.9) +
        0.37 * cos(z * 0.57 - x * 0.28) +
        0.24 * sin(0.37 * z + 0.46 * x) +
        sin(x * 0.24 + z * 0.12) * 0.63) *
      min(1, r / 8)
    );
  }
  for (let j = 0; j < 95; j += 1) {
    const r = 1.57 * pow(34, j / 94);
    const line = [];
    for (let k = -184; k <= 184; k += 1) {
      const a = k * 0.0125;
      line.push([a, relief(r, a), rand()]);
    }
    paths.push({ line, r });
  }
  const fire = Array.from({ length: 380 }, () => [
    rand() * 3.8 - 1.9,
    rand(),
    rand(),
    rand() * 6.28,
  ]);
  function sparkle(x, y, s, alpha) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#fff3c2";
    ctx.beginPath();
    ctx.moveTo(x - s, y);
    ctx.quadraticCurveTo(x, y, x, y - s * 1.4);
    ctx.quadraticCurveTo(x, y, x + s, y);
    ctx.quadraticCurveTo(x, y, x, y + s * 1.4);
    ctx.quadraticCurveTo(x, y, x - s, y);
    ctx.fill();
  }
  return function world(W, H, CX, CY, eyeX, F, dist, pitch, yaw, blend, time) {
    const f = lerp(0.42 * H, min(W * 1.02, H * 0.89), blend);
    const h = lerp(CY + 0.045 * H, H * (0.532 + pitch), blend);
    const center = lerp(CX - (eyeX * F) / (dist + 3), W / 2, blend);
    const x0 = clamp(center, -W, W * 2);
    const color = ctx.createLinearGradient(0, 0, 0, H);
    color.addColorStop(0, "#090706");
    color.addColorStop(clamp(h / H - 0.22, 0.02, 0.73), "#211207");
    color.addColorStop(clamp(h / H - 0.04, 0.04, 0.88), "#f79419");
    color.addColorStop(clamp(h / H + 0.04, 0.1, 0.96), "#ffb02f");
    color.addColorStop(1, "#150c07");
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, W, H);
    for (const [a, e, s, q] of stars) {
      if (abs(a - yaw) > 1.39) {
        continue;
      }
      const x = x0 + Math.tan(a - yaw) * f;
      const y = h - ((e + 0.055) * f) / cos(a - yaw);
      if (x < 0 || x > W || y < 0 || y > h) {
        continue;
      }
      const size = (0.5 + pow(s, 4) * 1.9) * clamp(H / 680, 0.68, 1.5);
      if (s > 0.98) {
        sparkle(x, y, size * 2.6, 0.76 + 0.17 * sin(time + q));
      } else {
        ctx.fillStyle = "#ffbd58";
        ctx.globalAlpha = 0.4 + 0.52 * s;
        ctx.fillRect(x, y, size * 0.74, size * 0.74);
      }
    }
    if (blend < 1) {
      sparkle(CX - 0.066 * H, CY - 0.153 * H, 0.027 * H, 1 - blend);
      sparkle(CX + 0.031 * H, CY - 0.21 * H, 0.012 * H, 0.88 * (1 - blend));
    }
    ctx.globalAlpha = 1;
    const scale = clamp(H / 720, 0.65, 1.5);
    const rise = reduced.matches ? 1 : smooth((time - 0.24) / 2.25);
    for (let j = paths.length - 1; j >= 0; j -= 1) {
      const { r, line } = paths[j];
      const span = f / r;
      let first = true;
      ctx.beginPath();
      for (
        let k = max(0, floor((yaw - 1.29) * 80) + 184);
        k < line.length;
        k += 1
      ) {
        const [bearing, z] = line[k];
        const a = bearing - yaw;
        if (a > 1.29) {
          break;
        }
        const x = x0 + Math.tan(a) * f;
        if (x < -W * 0.06) {
          continue;
        }
        const y = h + (span * (1.56 - z * (0.52 + 0.48 * rise))) / cos(a);
        if (first) {
          ctx.moveTo(x, H + 1);
          first = false;
        }
        ctx.lineTo(x, y);
        if (x > W * 1.05) {
          break;
        }
      }
      ctx.lineTo(W + 20, H + 10);
      ctx.closePath();
      ctx.fillStyle = j > 65 ? "#341907" : "#130c07";
      ctx.fill();
      ctx.globalAlpha = 0.16 + 0.46 * pow(sin(j * 0.175), 2);
      ctx.strokeStyle = "#f69c22";
      ctx.lineWidth = (j % 6 === 0 ? 1.4 : 0.75) * scale;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#ffb73f";
      for (
        let k = max(0, floor((yaw - 1.25) * 80) + 184);
        k < line.length;
        k += 2
      ) {
        const [bearing, z, s] = line[k];
        const a = bearing - yaw;
        if (a > 1.25) {
          break;
        }
        const x = x0 + Math.tan(a) * f;
        if (x < 0 || x > W) {
          continue;
        }
        const y = h + (span * (1.56 - z * (0.52 + 0.48 * rise))) / cos(a);
        const b = (0.65 + s * 0.85) * scale;
        ctx.globalAlpha = 0.35 + s * 0.62;
        ctx.fillRect(x, y, b, b);
      }
      ctx.globalAlpha = 1;
    }
    for (const [a, t, s, q] of fire) {
      const angle = a - yaw + 0.05 * sin(q + time * 0.28);
      if (abs(angle) > 1.35) {
        continue;
      }
      const x = x0 + Math.tan(angle) * f;
      if (x < 0 || x > W) {
        continue;
      }
      const r = 3 + 18 * ((t + time * 0.04) % 1);
      const z = relief(r, angle + yaw);
      const y = h + (f * (1.37 - z - 0.31 * sin(q + time))) / (r * cos(angle));
      const b = (1.1 + s * 1.8) * scale;
      ctx.fillStyle = "#ffbf50";
      ctx.globalAlpha = 0.62 + 0.35 * sin(q + time);
      ctx.fillRect(x, y, b, b);
    }
    ctx.globalAlpha = 1;
    if (blend > 0.04) {
      for (let l = 0; l < 3; l += 1) {
        const delta = (l - 1) * 0.87 - yaw;
        if (abs(delta) > 1.28) {
          continue;
        }
        const baseX = x0 + f * Math.tan(delta);
        const baseY = h - (f * 0.238) / cos(delta);
        const sc = (0.237 * f) / cos(delta);
        if (baseX < -sc * 1.7 || baseX > W + sc * 1.7) {
          continue;
        }
        const t =
          l === 1
            ? 0.32 * sin(time * 0.48) - yaw * 0.5
            : -0.7 + time * 0.19 - yaw * 0.6;
        for (const S of souls) {
          const p = S[l];
          const u = S[3];
          const v = S[4];
          const fac = rise === 1 ? 1 : smooth(rise * 2.7 - u * 1.7);
          const x = p[0];
          const y = p[1];
          const z = p[2];
          const px = x * cos(t) - y * sin(t);
          let py;
          let pz;
          if (l === 0) {
            py = (x * sin(t) + y * cos(t)) * 0.42 + z + px * 0.28;
            pz = y;
          } else {
            py = z;
            pz = y * cos(t) + x * sin(t);
          }
          const sz = sc / (1 + pz * 0.17);
          const drift = (1 - fac) * sc;
          const sx = baseX + px * sz + drift * (sin(u * 38 + fac * 6) * 1.53);
          const sy = baseY - py * sz + drift * (1.7 + v);
          ctx.globalAlpha = blend * (0.35 + u * 0.65);
          ctx.fillStyle = v > 0.8 ? "#fff2b3" : "#ffae2c";
          const size = (0.77 + v * 1.67) * scale;
          ctx.fillRect(sx, sy, size, size);
        }
      }
    }
    ctx.globalAlpha = 1;
    const shade = ctx.createLinearGradient(0, H * 0.72, 0, H);
    shade.addColorStop(0, "#0e0b0800");
    shade.addColorStop(1, "#0e0b08f9");
    ctx.fillStyle = shade;
    ctx.fillRect(0, H * 0.72, W, H * 0.28);
  };
}
