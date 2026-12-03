/* ============================================================
   page-home.js — renders the Q&A and values lists on the home page.
   ============================================================ */
(() => {
  'use strict';

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, m => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]
  ));

  function renderQa() {
    const host = document.getElementById('qa-list');
    if (!host || typeof QA === 'undefined') return;
    host.innerHTML = QA.map((item, i) => `
      <article class="qa-item" id="qa-${i + 1}">
        <details>
          <summary class="qa-q">
            <span class="lang-en"><span class="q-tag">[Q]</span>${esc(item.q)}</span>
            <span class="lang-ar"><span class="q-tag">[س]</span>${esc(item.qAr)}</span>
          </summary>
          <p class="qa-a">
            <span class="lang-en"><span class="a-tag">[A]</span>${esc(item.a)}</span>
            <span class="lang-ar"><span class="a-tag">[ج]</span>${esc(item.aAr)}</span>
          </p>
        </details>
      </article>`).join('');
  }

  function renderValues() {
    const host = document.getElementById('values-list');
    if (!host || typeof VALUES === 'undefined') return;
    host.innerHTML = VALUES.map(v => `
      <li>
        <b><span class="lang-en">${esc(v.h)}</span><span class="lang-ar">${esc(v.hAr)}</span></b>
        <span class="lang-en">${esc(v.b)}</span><span class="lang-ar">${esc(v.bAr)}</span>
      </li>`).join('');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { renderQa(); renderValues(); });
  } else {
    renderQa(); renderValues();
  }
})();