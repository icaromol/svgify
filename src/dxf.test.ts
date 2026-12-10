import { describe, expect, it } from "vitest";
import {
  ellipsePath,
  flattenPath,
  nearestAci,
  parseHex,
  rectPath,
  writeDxf,
} from "./dxf";

function pairs(dxf: string): [string, string][] {
  const lines = dxf.trimEnd().split("\n");
  const result: [string, string][] = [];
  for (let i = 0; i < lines.length; i += 2) {
    result.push([lines[i] ?? "", lines[i + 1] ?? ""]);
  }
  return result;
}

function vertices(dxf: string): [number, number][] {
  const list = pairs(dxf);
  const out: [number, number][] = [];
  list.forEach(([code, value], index) => {
    if (code === "0" && value === "VERTEX") {
      const x = list.slice(index).find(([c]) => c === "10")?.[1];
      const y = list.slice(index).find(([c]) => c === "20")?.[1];
      out.push([Number(x), Number(y)]);
    }
  });
  return out;
}

describe("flattenPath", () => {
  it("keeps straight segments as they are and drops the closing duplicate", () => {
    const [contour] = flattenPath("M0,0L10,0L10,10L0,0Z", "", 0.05);
    expect(contour?.closed).toBe(true);
    expect(contour?.points).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
    ]);
  });

  it("handles relative, horizontal and vertical commands", () => {
    const [contour] = flattenPath("m1,1h4v4h-4z", "", 0.05);
    expect(contour?.points).toEqual([
      { x: 1, y: 1 },
      { x: 5, y: 1 },
      { x: 5, y: 5 },
      { x: 1, y: 5 },
    ]);
  });

  it("splits a path into one contour per subpath, open ones stay open", () => {
    const contours = flattenPath("M0,0L1,0L1,1ZM5,5L6,6", "", 0.05);
    expect(contours).toHaveLength(2);
    expect(contours[0]?.closed).toBe(true);
    expect(contours[1]?.closed).toBe(false);
  });

  it("flattens arcs within the tolerance", () => {
    const tolerance = 0.01;
    const [contour] = flattenPath(ellipsePath(0, 0, 10, 10), "", tolerance);
    expect(contour?.closed).toBe(true);
    expect(contour?.points.length).toBeGreaterThan(16);
    for (const point of contour?.points ?? []) {
      expect(Math.abs(Math.hypot(point.x, point.y) - 10)).toBeLessThan(0.05);
    }
  });

  it("flattens cubic and quadratic curves and ends on their end points", () => {
    const [cubic] = flattenPath("M0,0C0,10 10,10 10,0", "", 0.01);
    expect(cubic?.points.at(-1)).toEqual({ x: 10, y: 0 });
    expect(cubic?.points.length).toBeGreaterThan(4);
    const [quad] = flattenPath("M0,0Q5,10 10,0T20,0", "", 0.01);
    expect(quad?.points.at(-1)).toEqual({ x: 20, y: 0 });
  });

  it("applies the SVG transform", () => {
    const [contour] = flattenPath("M0,0L1,0", "translate(5,5) scale(2)", 0.05);
    expect(contour?.points).toEqual([
      { x: 5, y: 5 },
      { x: 7, y: 5 },
    ]);
  });

  it("drops degenerate subpaths", () => {
    expect(flattenPath("M3,3Z", "", 0.05)).toEqual([]);
  });
});

describe("rectPath", () => {
  it("draws a plain rectangle", () => {
    const [contour] = flattenPath(rectPath(1, 2, 3, 4), "", 0.05);
    expect(contour?.points).toEqual([
      { x: 1, y: 2 },
      { x: 4, y: 2 },
      { x: 4, y: 6 },
      { x: 1, y: 6 },
    ]);
  });

  it("rounds corners and clamps the radius to half the side", () => {
    const [contour] = flattenPath(rectPath(0, 0, 10, 4, 5), "", 0.01);
    const xs = contour?.points.map((p) => p.x) ?? [];
    const ys = contour?.points.map((p) => p.y) ?? [];
    expect(Math.min(...xs)).toBeCloseTo(0);
    expect(Math.max(...xs)).toBeCloseTo(10);
    expect(Math.min(...ys)).toBeCloseTo(0);
    expect(Math.max(...ys)).toBeCloseTo(4);
    expect(contour?.points).not.toContainEqual({ x: 0, y: 0 });
  });
});

describe("colors", () => {
  it("normalizes hex colors", () => {
    expect(parseHex("#fff")).toBe("FFFFFF");
    expect(parseHex(" #1d4ed8 ")).toBe("1D4ED8");
    expect(parseHex("red")).toBeUndefined();
  });

  it("maps colors to the nearest basic AutoCAD color index", () => {
    expect(nearestAci("FF0000")).toBe(1);
    expect(nearestAci("1D4ED8")).toBe(5);
    expect(nearestAci("000000")).toBe(7);
    expect(nearestAci("FFFFFF")).toBe(7);
  });
});

describe("writeDxf", () => {
  const box = { x: -0.5, y: -0.5, width: 64, height: 64 };
  const dxf = writeDxf(
    [
      { d: "M9.5,9.5H54.5V54.5H9.5Z", transform: "", color: "#1d4ed8" },
      { d: "M0,0L1,1", transform: "", color: "url(#g)" },
    ],
    box,
  );

  it("writes an R12 file with header, tables, entities and EOF", () => {
    const list = pairs(dxf);
    expect(list[0]).toEqual(["0", "SECTION"]);
    expect(list).toContainEqual(["1", "AC1009"]);
    expect(list.filter(([, v]) => v === "SECTION")).toHaveLength(3);
    expect(list.at(-1)).toEqual(["0", "EOF"]);
  });

  it("puts each color on its own layer, unknown colors on layer 0", () => {
    const list = pairs(dxf);
    expect(list).toContainEqual(["2", "COLOR_1D4ED8"]);
    expect(list).toContainEqual(["8", "COLOR_1D4ED8"]);
    expect(list).toContainEqual(["8", "0"]);
  });

  it("flips Y and moves the view box origin to (0, 0)", () => {
    expect(vertices(dxf).slice(0, 4)).toEqual([
      [10, 54],
      [55, 54],
      [55, 9],
      [10, 9],
    ]);
  });

  it("marks closed contours as closed polylines", () => {
    const flags = pairs(dxf)
      .filter(([code]) => code === "70")
      .slice(-2)
      .map(([, value]) => value);
    expect(flags).toEqual(["1", "0"]);
  });
});
