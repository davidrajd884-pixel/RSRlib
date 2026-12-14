/**
 * RSRlib — SVG Book Cover Generator
 * Generates vibrant, crisp book cover previews without relying on external URLs.
 */
const BookCovers = (() => {
  const PALETTES = [
    ["#4F46E5", "#06B6D4"],
    ["#7C3AED", "#EC4899"],
    ["#059669", "#0EA5E9"],
    ["#D97706", "#EF4444"],
    ["#2563EB", "#8B5CF6"],
    ["#0F766E", "#10B981"],
    ["#DB2777", "#F59E0B"],
    ["#1D4ED8", "#06B6D4"]
  ];

  function hash(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) {
      h = (h << 5) - h + str.charCodeAt(i);
      h |= 0;
    }
    return Math.abs(h);
  }

  function renderCover(book) {
    const idx = hash(book.isbn || book.title || "RSR") % PALETTES.length;
    const [c1, c2] = PALETTES[idx];
    const initials = (book.title || "BK")
      .split(/\s+/)
      .slice(0, 2)
      .map(w => w[0] ? w[0].toUpperCase() : "")
      .join("");

    return `
      <div class="book-cover-wrap" style="background: linear-gradient(135deg, ${c1}, ${c2});">
        <div style="position:absolute;inset:0;opacity:0.14;background-image:radial-gradient(circle at 20% 20%, #fff 2px, transparent 2px);background-size:18px 18px;"></div>
        <div style="position:relative;z-index:1;width:110px;height:132px;border-radius:10px 14px 14px 10px;background:rgba(15,23,42,0.28);backdrop-filter:blur(6px);border:1px solid rgba(255,255,255,0.28);padding:0.75rem;display:flex;flex-direction:column;justify-content:space-between;color:#fff;box-shadow:0 12px 24px rgba(0,0,0,0.24);">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.65rem;font-weight:700;letter-spacing:0.06em;opacity:0.9;">
            <span>${(book.department || "CSE").slice(0, 6)}</span>
            <span>${initials}</span>
          </div>
          <div style="font-size:0.76rem;font-weight:700;line-height:1.25;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;">
            ${book.title}
          </div>
          <div style="font-size:0.62rem;opacity:0.85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
            ${book.author}
          </div>
        </div>
      </div>
    `;
  }

  return { renderCover };
})();
