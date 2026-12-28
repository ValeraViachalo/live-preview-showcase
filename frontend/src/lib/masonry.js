export function initMasonryGrid(container) {
  const shuffle = container.dataset.masonryShuffle !== 'false';
  let cols, gapRowPx, colHeights;

  const parseSize = (raw, cs) => {
    raw = raw.trim();
    if (raw.endsWith('px')) return parseFloat(raw);
    if (raw.endsWith('em')) return parseFloat(raw) * parseFloat(cs.fontSize);
    if (raw.endsWith('rem')) return parseFloat(raw) * parseFloat(getComputedStyle(document.documentElement).fontSize);
    return parseFloat(raw);
  };

  const getVars = () => {
    const cs = getComputedStyle(container);
    cols = parseInt(cs.getPropertyValue('--masonry-col'));
    gapRowPx = parseSize(cs.getPropertyValue('--masonry-gap-row'), cs);
  };

  const layout = () => {
    getVars();
    const wCalc = `(100% - ${(cols - 1)}*var(--masonry-gap-col)) / ${cols}`;
    colHeights = Array(cols).fill(0);
    container.style.position = 'relative';
    const items = Array.from(container.children);

    for (const el of items) {
      el.style.position = 'absolute';
      el.style.width = `calc(${wCalc})`;
    }

    const heights = items.map(el => el.offsetHeight);

    for (let i = 0; i < items.length; i++) {
      const h = heights[i];
      let idx;
      if (shuffle) {
        idx = 0;
        for (let c = 1; c < cols; c++) {
          if (colHeights[c] < colHeights[idx]) idx = c;
        }
      } else {
        idx = i % cols;
      }
      const el = items[i];
      el.style.top = `${colHeights[idx]}px`;
      el.style.left = `calc(${wCalc}*${idx} + var(--masonry-gap-col)*${idx})`;
      colHeights[idx] += h + gapRowPx;
    }

    let maxH = 0;
    for (const c of colHeights) if (c > maxH) maxH = c;
    container.style.height = `${maxH > 0 ? maxH - gapRowPx : 0}px`;
  };

  let rafId = 0;
  const scheduleLayout = () => {
    if (rafId) return;
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      layout();
    });
  };

  let lastWidth = 0;
  const lastChildHeights = new WeakMap();

  const ro = new ResizeObserver(entries => {
    let shouldLayout = false;
    for (const entry of entries) {
      const target = entry.target;
      if (target === container) {
        const w = entry.contentRect.width;
        if (w !== lastWidth) {
          lastWidth = w;
          shouldLayout = true;
        }
      } else {
        const h = entry.contentRect.height;
        if (lastChildHeights.get(target) !== h) {
          lastChildHeights.set(target, h);
          shouldLayout = true;
        }
      }
    }
    if (shouldLayout) scheduleLayout();
  });

  layout();

  lastWidth = container.getBoundingClientRect().width;
  for (const el of container.children) {
    lastChildHeights.set(el, el.getBoundingClientRect().height);
  }

  ro.observe(container);
  for (const el of container.children) ro.observe(el);

  container._masonry = {
    recalc: scheduleLayout,
    destroy: () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
      for (const el of container.children) {
        el.style.position = '';
        el.style.width = '';
        el.style.top = '';
        el.style.left = '';
      }
      container.style.position = '';
      container.style.height = '';
    }
  };
}
