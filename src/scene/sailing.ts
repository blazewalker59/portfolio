import * as THREE from "three";
import type { ThemeId } from "../sites";
import { Kit, ball, box, cyl, roundBox, torus } from "./kit";

export type Port = {
  center: THREE.Vector3;
  radius: number;
  shore: THREE.Vector3;
  activity: ThemeId | "volcano";
};
const forward = Math.PI / 4;
const seaPoint = (port: Port, angle: number, margin = 0) =>
  port.center
    .clone()
    .add(
      new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle)).multiplyScalar(port.radius + margin),
    );

function approaches(port: Port, ports: Port[]) {
  return [0, -1, 1, -2, 2, 3, -3, 4]
    .map((turn) => seaPoint(port, forward + (turn * Math.PI) / 4, 1.1))
    .filter((point) =>
      ports.every((other) => point.distanceToSquared(other.center) >= other.radius ** 2),
    );
}

/** Route through visible waypoints outside the coast. Corners of the navigation
 * polygons sit far enough out that their connecting edges also clear the coast. */
function chartCourse(start: THREE.Vector3, goal: THREE.Vector3, ports: Port[]) {
  const nodes = [
    start,
    goal,
    ...ports.flatMap((port) =>
      Array.from({ length: 12 }, (_, i) =>
        seaPoint(port, (i * Math.PI) / 6, port.radius * 0.048 + 0.15),
      ),
    ),
  ];
  const delta = new THREE.Vector3();
  const nearest = new THREE.Vector3();
  const clear = (a: THREE.Vector3, b: THREE.Vector3) => {
    delta.subVectors(b, a);
    const lengthSquared = delta.lengthSq();
    if (lengthSquared === 0) return false;
    return ports.every((port) => {
      const t = THREE.MathUtils.clamp(
        nearest.subVectors(port.center, a).dot(delta) / lengthSquared,
        0,
        1,
      );
      return (
        nearest.copy(a).addScaledVector(delta, t).distanceToSquared(port.center) >= port.radius ** 2
      );
    });
  };
  const distance = nodes.map((_, i) => (i === 0 ? 0 : Infinity));
  const previous = nodes.map(() => -1);
  const visited = new Set<number>();
  for (let i = 0; i < nodes.length; i++) {
    let best = -1;
    for (let j = 0; j < nodes.length; j++)
      if (!visited.has(j) && distance[j]! < (distance[best] ?? Infinity)) best = j;
    if (best < 0 || best === 1) break;
    visited.add(best);
    const from = nodes[best]!;
    nodes.forEach((to, j) => {
      if (visited.has(j)) return;
      const length = distance[best]! + from.distanceTo(to);
      if (length < distance[j]! && clear(from, to)) {
        distance[j] = length;
        previous[j] = best;
      }
    });
  }
  if (previous[1] === -1) return null;
  const path: THREE.Vector3[] = [];
  for (let node = 1; node >= 0; node = previous[node]!) path.unshift(nodes[node]!);
  const course = new THREE.CurvePath<THREE.Vector3>();
  for (let i = 1; i < path.length; i++) course.add(new THREE.LineCurve3(path[i - 1]!, path[i]!));
  return course;
}

function sailor() {
  const k = new Kit();
  const teal = "#159b8e",
    gold = "#ffcb62",
    ink = "#142c4c",
    skin = "#eaaa78";
  // A big head, deep blue hair, a brass cap badge and a coral neckerchief.
  k.add(roundBox(0.85, 0.77, 0.54, 0.16), teal, { pos: [0, 0.52, 0] });
  k.add(roundBox(0.79, 0.12, 0.57, 0.05), gold, { pos: [0, 0.6, 0] });
  for (const side of [-1, 1]) {
    k.add(roundBox(0.33, 0.43, 0.44, 0.09), ink, { pos: [side * 0.23, 0, 0.065] });
    k.add(ball(0.16, 1), skin, { pos: [side * 0.56, 1.55, 0] });
    k.add(box(0.09, 0.19, 0.04), ink, { pos: [side * 0.22, 1.56, 0.55] });
    k.add(box(0.028, 0.045, 0.012), "#fff6e2", { pos: [side * 0.22 - 0.021, 1.68, 0.575], ao: 0 });
  }
  k.add(ball(0.64, 2), skin, { pos: [0, 1.54, 0], scale: [1, 0.91, 0.88], ao: 0.17 });
  k.add(ball(0.13, 1), "#f4b883", { pos: [0, 1.51, 0.52] });
  k.add(roundBox(0.15, 0.042, 0.06, 0.014), "#7a3f36", { pos: [0, 1.33, 0.53] });
  k.add(roundBox(0.95, 0.19, 0.64, 0.08), "#f4573d", { pos: [0, 1.1, 0.04] });
  k.add(ball(0.24, 1), "#ff724a", { pos: [0.09, 1.13, 0.41], scale: [0.64, 1, 0.55] });
  k.add(ball(0.69, 2), ink, { pos: [0, 1.89, -0.1], scale: [1, 0.48, 0.92] });
  k.add(cyl(0.65, 0.75, 0.25, 12), teal, { pos: [0, 1.98, -0.08], rot: [0, 0, -0.12], ao: 0.18 });
  k.add(roundBox(1.33, 0.1, 0.53, 0.05), ink, { pos: [0, 1.94, 0.36] });
  k.add(ball(0.14, 1), gold, { pos: [0, 2.12, 0.55], scale: [1, 1, 0.38] });
  const body = k.build("sailor");
  const arms = [-1, 1].map((side) => {
    const kit = new Kit();
    kit.add(cyl(0.145, 0.18, 0.34, 7), teal, { pos: [0, -0.36, 0] });
    kit.add(ball(0.15, 1), skin, { pos: [0, -0.42, 0] });
    const arm = kit.build();
    arm.position.set(side * 0.5, 1.1, 0);
    body.add(arm);
    return arm;
  });
  return { body, left: arms[0]!, right: arms[1]! };
}

function skiff() {
  const kit = new Kit();
  const hull = new THREE.Shape();
  hull.moveTo(0, 2.5);
  hull.bezierCurveTo(1.32, 1.15, 1.13, -1.32, 0.62, -1.85);
  hull.quadraticCurveTo(0, -2.06, -0.62, -1.85);
  hull.bezierCurveTo(-1.13, -1.32, -1.32, 1.15, 0, 2.5);
  const deck = new THREE.ExtrudeGeometry(hull, {
    depth: 0.25,
    bevelSize: 0.16,
    bevelThickness: 0.16,
    bevelSegments: 1,
    curveSegments: 8,
  });
  deck.rotateX(Math.PI / 2);
  // Extrusion is in local -Y; turn the deck so its pointed end faces +Z.
  kit.add(deck, "#a33d34", { pos: [0, 0.56, 0], top: "#f8c886", ao: 0.25 });
  kit.add(roundBox(1.66, 0.12, 0.32, 0.06), "#bd762e", { pos: [0, 0.7, -0.65] });
  kit.add(roundBox(1.47, 0.12, 0.29, 0.06), "#bd762e", { pos: [0, 0.7, 1.12] });
  kit.add(cyl(0.065, 0.11, 4.02, 8), "#71463e", { pos: [0, 0.4, 0.48] });
  kit.add(box(2.62, 0.09, 0.11), "#a76b43", { pos: [0, 3.98, 0.53] });
  const sail = new THREE.PlaneGeometry(2.63, 2.7, 8, 7);
  const vertices = sail.attributes.position!;
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      y = vertices.getY(i);
    vertices.setXYZ(
      i,
      x * (0.82 + y * 0.13) + 0.16 * y,
      y + 0.21 * (x / 1.3) ** 2,
      0.53 * (1 - (x / 1.4) ** 2) * Math.cos(y * 0.72),
    );
  }
  sail.computeVertexNormals();
  const paint = new THREE.MeshStandardMaterial({
    color: "#ff543b",
    side: THREE.DoubleSide,
    roughness: 1,
  });
  const cloth = new THREE.Mesh(sail, paint);
  cloth.position.set(0, 2.61, 0.58);
  cloth.castShadow = true;
  const star = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const r = i % 2 ? 0.18 : 0.49;
    const x = r * Math.cos(angle),
      y = r * Math.sin(angle);
    if (i === 0) star.moveTo(x, y);
    else star.lineTo(x, y);
  }
  const emblem = new THREE.Mesh(
    new THREE.ShapeGeometry(star),
    new THREE.MeshBasicMaterial({
      color: "#ffe7a4",
      side: THREE.DoubleSide,
    }),
  );
  emblem.position.set(0.03, 2.72, 1.12);
  const reverse = emblem.clone();
  reverse.position.z = 1.035;
  const group = kit.build("red-sail skiff");
  group.add(cloth, emblem, reverse);
  return group;
}

const activities: Record<
  Port["activity"],
  {
    rate: number;
    pitch: number;
    lift: number;
    yaw: number;
    color: string;
    prop: () => THREE.BufferGeometry;
  }
> = {
  stadium: {
    rate: 3,
    pitch: 0.6,
    lift: 0.36,
    yaw: 0.28,
    color: "#fff2df",
    prop: () => ball(0.28, 1),
  },
  trophy: {
    rate: 2,
    pitch: 2.4,
    lift: 0.21,
    yaw: 0.55,
    color: "#ffbf34",
    prop: () => cyl(0.35, 0.12, 0.43, 8),
  },
  "ballpark-jp": {
    rate: 2.5,
    pitch: 1.6,
    lift: 0.06,
    yaw: 0.8,
    color: "#dea05d",
    prop: () => cyl(0.085, 0.14, 0.94, 7).rotateZ(-0.45),
  },
  "coin-jars": {
    rate: 2.7,
    pitch: 1.1,
    lift: 0.02,
    yaw: 0.15,
    color: "#ffcf42",
    prop: () => cyl(0.29, 0.29, 0.09, 10).rotateX(Math.PI / 2),
  },
  home: {
    rate: 2.2,
    pitch: 1.22,
    lift: 0.02,
    yaw: 0.32,
    color: "#70d9ff",
    prop: () => roundBox(0.49, 0.43, 0.38),
  },
  feast: {
    rate: 2.2,
    pitch: 1.84,
    lift: 0.13,
    yaw: 0.18,
    color: "#ff9d59",
    prop: () => ball(0.23, 1),
  },
  library: {
    rate: 1.2,
    pitch: 1.22,
    lift: 0,
    yaw: 0.085,
    color: "#ffa950",
    prop: () => box(0.49, 0.09, 0.35),
  },
  wormhole: {
    rate: 2.6,
    pitch: 1.6,
    lift: 0.28,
    yaw: 0.65,
    color: "#ff88f1",
    prop: () => new THREE.OctahedronGeometry(0.29),
  },
  crime: {
    rate: 1.5,
    pitch: 1.85,
    lift: 0,
    yaw: 0.64,
    color: "#a8daf0",
    prop: () => cyl(0.19, 0.16, 0.48, 8).rotateX(Math.PI / 2),
  },
  volcano: {
    rate: 1.5,
    pitch: 1.8,
    lift: 0.06,
    yaw: 0.35,
    color: "#ffcb6e",
    prop: () => torus(0.25, 0.065, 6, 12),
  },
};

export class Sailing {
  readonly group = new THREE.Group();
  private readonly boat = skiff();
  private readonly crew = sailor();
  private readonly props = new Map<Port["activity"], THREE.Group>();
  private readonly wake = new THREE.Group();
  private readonly wakeMaterial = new THREE.MeshBasicMaterial({
    color: "#bcfffa",
    transparent: true,
    depthWrite: false,
    opacity: 0.65,
  });
  private port: Port | null = null;
  private trip: {
    course: THREE.CurvePath<THREE.Vector3>;
    elapsed: number;
    duration: number;
    port: Port;
    berth: THREE.Vector3;
  } | null = null;
  private berth = new THREE.Vector3();
  private heading = forward;
  private landing = 0;
  private point = new THREE.Vector3();
  private look = new THREE.Vector3();

  constructor() {
    this.group.add(this.boat, this.crew.body, this.wake);
    for (const [name, action] of Object.entries(activities)) {
      const kit = new Kit();
      kit.add(action.prop(), action.color, { ao: 0.17, glow: name === "wormhole" });
      if (name === "library") {
        for (const side of [-1, 1])
          kit.add(box(0.21, 0.035, 0.31), "#fff1ca", {
            pos: [side * 0.12, 0.09, 0],
            rot: [0, 0, side * 0.18],
            ao: 0,
          });
      } else if (name === "home") {
        kit.add(cyl(0.08, 0.12, 0.32, 8), action.color, {
          pos: [0, 0.18, 0.24],
          rot: [0.84, 0, 0],
        });
        kit.add(torus(0.16, 0.041, 5, 8), "#d2f7f4", {
          pos: [0, 0.24, -0.19],
          rot: [0, Math.PI / 2, 0],
        });
      } else if (name === "trophy") {
        kit.add(cyl(0.06, 0.055, 0.27, 7), "#d58c24", { pos: [0, -0.25, 0] });
        kit.add(cyl(0.17, 0.21, 0.085, 8), action.color, { pos: [0, -0.25, 0] });
        for (const side of [-1, 1])
          kit.add(torus(0.14, 0.048, 5, 9), action.color, { pos: [side * 0.25, 0.24, 0] });
      } else if (name === "crime") {
        kit.add(action.prop(), action.color, { pos: [-0.27, 0, 0] });
      } else if (name === "feast") {
        kit.add(cyl(0.048, 0.07, 0.18, 6), "#5d923d", { pos: [0, 0.19, 0], rot: [0.45, 0, 0.35] });
      }
      const mesh = kit.build();
      mesh.position.set(0, -0.47, 0.13);
      mesh.visible = false;
      this.crew.right.add(mesh);
      this.props.set(name as Port["activity"], mesh);
    }
    for (const side of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const streak = new THREE.Mesh(new THREE.CircleGeometry(1, 8), this.wakeMaterial);
        streak.rotation.x = -Math.PI / 2;
        streak.renderOrder = 2.5;
        streak.position.set(side * (0.59 + i * 0.31), 0.14, -2.02 - i * 0.62);
        streak.scale.set(0.1 + i * 0.024, 0.36 - i * 0.04, 1);
        this.wake.add(streak);
      }
  }

  place(port: Port, ports: Port[]) {
    this.dock(port, approaches(port, ports)[0] ?? seaPoint(port, forward, 1.1));
  }

  private dock(port: Port, berth: THREE.Vector3) {
    this.trip = null;
    this.landing = 0;
    this.port = port;
    this.berth = berth;
    this.boat.position.copy(this.berth);
    this.heading = Math.atan2(port.center.x - berth.x, port.center.z - berth.z);
  }

  sail(port: Port, ports: Port[], instant: boolean) {
    if (!this.trip && this.port?.activity === port.activity) return false;
    if (!instant) {
      const start = this.boat.position.clone().setY(0);
      if (this.trip) start.copy(this.point).setY(0);
      // Leave room for the hull at the pier. Try neighboring approaches when the front is blocked.
      for (const berth of approaches(port, ports)) {
        const course = chartCourse(start, berth, ports);
        if (!course || course.getLength() < 0.1) continue;
        this.trip = {
          course,
          elapsed: 0,
          duration: THREE.MathUtils.clamp(course.getLength() / 18, 1.65, 5),
          port,
          berth,
        };
        this.point.copy(start);
        return true;
      }
    }
    this.place(port, ports);
    return false;
  }

  update(t: number, dt: number, reduced: boolean) {
    const trip = this.trip;
    const { body, left, right } = this.crew;
    if (trip) {
      trip.elapsed += dt;
      if (reduced || trip.elapsed >= trip.duration) {
        this.dock(trip.port, trip.berth);
        this.landing = reduced ? 0 : 0.64;
      } else {
        const progress = trip.elapsed / trip.duration;
        trip.course.getPoint(progress, this.point);
        trip.course.getPoint(Math.min(1, progress + 0.022), this.look).sub(this.point);
        const yaw = Math.atan2(this.look.x, this.look.z);
        this.heading +=
          Math.atan2(Math.sin(yaw - this.heading), Math.cos(yaw - this.heading)) *
          Math.min(1, dt * 10);
        this.boat.position.copy(this.point);
      }
    }
    const underway = this.trip !== null;
    if (!underway) this.boat.position.copy(this.berth);
    this.boat.position.y = reduced ? 0 : 0.075 + Math.sin(t * 3) * 0.075;
    this.boat.rotation.set(
      reduced ? 0 : Math.sin(t * 2.3) * 0.034,
      this.heading,
      reduced ? 0 : Math.sin(t * 3) * 0.065,
    );
    this.wake.position.copy(this.boat.position).setY(0);
    this.wake.rotation.y = this.heading;
    this.wake.visible = underway;
    this.wakeMaterial.opacity = 0.48 + 0.16 * Math.sin(t * 8);
    for (const [name, prop] of this.props) prop.visible = !underway && name === this.port?.activity;
    if (underway) {
      body.position
        .copy(this.boat.position)
        .add(this.look.set(-Math.sin(this.heading) * 0.96, 0.52, -Math.cos(this.heading) * 0.96));
      body.rotation.set(0, this.heading + 0.4, 0);
      left.rotation.set(-0.85, 0, -0.24);
      right.rotation.set(-1.5, 0, 0.3);
      return this.point;
    }
    if (this.port) {
      const activity = activities[this.port.activity];
      const beat = reduced ? 0 : Math.sin(t * activity.rate);
      if (!reduced && this.landing > 0) {
        this.landing = Math.max(0, this.landing - dt);
        const p = 1 - this.landing / 0.64;
        body.position.copy(this.berth).setY(0.52).lerp(this.port.shore, p);
        body.position.y += 3.6 * Math.sin(p * Math.PI);
        body.rotation.set(0, this.heading, -0.14 * Math.sin(p * Math.PI));
        left.rotation.set(-2.1, 0, -0.56);
        right.rotation.set(-2.1, 0, 0.56);
        this.props.get(this.port.activity)!.visible = false;
        return this.point.copy(body.position).setY(0);
      }
      this.landing = 0;
      body.position.copy(this.port.shore);
      body.position.y += Math.max(0, beat) ** 2 * activity.lift;
      body.rotation.set(0, forward + beat * activity.yaw, beat * 0.07);
      left.rotation.set(-activity.pitch * 0.68 + beat * 0.24, 0, -0.29);
      right.rotation.set(-activity.pitch + beat * 0.42, 0, 0.28);
      const prop = this.props.get(this.port.activity)!;
      switch (this.port.activity) {
        case "stadium":
        case "coin-jars":
          prop.position.z = 0.13 + Math.max(0, beat) ** 2 * 0.85;
          prop.rotation.x = beat * 2;
          break;
        case "library":
          left.rotation.x = right.rotation.x;
          prop.rotation.x = 0.5 - beat * 0.12;
          break;
        case "home":
          right.rotation.z = 0.44 + beat * 0.35;
          prop.rotation.x = 0.65 + beat * 0.58;
          break;
        case "crime":
          // Hold the binoculars with both hands and sweep the horizon.
          left.rotation.x = right.rotation.x = -2.26;
          right.rotation.z = 0.6;
          left.rotation.z = -0.6;
          prop.rotation.x = 2.26;
          break;
        case "feast":
          right.rotation.z = 0.57;
          right.rotation.x = -1.7 - Math.max(0, beat) * 0.65;
          body.rotation.x = Math.max(0, beat) * 0.16;
          break;
        case "trophy":
          right.rotation.x = -2.64 - beat * 0.25;
          prop.rotation.x = -right.rotation.x;
          break;
        case "wormhole":
          prop.position.z = 0.55 + beat * 0.18;
          prop.rotation.y = t;
          break;
        case "ballpark-jp":
          right.rotation.z = 0.6 + 0.55 * beat;
          prop.rotation.z = 0.38 - beat * 0.75;
          break;
      }
    }
    return null;
  }
}
