// Tab switching
function switchTab(index) {
  document.querySelectorAll('.code-tab').forEach((t, i) => t.classList.toggle('active', i === index));
  document.querySelectorAll('.code-panel').forEach((p, i) => p.classList.toggle('active', i === index));
}

// Copy code
function copyCode(btn) {
  const pre = btn.closest('.code-block').querySelector('pre');
  navigator.clipboard.writeText(pre.textContent).then(() => {
    btn.textContent = '已复制 ✓';
    setTimeout(() => btn.textContent = '复制', 1500);
  });
}

// Copy install
function copyInstall() {
  navigator.clipboard.writeText('npm install @chenglou/pretext').then(() => {
    const el = document.querySelector('.nav-install');
    const orig = el.textContent;
    el.textContent = '已复制 ✓';
    setTimeout(() => el.textContent = orig, 1500);
  });
}

// Scroll reveal
const observer = new IntersectionObserver((entries) => {
  entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); observer.unobserve(e.target); } });
}, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });
document.querySelectorAll('.reveal').forEach(el => observer.observe(el));

// Inline HTML handlers need these on the global object (module scope hides them).
Object.assign(window, { switchTab, copyCode, copyInstall })
