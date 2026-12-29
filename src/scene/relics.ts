import * as THREE from "three";
import { Kit, box, cyl, ball, torus } from "./kit";
import { tree, type TreeStyle } from "./terrain";
import { mulberry32, range, type Rng } from "./rand";
import type { ThemeId } from "../sites";

// A chain of broken hexagonal sea stacks. The tallest stacks sit at the back
// of each landmark; the two ends tumble down to barely submerged stepping stones.
const coasts: Record<ThemeId, [number, number, number, string, string, string[]]> = {
  stadium: [3.55, 1.6, 4.5, "#ba4938", "#ffaa53", ["#fa783e", "#eacc39"]],
  crime: [5.1, 1.6, 6, "#352945", "#81618d", []],
  trophy: [3.87, 2.1, 4, "#b46746", "#ffd45a", ["#fc6134", "#ff8b32"]],
  "ballpark-jp": [3.15, 1.6, 3, "#625779", "#98d548", ["#ff85b3", "#ffc3db"]],
  "coin-jars": [4.7, 1.45, 2, "#28868d", "#66efbc", ["#25cca5", "#94ef88"]],
  home: [3.94, 2.35, 2.5, "#44747b", "#83d556", ["#158b75", "#60d44e"]],
  feast: [4.5, 1.95, 2.8, "#b85542", "#ffb835", ["#ed4931", "#ff8b31", "#ffd54a"]],
  library: [3.42, 2.45, 5, "#414273", "#56b99a", ["#158478", "#23b991"]],
  wormhole: [4.1, 2.45, 4.8, "#372068", "#9942d9", []],
};
export function coast(k: Kit, id: ThemeId, edge: (a: number) => number, rng: Rng) {
  const [center, span, peak, stone, cap, leaves] = coasts[id];
  const style: TreeStyle = {
    kind: id === "ballpark-jp" ? "blossom" : id === "feast" ? "round" : "pine",
    leaves,
  };
  for (let i = -8; i <= 8; i++) {
    const a = center + (i * span) / 16,
      r = edge(a) + range(rng, 0.15, 1.5),
      x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    const f = 1 - Math.abs(i) / 9;
    const h = 0.2 + peak * f * range(rng, 0.38, 1.22),
      w = range(rng, 0.55, 1.15) + f * 0.55;
    k.add(cyl(w, w * 1.14, h + 1, 6), stone, { pos: [x, -1, z], top: cap });
    if (leaves.length && i % 2 === 0 && h > 0.9)
      tree(k, rng, [x, h, z], style, range(rng, 0.72, 1.32));
    if (id === "wormhole" || id === "crime") {
      const gem = id === "wormhole" ? "#ff53cd" : "#ff3523";
      if (i % 3 === 0)
        k.add(new THREE.OctahedronGeometry(0.47), gem, {
          pos: [x, h + 1, z],
          scale: [0.72, 1.9, 0.72],
          glow: true,
        });
    }
    for (let j = 0; j < 2; j++) {
      const d = r + w + range(rng, 0.2, 2.8),
        b = a + rng() * 0.23;
      k.add(cyl(0.23 + rng() * 0.45, 0.8, range(rng, 0.56, 1.45), 5), stone, {
        pos: [d * Math.cos(b), -0.55, d * Math.sin(b)],
        top: j ? stone : cap,
      });
    }
  }
}

// The sun gate faces down the main staircase. Local x runs across the stair,
// local z points out from the crater, so the stones line up at any camera yaw.
export function sunGate(k: Kit) {
  const rng = mulberry32(328);
  const yaw = Math.PI / 4;
  function block(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    glow = false,
  ) {
    k.add(box(w, h, d), color, {
      pos: [(x + z) * Math.SQRT1_2, y, (z - x) * Math.SQRT1_2],
      rot: [0, yaw, 0],
      glow,
    });
  }
  const stone = "#474060",
    gold = "#ffc456",
    rock = "#46375c";
  for (let i = 0; i < 66; i++) {
    const a = (i * 2 * Math.PI) / 66;
    if (Math.abs(a - yaw) < 0.18) continue;
    const r = range(rng, 11, 14),
      x = r * Math.cos(a),
      z = r * Math.sin(a);
    const h = range(rng, 1, 3.7) + (Math.sin(3 * a + 0.2) + 1) * 1.12;
    const w = range(rng, 1.15, 2.45);
    k.add(cyl(w, w * 1.15, h + 0.6, 6), rock, {
      pos: [x, -0.6, z],
      top: i % 3 ? "#73ca47" : "#b9e947",
    });
    if (i % 3 !== 1)
      tree(
        k,
        rng,
        [x, h, z],
        { kind: "pine", leaves: ["#13a681", "#42ca67", "#298f74", "#b7db37"] },
        range(rng, 0.75, 1.7),
      );
    for (let j = 0; j < 3; j++)
      k.add(ball(0.38 + rng() * 0.48), j ? "#9edf3c" : "#ff8f35", {
        pos: [x + 0.6 * rng(), h + 0.15, z + 0.7 * rng()],
      });
    const d = r + range(rng, 2.4, 4.6);
    k.add(cyl(0.4 + rng(), 1.25, range(rng, 0.7, 2.2), 6), rock, {
      pos: [d * Math.cos(a), -0.55, d * Math.sin(a)],
      top: "#776592",
    });
  }
  for (let i = 0; i < 14; i++)
    block(
      0,
      -0.5,
      17 - i * 0.53,
      4.6 - i * 0.09,
      1 + i * 0.24,
      0.61,
      i % 2 ? "#b39482" : "#dec398",
    );
  for (const sign of [-1, 1]) {
    const x = sign * 2.25;
    for (const [y, w, h, c] of [
      [0, 2, 3.8, stone],
      [3.8, 2, 0.32, gold],
      [4.12, 1.5, 3.9, stone],
      [8, 2, 0.55, "#887082"],
      [8.55, 1.75, 0.18, gold],
      [8.73, 1.4, 0.7, stone],
    ] as const)
      block(x, y, 12, w, h, w, c);
    block(x, 5, 12.76, 0.16, 2, 0.05, "#ff9b36", true);
    for (let i = 0; i < 3; i++)
      block(sign * 2.55, 0, 14 + i * 1.35, 0.86, 2.55 - i * 0.59, 0.86, stone);
  }
  block(0, 7.7, 12, 6.7, 0.71, 1.45, stone);
  block(0, 8.41, 12, 6.9, 0.16, 1.5, gold);
  const pos: [number, number, number] = [9.25, 8.18, 9.25];
  k.add(torus(0.91, 0.12, 5, 12), gold, { pos, rot: [0, yaw, 0], glow: true });
  k.add(new THREE.OctahedronGeometry(0.54), "#ff7526", { pos, scale: [1, 1.44, 1], glow: true });
}
