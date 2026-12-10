import { type Box, ellipsePath, rectPath, type Shape, writeDxf } from "./dxf";

const NOT_RENDERED = new Set([
  "defs",
  "metadata",
  "title",
  "desc",
  "clipPath",
  "mask",
  "symbol",
  "style",
]);

const MAX_USE_DEPTH = 8;

function numberAttr(element: Element, name: string, fallback = 0): number {
  const value = Number.parseFloat(element.getAttribute(name) ?? "");
  return Number.isFinite(value) ? value : fallback;
}

function viewBox(svg: Element): Box {
  const parts = (svg.getAttribute("viewBox") ?? "")
    .split(/[\s,]+/)
    .filter(Boolean)
    .map(Number);
  if (parts.length === 4 && parts.every(Number.isFinite)) {
    const [x = 0, y = 0, width = 0, height = 0] = parts;
    return { x, y, width, height };
  }
  return {
    x: 0,
    y: 0,
    width: numberAttr(svg, "width"),
    height: numberAttr(svg, "height"),
  };
}

function pathData(element: Element): string | undefined {
  switch (element.localName) {
    case "path":
      return element.getAttribute("d") ?? undefined;
    case "rect": {
      const rx = numberAttr(element, "rx", numberAttr(element, "ry"));
      const ry = numberAttr(element, "ry", rx);
      return rectPath(
        numberAttr(element, "x"),
        numberAttr(element, "y"),
        numberAttr(element, "width"),
        numberAttr(element, "height"),
        rx,
        ry,
      );
    }
    case "circle": {
      const r = numberAttr(element, "r");
      return ellipsePath(
        numberAttr(element, "cx"),
        numberAttr(element, "cy"),
        r,
        r,
      );
    }
    case "ellipse":
      return ellipsePath(
        numberAttr(element, "cx"),
        numberAttr(element, "cy"),
        numberAttr(element, "rx"),
        numberAttr(element, "ry"),
      );
    case "polygon":
    case "polyline": {
      const points = (element.getAttribute("points") ?? "").trim();
      if (!points) return undefined;
      return `M${points}${element.localName === "polygon" ? "Z" : ""}`;
    }
    case "line":
      return `M${numberAttr(element, "x1")},${numberAttr(element, "y1")}L${numberAttr(element, "x2")},${numberAttr(element, "y2")}`;
    default:
      return undefined;
  }
}

export function svgToDxf(svg: string): string {
  const document = new DOMParser().parseFromString(svg, "image/svg+xml");
  const root = document.documentElement;
  if (root.localName !== "svg") {
    throw new Error("The vector result is not a valid SVG.");
  }

  const shapes: Shape[] = [];

  function walk(
    element: Element,
    transform: string,
    fill: string,
    stroke: string,
    useDepth: number,
  ) {
    if (NOT_RENDERED.has(element.localName)) return;
    if (element.getAttribute("display") === "none") return;

    const ownTransform = element.getAttribute("transform");
    const combined = ownTransform ? `${transform} ${ownTransform}` : transform;
    const ownFill = element.getAttribute("fill") ?? fill;
    const ownStroke = element.getAttribute("stroke") ?? stroke;

    if (element.localName === "use") {
      if (useDepth >= MAX_USE_DEPTH) return;
      const href =
        element.getAttribute("href") ??
        element.getAttributeNS("http://www.w3.org/1999/xlink", "href");
      const target = href?.startsWith("#")
        ? document.getElementById(href.slice(1))
        : null;
      if (!target) return;
      const offset = `translate(${numberAttr(element, "x")},${numberAttr(element, "y")})`;
      walk(target, `${combined} ${offset}`, ownFill, ownStroke, useDepth + 1);
      return;
    }

    const d = pathData(element);
    if (d !== undefined) {
      const visible = ownFill !== "none" || ownStroke !== "none";
      if (visible && d.trim()) {
        shapes.push({
          d,
          transform: combined.trim(),
          color: ownFill !== "none" ? ownFill : ownStroke,
        });
      }
      return;
    }

    for (const child of element.children) {
      walk(child, combined, ownFill, ownStroke, useDepth);
    }
  }

  for (const child of root.children) {
    walk(
      child,
      root.getAttribute("transform") ?? "",
      root.getAttribute("fill") ?? "#000000",
      root.getAttribute("stroke") ?? "none",
      0,
    );
  }

  return writeDxf(shapes, viewBox(root));
}
