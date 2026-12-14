/**
 * RSRlib — Pure Vanilla JS Interactive SVG Charts (Bar, Line, Donut)
 * Supports hover tooltips, responsive layout, and Light/Dark themes.
 */
const Charts = (() => {
  const PALETTE = ["#6366f1", "#06b6d4", "#10b981", "#f59e0b", "#ec4899", "#8b5cf6", "#3b82f6"];

  function ensureTooltip(container) {
    let tip = container.querySelector(".chart-tooltip");
    if (!tip) {
      tip = document.createElement("div");
      tip.className = "chart-tooltip";
      container.appendChild(tip);
    }
    return tip;
  }

  function renderBarChart(container, data, { height = 250, valuePrefix = "" } = {}) {
    if (!container) return;
    if (!data || !data.length) {
      container.innerHTML = Utils.renderEmptyState("No Chart Data", "Records will visualize here automatically.");
      return;
    }

    const width = 560;
    const padL = 42, padR = 16, padT = 18, padB = 36;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;
    const maxVal = Math.max(1, ...data.map(d => d.value));
    const step = plotW / data.length;
    const barW = Math.min(38, step * 0.56);

    let gridSvg = "";
    for (let i = 0; i <= 4; i++) {
      const y = padT + (plotH * i) / 4;
      const val = Math.round(maxVal * (1 - i / 4));
      gridSvg += `
        <line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="var(--border-color)" stroke-dasharray="4 4"/>
        <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="var(--text-muted)">${valuePrefix}${val}</text>
      `;
    }

    const barsSvg = data.map((d, i) => {
      const h = (d.value / maxVal) * plotH;
      const x = padL + i * step + (step - barW) / 2;
      const y = padT + plotH - h;
      const color = d.color || PALETTE[i % PALETTE.length];
      return `
        <g class="chart-bar-group" data-label="${Utils.escapeHtml(d.label)}" data-value="${valuePrefix}${d.value}" style="cursor:pointer;">
          <rect x="${x}" y="${y}" width="${barW}" height="${Math.max(2, h)}" rx="6" fill="${color}" opacity="0.92">
            <animate attributeName="height" from="0" to="${Math.max(2, h)}" dur="0.45s" fill="freeze"/>
            <animate attributeName="y" from="${padT + plotH}" to="${y}" dur="0.45s" fill="freeze"/>
          </rect>
          <text x="${x + barW / 2}" y="${height - 12}" text-anchor="middle" font-size="11" fill="var(--text-muted)">${Utils.escapeHtml(d.label.slice(0, 8))}</text>
        </g>
      `;
    }).join("");

    container.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:${height}px;overflow:visible;">
        ${gridSvg}
        ${barsSvg}
      </svg>
    `;

    const tip = ensureTooltip(container);
    container.querySelectorAll(".chart-bar-group").forEach(el => {
      el.addEventListener("mouseenter", (e) => {
        const rect = container.getBoundingClientRect();
        const box = el.getBoundingClientRect();
        tip.textContent = `${el.dataset.label}: ${el.dataset.value}`;
        tip.style.left = `${box.left - rect.left + box.width / 2}px`;
        tip.style.top = `${box.top - rect.top}px`;
        tip.style.opacity = "1";
      });
      el.addEventListener("mouseleave", () => {
        tip.style.opacity = "0";
      });
    });
  }

  function renderLineChart(container, data, { height = 240, color = "#6366f1", valuePrefix = "" } = {}) {
    if (!container) return;
    if (!data || !data.length) {
      container.innerHTML = Utils.renderEmptyState("No Trend Data", "Activity trends appear as transactions grow.");
      return;
    }

    const width = 560;
    const padL = 42, padR = 20, padT = 20, padB = 34;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;
    const maxVal = Math.max(1, ...data.map(d => d.value));

    const points = data.map((d, i) => {
      const x = padL + (data.length === 1 ? plotW / 2 : (i / (data.length - 1)) * plotW);
      const y = padT + plotH - (d.value / maxVal) * plotH;
      return { x, y, ...d };
    });

    const polyPoints = points.map(p => `${p.x},${p.y}`).join(" ");
    const areaPath = `M ${points[0].x},${padT + plotH} L ${points.map(p => `${p.x},${p.y}`).join(" L ")} L ${points[points.length - 1].x},${padT + plotH} Z`;
    const gradId = `lineArea-${Math.random().toString(36).slice(2, 7)}`;

    let gridSvg = "";
    for (let i = 0; i <= 4; i++) {
      const y = padT + (plotH * i) / 4;
      const val = Math.round(maxVal * (1 - i / 4));
      gridSvg += `
        <line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="var(--border-color)" stroke-dasharray="4 4"/>
        <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="var(--text-muted)">${valuePrefix}${val}</text>
      `;
    }

    const dotsSvg = points.map(p => `
      <g class="chart-dot-group" data-label="${Utils.escapeHtml(p.label)}" data-value="${valuePrefix}${p.value}" style="cursor:pointer;">
        <circle cx="${p.x}" cy="${p.y}" r="5.5" fill="${color}" stroke="var(--bg-surface)" stroke-width="2.5"/>
        <text x="${p.x}" y="${height - 10}" text-anchor="middle" font-size="11" fill="var(--text-muted)">${Utils.escapeHtml(p.label)}</text>
      </g>
    `).join("");

    container.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:${height}px;overflow:visible;">
        <defs>
          <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${color}" stop-opacity="0.34"/>
            <stop offset="100%" stop-color="${color}" stop-opacity="0.0"/>
          </linearGradient>
        </defs>
        ${gridSvg}
        <path d="${areaPath}" fill="url(#${gradId})"/>
        <polyline fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="${polyPoints}"/>
        ${dotsSvg}
      </svg>
    `;

    const tip = ensureTooltip(container);
    container.querySelectorAll(".chart-dot-group").forEach(el => {
      el.addEventListener("mouseenter", () => {
        const rect = container.getBoundingClientRect();
        const dot = el.querySelector("circle").getBoundingClientRect();
        tip.textContent = `${el.dataset.label}: ${el.dataset.value}`;
        tip.style.left = `${dot.left - rect.left + dot.width / 2}px`;
        tip.style.top = `${dot.top - rect.top}px`;
        tip.style.opacity = "1";
      });
      el.addEventListener("mouseleave", () => {
        tip.style.opacity = "0";
      });
    });
  }

  function renderDonutChart(container, data, { size = 190, centerLabel = "Total" } = {}) {
    if (!container) return;
    const total = data.reduce((acc, d) => acc + d.value, 0);
    if (!data.length || total === 0) {
      container.innerHTML = Utils.renderEmptyState("No Breakdown Data", "Nothing to display yet.");
      return;
    }

    const r = 64;
    const c = 2 * Math.PI * r;
    let offset = 0;

    const segments = data.map((d, i) => {
      const pct = d.value / total;
      const dash = pct * c;
      const color = d.color || PALETTE[i % PALETTE.length];
      const seg = `
        <circle class="donut-seg" cx="95" cy="95" r="${r}" fill="transparent"
          stroke="${color}" stroke-width="24"
          stroke-dasharray="${dash} ${c - dash}"
          stroke-dashoffset="${-offset}"
          data-label="${Utils.escapeHtml(d.label)}"
          data-value="${d.value} (${Math.round(pct * 100)}%)"
          style="cursor:pointer;transition:stroke-width 0.2s ease;"/>
      `;
      offset += dash;
      return seg;
    }).join("");

    const legend = data.map((d, i) => {
      const color = d.color || PALETTE[i % PALETTE.length];
      return `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;font-size:0.84rem;">
          <div style="display:flex;align-items:center;gap:0.5rem;">
            <span style="width:10px;height:10px;border-radius:3px;background:${color};display:inline-block;"></span>
            <span class="text-secondary">${Utils.escapeHtml(d.label)}</span>
          </div>
          <strong class="fw-700">${d.value}</strong>
        </div>
      `;
    }).join("");

    container.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:center;gap:1.5rem;flex-wrap:wrap;">
        <div style="position:relative;width:${size}px;height:${size}px;">
          <svg viewBox="0 0 190 190" style="width:100%;height:100%;transform:rotate(-90deg);">
            ${segments}
          </svg>
          <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;">
            <strong style="font-size:1.55rem;font-weight:800;line-height:1;">${total}</strong>
            <span class="fs-xs text-muted">${Utils.escapeHtml(centerLabel)}</span>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:0.55rem;min-width:165px;flex:1;">
          ${legend}
        </div>
      </div>
    `;

    const tip = ensureTooltip(container);
    container.querySelectorAll(".donut-seg").forEach(seg => {
      seg.addEventListener("mouseenter", (e) => {
        const rect = container.getBoundingClientRect();
        tip.textContent = `${seg.dataset.label}: ${seg.dataset.value}`;
        tip.style.left = `${e.clientX - rect.left}px`;
        tip.style.top = `${e.clientY - rect.top}px`;
        tip.style.opacity = "1";
        seg.setAttribute("stroke-width", "28");
      });
      seg.addEventListener("mousemove", (e) => {
        const rect = container.getBoundingClientRect();
        tip.style.left = `${e.clientX - rect.left}px`;
        tip.style.top = `${e.clientY - rect.top}px`;
      });
      seg.addEventListener("mouseleave", () => {
        tip.style.opacity = "0";
        seg.setAttribute("stroke-width", "24");
      });
    });
  }

  return { renderBarChart, renderLineChart, renderDonutChart };
})();
