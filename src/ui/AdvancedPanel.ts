// Auto-generates a deep control panel from ParamSchema. Renders a right-side
// drawer with collapsible Section → Subsection → Control hierarchy. Each
// `lfo: true` slider also gets per-control rate/amp inputs that drive the
// shared LfoBank.

import type { State } from "../engine/State";
import type { LfoBank } from "../engine/Lfo";
import { SCHEMA, type Ctl, type Section, type SubSection } from "./ParamSchema";

export interface AdvancedDeps {
  state: State;
  lfo: LfoBank;
}

// Read current value of a control from State.
function readVal(state: State, c: Ctl): number {
  const obj = state as Record<string, unknown>;
  if (c.kind === "slider") {
    const f = obj[c.field];
    if (typeof f === "number") return f;
    if (Array.isArray(f) && c.index != null) return Number(f[c.index]);
    return 0;
  }
  if (c.kind === "toggle") {
    const f = obj[c.field];
    if (typeof f === "number") {
      if (c.index != null && Array.isArray(f)) return Number((f as unknown as number[])[c.index]) ? 1 : 0;
      return f ? 1 : 0;
    }
    if (Array.isArray(f) && c.index != null) return Number(f[c.index]) ? 1 : 0;
    return 0;
  }
  if (c.kind === "combo") {
    const f = obj[c.field];
    return typeof f === "number" ? f : 0;
  }
  return 0;
}

// Write a scalar value back to State (handling vec components for sliders/toggles).
function writeVal(state: State, c: Ctl, v: number) {
  const obj = state as Record<string, unknown>;
  const idx = (c.kind === "slider" || c.kind === "toggle") ? c.index : undefined;
  if (idx != null) {
    const arr = obj[c.field] as number[] | undefined;
    if (arr) arr[idx] = v;
  } else {
    obj[c.field] = v;
  }
}

// Build a stable DOM id per control for label/lookup.
function ctlId(c: Ctl): string {
  const idx = (c.kind === "slider" || c.kind === "toggle") && c.index != null ? "_" + c.index : "";
  return "ctl_" + c.field + idx;
}

function renderControl(c: Ctl, deps: AdvancedDeps): HTMLElement {
  const row = document.createElement("div");
  row.className = "ctl";
  const id = ctlId(c);

  if (c.kind === "slider") {
    row.innerHTML = `
      <label for="${id}">${c.label}</label>
      <div class="ctl-row">
        <input id="${id}" type="range" min="${c.min}" max="${c.max}"
               step="${c.step ?? 0.001}" value="${readVal(deps.state, c)}">
        <span class="val" id="${id}_v">${readVal(deps.state, c).toFixed(3)}</span>
        ${c.lfo ? `<button class="lfo-btn" data-for="${id}" title="LFO">L</button>` : ""}
      </div>
      ${c.lfo ? `
      <div class="lfo-row" id="${id}_lfo" hidden>
        <label>rate</label>
        <input id="${id}_rate" type="range" min="0" max="0.5" step="0.001" value="0">
        <span class="val" id="${id}_rate_v">0.000</span>
        <label>amp</label>
        <input id="${id}_amp" type="range" min="0" max="${Math.max(Math.abs(c.min), Math.abs(c.max))}"
               step="${c.step ?? 0.001}" value="0">
        <span class="val" id="${id}_amp_v">0.000</span>
      </div>` : ""}
    `;
    const inp = row.querySelector<HTMLInputElement>("#" + id)!;
    const val = row.querySelector<HTMLSpanElement>("#" + id + "_v")!;
    if (c.lfo) deps.lfo.ensure(c.field, c.index ?? null, readVal(deps.state, c));
    inp.addEventListener("input", () => {
      let v = Number(inp.value);
      if (c.asInt) v = Math.round(v);
      writeVal(deps.state, c, v);
      val.textContent = v.toFixed(c.asInt ? 0 : 3);
      if (c.lfo) deps.lfo.setBase(c.field, c.index ?? null, v);
    });
    if (c.lfo) {
      const lfoBtn = row.querySelector<HTMLButtonElement>(".lfo-btn")!;
      const lfoRow = row.querySelector<HTMLDivElement>("#" + id + "_lfo")!;
      lfoBtn.addEventListener("click", () => {
        const isHidden = lfoRow.hasAttribute("hidden");
        if (isHidden) lfoRow.removeAttribute("hidden"); else lfoRow.setAttribute("hidden", "");
        lfoBtn.classList.toggle("on", isHidden);
      });
      const rateInp = row.querySelector<HTMLInputElement>("#" + id + "_rate")!;
      const rateVal = row.querySelector<HTMLSpanElement>("#" + id + "_rate_v")!;
      const ampInp  = row.querySelector<HTMLInputElement>("#" + id + "_amp")!;
      const ampVal  = row.querySelector<HTMLSpanElement>("#" + id + "_amp_v")!;
      rateInp.addEventListener("input", () => {
        const v = Number(rateInp.value);
        rateVal.textContent = v.toFixed(3);
        deps.lfo.setRate(c.field, c.index ?? null, v);
        if (v > 0 || Number(ampInp.value) > 0) lfoBtn.classList.add("active");
        else lfoBtn.classList.remove("active");
      });
      ampInp.addEventListener("input", () => {
        const v = Number(ampInp.value);
        ampVal.textContent = v.toFixed(3);
        deps.lfo.setAmp(c.field, c.index ?? null, v);
        if (v > 0 || Number(rateInp.value) > 0) lfoBtn.classList.add("active");
        else lfoBtn.classList.remove("active");
      });
    }
    return row;
  }

  if (c.kind === "toggle") {
    row.innerHTML = `
      <label class="tog" for="${id}">
        <input id="${id}" type="checkbox" ${readVal(deps.state, c) ? "checked" : ""}>
        <span>${c.label}</span>
      </label>
    `;
    const inp = row.querySelector<HTMLInputElement>("#" + id)!;
    inp.addEventListener("change", () => writeVal(deps.state, c, inp.checked ? 1 : 0));
    return row;
  }

  if (c.kind === "combo") {
    row.innerHTML = `
      <label for="${id}">${c.label}</label>
      <select id="${id}">
        ${c.options.map((o, i) => `<option value="${i}" ${i === readVal(deps.state, c) ? "selected" : ""}>${o}</option>`).join("")}
      </select>
    `;
    const sel = row.querySelector<HTMLSelectElement>("#" + id)!;
    sel.addEventListener("change", () => writeVal(deps.state, c, Number(sel.value)));
    return row;
  }

  return row;
}

function renderSubsection(sub: SubSection, deps: AdvancedDeps): HTMLElement {
  const wrap = document.createElement("details");
  wrap.className = "subsec";
  wrap.innerHTML = `<summary>${sub.title}</summary>`;
  const body = document.createElement("div");
  body.className = "subsec-body";
  for (const c of sub.ctls) body.appendChild(renderControl(c, deps));
  wrap.appendChild(body);
  return wrap;
}

function renderSection(sec: Section, deps: AdvancedDeps): HTMLElement {
  const wrap = document.createElement("details");
  wrap.className = "sec";
  wrap.innerHTML = `<summary class="sec-title">${sec.title}</summary>`;
  const body = document.createElement("div");
  body.className = "sec-body";
  for (const sub of sec.subs) body.appendChild(renderSubsection(sub, deps));
  wrap.appendChild(body);
  return wrap;
}

export function mountAdvancedPanel(deps: AdvancedDeps): { toggle: () => void } {
  const drawer = document.createElement("aside");
  drawer.id = "advpanel";
  drawer.className = "collapsed";
  const header = document.createElement("div");
  header.className = "advhdr";
  header.innerHTML = `
    <span>FULL CONTROLS</span>
    <button id="adv-close" title="Close">×</button>
  `;
  drawer.appendChild(header);
  const body = document.createElement("div");
  body.className = "advbody";
  for (const sec of SCHEMA) body.appendChild(renderSection(sec, deps));
  drawer.appendChild(body);
  document.body.appendChild(drawer);

  function toggle() { drawer.classList.toggle("collapsed"); }
  (document.getElementById("adv-close") as HTMLButtonElement).addEventListener("click", toggle);
  return { toggle };
}
