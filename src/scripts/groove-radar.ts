import axes from "../../data/radar-axes.json";

function element(selector: string) {
  return document.querySelector<HTMLElement>(selector)!;
}
function svg(parent: Element, tag: string, attrs: Record<string, string | number>, text = "") {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  node.textContent = text;
  parent.append(node);
  return node;
}

// Clockwise from the top. Keep the table in the familiar Stream, Voltage, Air, Freeze, Chaos order.
const order = [0, 1, 4, 3, 2];
const labels = [
  [260, 43],
  [463, 198],
  [392, 441],
  [128, 441],
  [57, 198],
];
const point = (i: number, r: number) => [
  260 + r * Math.sin(i * Math.PI * 0.4),
  269 - r * Math.cos(i * Math.PI * 0.4),
];
const points = (values: number[]) => order.map((a, i) => point(i, Math.min(100, values[a]) * 1.64).join(",")).join(" ");

function buildChart() {
  const grid = element("#grid");
  for (let i = 0; i < 100; i++) {
    const [x1, y1] = point(i / 20, 174),
      [x2, y2] = point(i / 20, i % 5 ? 177 : 182);
    svg(grid, "line", {
      x1,
      x2,
      y1,
      y2,
      stroke: "#bfdeed",
      opacity: i % 5 ? 0.3 : 0.66,
      "stroke-width": 1.25,
    });
  }
  for (let scale = 20; scale <= 100; scale += 20) {
    svg(grid, "polygon", {
      points: points(Array(5).fill(scale)),
      fill: "none",
      stroke: "#b4e4ff",
      opacity: scale === 100 ? 0.62 : 0.3,
      "stroke-width": 1.2,
    });
  }
  const vertices = order.map((axis, i) => {
    const [x, y] = labels[i],
      [x2, y2] = point(i, 164),
      { name, color } = axes[axis];
    svg(grid, "line", {
      x1: 260,
      y1: 269,
      x2,
      y2,
      stroke: "#c3e8fd",
      opacity: 0.45,
      "stroke-dasharray": "3 4",
    });
    const group = svg(element("#labels"), "g", { class: "chart-label" });
    svg(group, "text", { x, y, class: "label", fill: color }, name.toUpperCase());
    const amount = svg(group, "text", { x, y: y + 30, class: "amount" });
    const badge = svg(group, "text", { x, y: y + 46, class: "max", fill: color });
    const dot = svg(element("#dots"), "circle", {
      r: 5,
      fill: color,
      stroke: "#00141f",
      "stroke-width": 1.6,
    });
    return { axis, amount, badge, dot };
  });
  let frame = 0;
  let rendered: number[] | undefined;
  function polygon(values: number[]) {
    rendered = values;
    if (!grid.isConnected) return;
    const shape = points(values);
    for (const selector of ["#shape", "#aura"]) element(selector).setAttribute("points", shape);
    vertices.forEach(({ axis, dot }, i) => {
      const [x, y] = point(i, Math.min(100, values[axis]) * 1.64);
      dot.setAttribute("cx", String(x));
      dot.setAttribute("cy", String(y));
      dot.setAttribute("visibility", values[axis] ? "visible" : "hidden");
    });
  }
  return (values: number[]) => {
    for (const { axis, amount, badge } of vertices) {
      amount.textContent = String(values[axis]);
      badge.textContent = values[axis] > 100 ? "×2" : values[axis] === 100 ? "MAX" : "";
    }
    cancelAnimationFrame(frame);
    if (!rendered || matchMedia("(prefers-reduced-motion: reduce)").matches) return polygon(values);
    const start = performance.now(),
      from = rendered;
    function grow(t: number) {
      const k = Math.min(1, Math.max(0, (t - start) / 380));
      polygon(values.map((v, j) => v + (from[j] - v) * (1 - k) ** 3));
      if (k < 1) frame = requestAnimationFrame(grow);
    }
    frame = requestAnimationFrame(grow);
  };
}

function setupHints() {
  const hint = element("#hint"),
    original = hint.textContent;
  const buttons = document.querySelectorAll<HTMLButtonElement>(".head button");
  buttons.forEach((button, index) => {
    button.onclick = () => {
      const selected = button.getAttribute("aria-pressed") !== "true";
      buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(selected && index === i)));
      document.querySelectorAll<HTMLElement>(".metric").forEach((cell) => {
        cell.classList.toggle("active", selected && Number(cell.dataset.axis) === index);
      });
      hint.textContent = original;
      if (selected) {
        const label = document.createElement("b");
        label.style.color = axes[index].color;
        label.textContent = axes[index].name;
        hint.replaceChildren(label, "  " + axes[index].help);
      }
    };
  });
}

export function setupRadar(chapters: HTMLButtonElement[]) {
  const update = buildChart();
  setupHints();
  const names = chapters.map((button) => button.querySelector(".cue-name")!.textContent!);
  const scores = chapters.map((button) =>
    Array.from(button.querySelectorAll(".metric"), (cell) => Number(cell.textContent)),
  );
  const pin = element("#pin"),
    view = element("#view"),
    radar = element("#radar");
  let active = 0,
    pinned = -1,
    cover = false;
  function compare() {
    element("#pinned").hidden = pinned < 0 || cover;
    element("#pinned").textContent = pinned < 0 ? "" : names[pinned];
    const ghost = element("#ghost");
    ghost.setAttribute("visibility", pinned < 0 || pinned === active ? "hidden" : "visible");
    if (pinned >= 0) ghost.setAttribute("points", points(scores[pinned]));
    pin.setAttribute("aria-pressed", String(pinned >= 0));
    pin.querySelector("span")!.textContent = pinned < 0 ? "Pin to compare" : "Unpin " + names[pinned];
  }
  function display() {
    view.textContent = cover ? "Show radar" : "Show cover";
    element("#viewname").textContent = cover ? "Cover art" : "Groove Radar";
    radar.style.display = cover ? "none" : "block";
    element(".shade").hidden = cover;
    pin.hidden = cover;
    compare();
  }
  pin.onclick = () => {
    pinned = pinned < 0 ? active : -1;
    compare();
  };
  view.onclick = () => {
    cover = !cover;
    display();
  };
  element(".topline").hidden = false;
  element(".about").hidden = false;
  display();
  return (index: number) => {
    active = index;
    element("#chapterName").textContent = names[index];
    element("#chapterNum").textContent = String(index + 1).padStart(2, "0");
    element("#note").textContent = chapters[index].dataset.note!;
    radar.setAttribute("aria-label", chapters[index].getAttribute("aria-label")!);
    compare();
    update(scores[index]);
  };
}
