// Copy helpers
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }
}

function flashLabel(el: HTMLElement, done: string): void {
  const orig = el.dataset.label ?? el.textContent ?? '';
  el.dataset.label = orig;
  el.textContent = done;
  window.setTimeout(() => { el.textContent = orig; }, 1500);
}

document.addEventListener('click', (event) => {
  const target = event.target as HTMLElement;

  const copyBtn = target.closest<HTMLElement>('[data-copy-code]');
  if (copyBtn) {
    const pre = copyBtn.closest('.code-block')?.querySelector('pre');
    if (pre?.textContent) {
      copyText(pre.textContent).then((ok) => {
        if (ok) flashLabel(copyBtn, '已复制 ✓');
      });
    }
    return;
  }

  const installBtn = target.closest<HTMLElement>('.nav-install');
  if (installBtn?.dataset.copyText) {
    const text = installBtn.dataset.copyText;
    copyText(text).then((ok) => {
      if (ok) flashLabel(installBtn, '已复制 ✓');
    });
  }
});

// Tabs — mouse + keyboard (arrow keys), roving tabindex
const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>('.code-tab'));
const panels = Array.from(document.querySelectorAll<HTMLElement>('.code-panel'));

function selectTab(index: number, focus = false): void {
  tabs.forEach((tab, i) => {
    const active = i === index;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    if (focus && active) tab.focus();
  });
  panels.forEach((panel, i) => {
    const active = i === index;
    panel.classList.toggle('active', active);
    panel.toggleAttribute('hidden', !active);
  });
}

tabs.forEach((tab, i) => {
  tab.addEventListener('click', () => selectTab(i));
  tab.addEventListener('keydown', (event) => {
    let next: number | null = null;
    if (event.key === 'ArrowRight') next = (i + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') next = (i - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    if (next !== null) {
      event.preventDefault();
      selectTab(next, true);
    }
  });
});

// Nav shadow after scroll
const nav = document.querySelector('nav');
const setNavShadow = (): void => { nav?.classList.toggle('scrolled', window.scrollY > 8); };
window.addEventListener('scroll', setNavShadow, { passive: true });
setNavShadow();

// Highlight the nav link for the section in view
const navMap = new Map<string, HTMLAnchorElement>();
document.querySelectorAll<HTMLAnchorElement>('.nav-links a[href^="#"]').forEach((a) => {
  navMap.set(a.getAttribute('href') ?? '', a);
});
const sectionObserver = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    navMap.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === `#${e.target.id}`));
  });
}, { rootMargin: '-40% 0px -55% 0px' });
['features', 'usage', 'api', 'notes'].forEach((id) => {
  const s = document.getElementById(id);
  if (s) sectionObserver.observe(s);
});

// Scroll reveal
const observer = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (e.isIntersecting) {
      e.target.classList.add('visible');
      observer.unobserve(e.target);
    }
  });
}, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });
document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));

// Load display/mono web fonts after first paint so text renders immediately.
if (document.fonts?.load) {
  requestIdleCallback(() => {
    void document.fonts.load('700 1rem "Space Grotesk"');
    void document.fonts.load('500 1rem "JetBrains Mono"');
  }, { timeout: 2000 });
}
