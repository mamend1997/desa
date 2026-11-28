document.addEventListener('DOMContentLoaded', () => {
  const root = document.querySelector('main');
  if (!root) return;

  const progressBars = [...root.querySelectorAll('[data-progress]')].map(node => ({
    node,
    target: node.parentElement,
    amount: Math.min(100, Math.max(0, Number(node.dataset.progress) || 0))
  }));
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    progressBars.forEach(bar => { bar.node.style.width = `${bar.amount}%`; });
    return;
  }

  const numericPattern = /^(Rp\s*)?([+-]?\d[\d.,]*)(\s*[A-Za-z%]*)?$/;
  const groupedPattern = /^[+-]?\d{1,3}(?:[.,]\d{3})+$/;
  const observed = new WeakSet();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const counters = [];

  function parseNumber(value, forceGrouping = false) {
    const match = value.trim().match(numericPattern);
    if (!match) return null;

    const raw = match[2];
    const hasComma = raw.includes(',');
    const hasPeriod = raw.includes('.');
    let normalized = raw;
    let fractionDigits = 0;
    let useGrouping = false;

    if (hasComma && hasPeriod) {
      const decimalSeparator = raw.lastIndexOf(',') > raw.lastIndexOf('.') ? ',' : '.';
      const groupingSeparator = decimalSeparator === ',' ? '.' : ',';
      fractionDigits = Math.min(2, raw.length - raw.lastIndexOf(decimalSeparator) - 1);
      normalized = raw.split(groupingSeparator).join('').replace(decimalSeparator, '.');
      useGrouping = true;
    } else if ((hasComma || hasPeriod) && groupedPattern.test(raw)) {
      normalized = raw.replace(/[.,]/g, '');
      useGrouping = true;
    } else if (hasComma || hasPeriod) {
      const separator = hasComma ? ',' : '.';
      fractionDigits = Math.min(2, raw.length - raw.lastIndexOf(separator) - 1);
      normalized = raw.replace(separator, '.');
    }
    if (forceGrouping && fractionDigits === 0) useGrouping = true;

    const amount = Number(normalized);
    return Number.isFinite(amount)
      ? { amount, prefix: match[1] || '', suffix: match[3] || '', fractionDigits, useGrouping }
      : null;
  }

  function animateCounter(counter, delay = 0) {
    const { node, amount, prefix, suffix, fractionDigits, useGrouping } = counter;
    const formatter = new Intl.NumberFormat('id-ID', {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
      useGrouping
    });
    const duration = 1400;
    const start = performance.now() + delay;
    const scale = 10 ** fractionDigits;
    node.nodeValue = `${prefix}${formatter.format(0)}${suffix}`;

    function tick(now) {
      if (now < start) return requestAnimationFrame(tick);
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - progress) ** 3;
      const current = Math.round(amount * eased * scale) / scale;
      node.nodeValue = `${prefix}${formatter.format(current)}${suffix}`;
      if (progress < 1) requestAnimationFrame(tick);
    }

    requestAnimationFrame(tick);
  }

  function animateProgress(bar, delay = 0) {
    const duration = 1400;
    const start = performance.now() + delay;
    bar.node.style.width = '0%';

    function tick(now) {
      if (now < start) return requestAnimationFrame(tick);
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - progress) ** 3;
      bar.node.style.width = `${bar.amount * eased}%`;
      if (progress < 1) requestAnimationFrame(tick);
    }

    requestAnimationFrame(tick);
  }

  let node;
  while ((node = walker.nextNode())) {
    const parent = node.parentElement;
    if (!parent || parent.closest('table, .lapak-price, button, nav, time, script, style, textarea, [aria-hidden="true"]')) continue;
    const parsed = parseNumber(node.nodeValue, parent.hasAttribute('data-count-up'));
    if (!parsed) continue;
    parent.classList.add('count-up-value');
    counters.push({ node, target: parent, ...parsed });
  }

  if (!('IntersectionObserver' in window)) {
    counters.forEach((counter, index) => animateCounter(counter, Math.min(index, 6) * 45));
    progressBars.forEach((bar, index) => animateProgress(bar, Math.min(index, 6) * 45));
    return;
  }

  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      observer.unobserve(entry.target);
      counters.filter(counter => counter.target === entry.target)
        .forEach((counter, index) => animateCounter(counter, index * 45));
      progressBars.filter(bar => bar.target === entry.target)
        .forEach((bar, index) => animateProgress(bar, index * 45));
    });
  }, { threshold: 0.2 });

  [...counters.map(counter => counter.target), ...progressBars.map(bar => bar.target)].forEach(target => {
    if (!target || observed.has(target)) return;
    observed.add(target);
    observer.observe(target);
  });
});