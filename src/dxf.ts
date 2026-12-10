import svgpath from "svgpath";

export interface Point {
  x: number;
  y: number;
}

export interface Contour {
  points: Point[];
  closed: boolean;
}

export interface Shape {
  d: string;
  transform: string;
  color: string;
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

const MAX_DEPTH = 16;

function distanceToChord(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy);
  if (length === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  return Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / length;
}

function mid(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function flattenCubic(
  p0: Point,
  p1: Point,
  p2: Point,
  p3: Point,
  tolerance: number,
  out: Point[],
  depth = 0,
) {
  const flat =
    Math.max(distanceToChord(p1, p0, p3), distanceToChord(p2, p0, p3)) <=
    tolerance;
  if (flat || depth >= MAX_DEPTH) {
    out.push(p3);
    return;
  }
  const p01 = mid(p0, p1);
  const p12 = mid(p1, p2);
  const p23 = mid(p2, p3);
  const p012 = mid(p01, p12);
  const p123 = mid(p12, p23);
  const center = mid(p012, p123);
  flattenCubic(p0, p01, p012, center, tolerance, out, depth + 1);
  flattenCubic(center, p123, p23, p3, tolerance, out, depth + 1);
}

export function flattenPath(
  d: string,
  transform: string,
  tolerance: number,
): Contour[] {
  const contours: Contour[] = [];
  let current: Contour | undefined;
  let start: Point = { x: 0, y: 0 };
  let last: Point = { x: 0, y: 0 };

  const begin = (point: Point) => {
    current = { points: [point], closed: false };
    contours.push(current);
    start = point;
    last = point;
  };
  const lineTo = (point: Point) => {
    if (!current) begin(last);
    current?.points.push(point);
    last = point;
  };

  svgpath(d)
    .transform(transform)
    .abs()
    .unshort()
    .unarc()
    .iterate((segment) => {
      switch (segment[0]) {
        case "M":
          begin({ x: segment[1], y: segment[2] });
          break;
        case "L":
          lineTo({ x: segment[1], y: segment[2] });
          break;
        case "H":
          lineTo({ x: segment[1], y: last.y });
          break;
        case "V":
          lineTo({ x: last.x, y: segment[1] });
          break;
        case "C": {
          if (!current) begin(last);
          const end = { x: segment[5], y: segment[6] };
          flattenCubic(
            last,
            { x: segment[1], y: segment[2] },
            { x: segment[3], y: segment[4] },
            end,
            tolerance,
            current?.points ?? [],
          );
          last = end;
          break;
        }
        case "Q": {
          if (!current) begin(last);
          const control = { x: segment[1], y: segment[2] };
          const end = { x: segment[3], y: segment[4] };
          flattenCubic(
            last,
            {
              x: last.x + (2 / 3) * (control.x - last.x),
              y: last.y + (2 / 3) * (control.y - last.y),
            },
            {
              x: end.x + (2 / 3) * (control.x - end.x),
              y: end.y + (2 / 3) * (control.y - end.y),
            },
            end,
            tolerance,
            current?.points ?? [],
          );
          last = end;
          break;
        }
        case "Z":
        case "z":
          if (current) current.closed = true;
          current = undefined;
          last = start;
          break;
      }
    });

  for (const contour of contours) {
    const first = contour.points[0];
    const end = contour.points.at(-1);
    if (
      contour.closed &&
      contour.points.length > 1 &&
      first &&
      end &&
      first.x === end.x &&
      first.y === end.y
    ) {
      contour.points.pop();
    }
  }
  return contours.filter((contour) => contour.points.length > 1);
}

export function rectPath(
  x: number,
  y: number,
  width: number,
  height: number,
  rx = 0,
  ry = rx,
): string {
  const cx = Math.min(Math.max(rx, 0), width / 2);
  const cy = Math.min(Math.max(ry, 0), height / 2);
  if (cx === 0 || cy === 0) {
    return `M${x},${y}H${x + width}V${y + height}H${x}Z`;
  }
  const arc = (dx: number, dy: number) => `A${cx},${cy} 0 0 1 ${dx},${dy}`;
  return [
    `M${x + cx},${y}`,
    `H${x + width - cx}`,
    arc(x + width, y + cy),
    `V${y + height - cy}`,
    arc(x + width - cx, y + height),
    `H${x + cx}`,
    arc(x, y + height - cy),
    `V${y + cy}`,
    arc(x + cx, y),
    "Z",
  ].join("");
}

export function ellipsePath(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
): string {
  return `M${cx - rx},${cy}A${rx},${ry} 0 1 0 ${cx + rx},${cy}A${rx},${ry} 0 1 0 ${cx - rx},${cy}Z`;
}

const BASIC_COLORS: [number, number, number, number][] = [
  [1, 255, 0, 0],
  [2, 255, 255, 0],
  [3, 0, 255, 0],
  [4, 0, 255, 255],
  [5, 0, 0, 255],
  [6, 255, 0, 255],
  [7, 0, 0, 0],
  [7, 255, 255, 255],
  [8, 128, 128, 128],
  [9, 192, 192, 192],
];

export function parseHex(color: string): string | undefined {
  const value = color.trim().toLowerCase();
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(value);
  if (short) {
    return `${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`.toUpperCase();
  }
  const long = /^#([0-9a-f]{6})$/.exec(value);
  return long?.[1]?.toUpperCase();
}

export function nearestAci(hex: string): number {
  const r = Number.parseInt(hex.slice(0, 2), 16);
  const g = Number.parseInt(hex.slice(2, 4), 16);
  const b = Number.parseInt(hex.slice(4, 6), 16);
  let best = 7;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const [aci, cr, cg, cb] of BASIC_COLORS) {
    const distance = (r - cr) ** 2 + (g - cg) ** 2 + (b - cb) ** 2;
    if (distance < bestDistance) {
      best = aci;
      bestDistance = distance;
    }
  }
  return best;
}

function layerFor(color: string): { name: string; aci: number } {
  const hex = parseHex(color);
  if (!hex) return { name: "0", aci: 7 };
  return { name: `COLOR_${hex}`, aci: nearestAci(hex) };
}

function number(value: number): string {
  const rounded = Math.round(value * 10000) / 10000;
  return Object.is(rounded, -0) ? "0" : String(rounded);
}

export function writeDxf(shapes: Shape[], box: Box, tolerance = 0.05): string {
  const lines: string[] = [];
  const emit = (code: number, value: string | number) => {
    lines.push(String(code), String(value));
  };
  const flipX = (x: number) => number(x - box.x);
  const flipY = (y: number) => number(box.y + box.height - y);

  const layers = new Map<string, number>([["0", 7]]);
  const entities: { layer: string; contour: Contour }[] = [];
  for (const shape of shapes) {
    const layer = layerFor(shape.color);
    layers.set(layer.name, layer.aci);
    for (const contour of flattenPath(shape.d, shape.transform, tolerance)) {
      entities.push({ layer: layer.name, contour });
    }
  }

  emit(0, "SECTION");
  emit(2, "HEADER");
  emit(9, "$ACADVER");
  emit(1, "AC1009");
  emit(9, "$EXTMIN");
  emit(10, 0);
  emit(20, 0);
  emit(9, "$EXTMAX");
  emit(10, number(box.width));
  emit(20, number(box.height));
  emit(0, "ENDSEC");

  emit(0, "SECTION");
  emit(2, "TABLES");
  emit(0, "TABLE");
  emit(2, "LTYPE");
  emit(70, 1);
  emit(0, "LTYPE");
  emit(2, "CONTINUOUS");
  emit(70, 0);
  emit(3, "Solid line");
  emit(72, 65);
  emit(73, 0);
  emit(40, 0);
  emit(0, "ENDTAB");
  emit(0, "TABLE");
  emit(2, "LAYER");
  emit(70, layers.size);
  for (const [name, aci] of layers) {
    emit(0, "LAYER");
    emit(2, name);
    emit(70, 0);
    emit(62, aci);
    emit(6, "CONTINUOUS");
  }
  emit(0, "ENDTAB");
  emit(0, "ENDSEC");

  emit(0, "SECTION");
  emit(2, "ENTITIES");
  for (const { layer, contour } of entities) {
    emit(0, "POLYLINE");
    emit(8, layer);
    emit(66, 1);
    emit(10, 0);
    emit(20, 0);
    emit(30, 0);
    emit(70, contour.closed ? 1 : 0);
    for (const point of contour.points) {
      emit(0, "VERTEX");
      emit(8, layer);
      emit(10, flipX(point.x));
      emit(20, flipY(point.y));
      emit(30, 0);
    }
    emit(0, "SEQEND");
    emit(8, layer);
  }
  emit(0, "ENDSEC");
  emit(0, "EOF");

  return `${lines.join("\n")}\n`;
}
