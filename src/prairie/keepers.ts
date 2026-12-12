// The train reads the same lamp levels as the fireflies. No part of the
// scheduling or the train controller depends on the camera or the DOM.
const { hypot, atan2, PI, sin, cos, min, max, abs } = Math;

interface Point {
  x: number;
  y: number;
  z: number;
}

interface Track {
  readonly lap: number;
  readonly position: number;
}

interface Site {
  level: number;
  owner?: Keeper | null;
  p: Point;
}

interface Lamp extends Site {
  flash: number;
  kind: "lamp";
  s: number;
  wind?: number;
}

interface Flower extends Site {
  kind: "flower";
}

type Target = Lamp | Flower;

interface Delivery {
  place: Lamp;
  time: number;
}

interface Keeper {
  check: number;
  deliveries: number;
  duration: number;
  feedback: Delivery | null;
  i: number;
  initial: number;
  light: number;
  name: string;
  origin: Point;
  p: Point;
  phase: "resting" | "foraging" | "gathering" | "delivering" | "lighting";
  target: Target | null;
  time: number;
  wing: number;
  yaw: number;
}

const clamp = (n: number) => max(0, min(1, n));
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const travel = (u: number) => u * u * (3 - 2 * u);
const delta = (heading: number) => atan2(sin(heading), cos(heading));
const angle = (p: Point) => atan2(p.x / 11, p.z / 7.65);
const radius = (p: Point) => hypot(p.x / 11, p.z / 7.65);
const goDark = 0.11;

function gapScore(a: number) {
  return a > -0.1 && a < 12 ? 1 - a / 12 : 0;
}

function distance(p: Point, q: Point) {
  // Price the trip along the edge of the meadow, including the curve.
  const around = abs(delta(angle(q) - angle(p)));
  return hypot(q.x - p.x, q.z - p.z) + max(0, around - 0.7) * 2.14;
}

function release(keeper: Keeper) {
  if (keeper.target?.owner === keeper) {
    keeper.target.owner = null;
  }
  keeper.target = null;
}

function dispatch(keeper: Keeper, target: Target | null) {
  if (target === keeper.target) {
    return;
  }
  release(keeper);
  keeper.target = target;
  if (!target) {
    keeper.phase = "resting";
    return;
  }
  target.owner = keeper;
  keeper.origin = { ...keeper.p };
  keeper.time = 0;
  keeper.phase = target.kind === "lamp" ? "delivering" : "foraging";
  const d = distance(keeper.p, target.p);
  keeper.duration = 0.39 + d / (4.8 + 0.33 * keeper.i);
}

function pointAlong(keeper: Keeper, p: Point, u: number) {
  const a = keeper.origin;
  const q = travel(u);
  const arc = sin(PI * q);
  // Shortest route round the ellipse. Travel over the rail, never through
  // the engine or buildings. Neighbors take slightly different altitudes.
  const r = mix(radius(a), radius(p), q) + arc * (0.04 + 0.018 * keeper.i);
  const da = delta(angle(p) - angle(a));
  const theta = angle(a) + da * q + arc * 0.05 * sin(5 * q + keeper.i);
  const x = 11 * r * sin(theta);
  const z = 7.65 * r * cos(theta);
  const height =
    mix(a.y, p.y, q) +
    arc * (0.46 + min(1.39, keeper.duration * 0.44) + keeper.i * 0.16);
  return { x, y: height, z };
}

function nextPoint(keeper: Keeper, fraction: number) {
  return keeper.target
    ? pointAlong(
        keeper,
        keeper.target.p,
        mix(clamp(keeper.time / keeper.duration), 1, fraction)
      )
    : keeper.p;
}

export function startKeepers(track: Track, lamps: Lamp[], flowers: Flower[]) {
  let now = 0;
  let stopped = false;
  let speed = 1;
  let recent: (Delivery & { keeper: Keeper }) | null = null;
  let resumedAt = -Infinity;
  let lastGust = -Infinity;
  let oneLamp = false;
  const crew = ["June", "Pip", "Scout"].map((name, i): Keeper => ({
    check: 0,
    deliveries: 0,
    duration: 0,
    feedback: null,
    i,
    initial: 0,
    light: i === 0 ? 0 : 1,
    name,
    origin: flowers[i * 3].p,
    p: { ...flowers[i * 3].p },
    phase: "resting",
    target: null,
    time: 0,
    wing: 0.92,
    yaw: [-0.55, 0.5, 2.1][i],
  }));

  function ahead(lamp: Lamp) {
    return (lamp.s - track.position + track.lap) % track.lap;
  }

  function obstruction() {
    let block: { gap: number; lamp: Lamp } | null = null;
    for (const lamp of lamps) {
      if (lamp.level > goDark) {
        continue;
      }
      const d = ahead(lamp);
      if (d > 0.25 && d < 6 && (!block || d < block.gap)) {
        block = { gap: d, lamp };
      }
    }
    return block;
  }

  function limit(dt: number) {
    const block = obstruction();
    const wanted = block ? travel(clamp((block.gap - 1.39) / 3.48)) : 1;
    const prior = stopped;
    speed =
      wanted < 0.05
        ? 0
        : mix(speed, wanted, 1 - Math.exp(-dt * (block ? 5 : 2.2)));
    stopped = speed < 0.04;
    if (prior && !stopped) {
      resumedAt = now;
    }
    return speed;
  }

  function select(keeper: Keeper) {
    const full = keeper.light > 0.54;
    const list = full ? lamps : flowers;
    let best: Target | null = null;
    let top = -Infinity;
    for (const site of list) {
      if (site.owner && site.owner !== keeper) {
        continue;
      }
      const d = distance(keeper.p, site.p);
      let score: number;
      if (site.kind === "lamp") {
        if (site.level > 0.74) {
          continue;
        }
        const near = gapScore(ahead(site));
        // An unlit signal in front of the train takes precedence over a
        // routine refill. Fireflies already in flight can abandon a lower bid.
        score = 6 * (1 - site.level) - 0.46 * d + near * 7;
        if (site.level <= goDark) {
          score += 12 + near * 24;
        }
        if (site === keeper.target) {
          score += 1.72;
        }
      } else {
        if (site.level < 0.48) {
          continue;
        }
        score = site.level * 7 - 0.64 * d + (site === keeper.target ? 1.5 : 0);
      }
      if (score > top) {
        best = site;
        top = score;
      }
    }
    return best;
  }

  function steer(keeper: Keeper, dt: number) {
    keeper.check -= dt;
    if (
      keeper.check <= 0 &&
      keeper.phase !== "lighting" &&
      keeper.phase !== "gathering"
    ) {
      dispatch(keeper, select(keeper));
      keeper.check = 0.23 + 0.033 * keeper.i;
    }
    keeper.time += dt;
    const { target } = keeper;
    if (!target) {
      keeper.wing = mix(keeper.wing, 0.28, min(1, dt * 3));
      return;
    }
    if (keeper.phase === "foraging" || keeper.phase === "delivering") {
      const u = clamp(keeper.time / keeper.duration);
      const next = pointAlong(keeper, target.p, u);
      const { x, z } = next;
      if (hypot(x - keeper.p.x, z - keeper.p.z) > 0.0002) {
        keeper.yaw +=
          delta(atan2(x - keeper.p.x, z - keeper.p.z) - keeper.yaw) *
          min(1, dt * 7);
      }
      keeper.p = next;
      keeper.wing = mix(keeper.wing, 1, min(1, dt * 6));
      if (u >= 1) {
        keeper.phase = target.kind === "lamp" ? "lighting" : "gathering";
        keeper.time = 0;
        keeper.initial = target.level;
      }
      return;
    }
    const gathering = target.kind === "flower";
    const u = clamp(keeper.time / (gathering ? 1.32 : 0.86));
    keeper.wing = mix(keeper.wing, 0.31, min(1, dt * 5));
    keeper.yaw +=
      delta(
        (gathering ? angle(target.p) + PI : angle(target.p)) + 0.28 - keeper.yaw
      ) * min(1, dt * 3.1);
    keeper.p.y = target.p.y - 0.105 * sin(u * PI);
    keeper.light = gathering ? travel(u) : 1 - travel(u);
    target.level = mix(keeper.initial, gathering ? 0 : 1, travel(u));
    if (u < 1) {
      return;
    }
    if (!gathering) {
      keeper.deliveries += 1;
      target.flash = 1;
      recent = { keeper, place: target, time: now };
      keeper.feedback = { place: target, time: now };
    }
    keeper.light = Number(gathering);
    target.level = gathering ? 0 : 1;
    keeper.phase = "resting";
    release(keeper);
    keeper.check = 0;
  }

  function update(dt: number) {
    for (let left = dt; left > 0; left -= 0.05) {
      const step = min(0.05, left);
      now += step;
      for (const lamp of lamps) {
        lamp.flash = max(0, lamp.flash - step * 0.87);
        lamp.level = max(
          0,
          lamp.level -
            step * (0.0145 + (ahead(lamp) > track.lap - 1.9 ? 0.07 : 0))
        );
      }
      for (const f of flowers) {
        f.level = min(1, f.level + step * 0.104);
      }
      for (const keeper of crew) {
        steer(keeper, step);
      }
    }
  }

  function blow(chosen?: Lamp | null) {
    // A direct tap affects just one lamp. A gust sweeps along the next bend.
    const affected = chosen
      ? [chosen]
      : lamps
          .filter((lamp) => ahead(lamp) > 1.5)
          .toSorted((a, b) => ahead(a) - ahead(b))
          .slice(0, 3);
    const extinguished = new Set(affected);
    for (const lamp of affected) {
      lamp.level = 0;
      lamp.flash = 0;
      lamp.wind = now;
      // An interrupted transfer starts from dark, not the pre-gust level.
      if (lamp.owner?.phase === "lighting") {
        lamp.owner.initial = 0;
        lamp.owner.time = 0;
      }
    }
    for (const keeper of crew) {
      keeper.check = 0;
      if (keeper.feedback && extinguished.has(keeper.feedback.place)) {
        keeper.feedback = null;
      }
    }
    lastGust = now;
    oneLamp = !!chosen;
    return affected[0];
  }

  function needed() {
    const [target] = lamps
      .filter((lamp) => lamp.level <= goDark)
      .toSorted((a, b) => ahead(a) - ahead(b));
    return (
      target?.owner ??
      crew
        .filter((b) => b.light > 0.53)
        .toSorted(
          (a, b) =>
            distance(a.p, target?.p ?? a.p) - distance(b.p, target?.p ?? b.p)
        )[0] ??
      crew[0]
    );
  }

  function describe(keeper: Keeper) {
    const { phase, name, target } = keeper;
    if (keeper.feedback && now - keeper.feedback.time < 1.13) {
      return `${name} just lit a lamp.`;
    }
    if (phase === "lighting") {
      return `${name} is lighting a lamp.`;
    }
    if (phase === "gathering") {
      return `${name} is gathering light.`;
    }
    if (phase === "foraging") {
      return `${name} is heading for a bright flower.`;
    }
    if (phase === "resting" || target?.kind !== "lamp") {
      return `${name} is resting until a lamp fades.`;
    }
    if (target.level <= goDark && ahead(target) < 9) {
      return `${name} is flying to the next dark lamp.`;
    }
    if (target.level <= goDark) {
      return `${name} spotted a dark lamp.`;
    }
    return `${name} spotted a fading lamp.`;
  }

  function headline() {
    const block = obstruction();
    if (stopped && block) {
      return block.lamp.owner
        ? `The train is waiting for ${block.lamp.owner.name}.`
        : "The train is waiting for light.";
    }
    if (resumedAt > lastGust && now - resumedAt < 3.3) {
      return "The train is moving again.";
    }
    if (now - lastGust < 1.17) {
      return oneLamp ? "A lamp went dark." : "The wind blew out the lamps.";
    }
    if (block?.lamp.owner) {
      return `${block.lamp.owner.name} is bringing light to the train.`;
    }
    if (now - lastGust < 8 && lamps.some((lamp) => lamp.level <= goDark)) {
      return "The fireflies are relighting the track.";
    }
    return "The fireflies keep the railway lit.";
  }
  return {
    ahead,
    blow,
    crew,
    describe,
    headline,
    limit,
    needed,
    nextPoint,
    get recent() {
      return recent;
    },
    get stopped() {
      return stopped;
    },
    get time() {
      return now;
    },
    update,
  };
}
