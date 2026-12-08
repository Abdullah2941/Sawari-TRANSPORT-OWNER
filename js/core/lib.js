// Building blocks of this app: login, API calls, small helpers, charts and icons.
const CFG = window.APP_CONFIG || {};
export const BRAND = CFG.BRAND || 'Qafila';
export const ROLE = CFG.ROLE || 'app';
export const API_URL = CFG.API_URL || '';
const KEY = 'qafila_' + ROLE;

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const money = n => (n == null ? '-' : 'PKR ' + Number(n).toLocaleString('en-PK'));
export const fdate = d => (d ? new Date(String(d).length === 10 ? d + 'T00:00:00' : d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '-');
export const fdt = d => (d ? new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-');
export const TYPES = { bus: 'Bus / Coaster', van: 'Hiace / Van', car: 'Car' };
export const pill = s => `<span class="pill ${esc(s)}">${esc(String(s).replace(/_/g, ' '))}</span>`;
export const empty = msg => `<div class="empty">${esc(msg)}</div>`;

// ---------- session ----------
let saved = null;
try { saved = JSON.parse(localStorage.getItem(KEY + '_user')); } catch (e) { /* ignore */ }
export const session = { token: localStorage.getItem(KEY + '_token'), user: saved };
export function setSession(token, user) {
  session.token = token; session.user = user;
  localStorage.setItem(KEY + '_token', token); localStorage.setItem(KEY + '_user', JSON.stringify(user));
}
export function clearSession() {
  session.token = null; session.user = null;
  localStorage.removeItem(KEY + '_token'); localStorage.removeItem(KEY + '_user');
}

// ---------- API ----------
export async function api(path, { method = 'GET', body, form } = {}) {
  const headers = {};
  if (session.token) headers.Authorization = 'Bearer ' + session.token;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  let r;
  try { r = await fetch(API_URL + '/api' + path, { method, headers, body: payload }); }
  catch (e) { throw new Error('Cannot reach the server. Is the backend running?'); }
  let data = null;
  try { data = await r.json(); } catch (e) { /* no body */ }
  if (r.status === 401 && session.token) { clearSession(); location.hash = '#/login'; throw new Error('Please log in again'); }
  if (!r.ok) throw new Error((data && data.error) || 'Something went wrong');
  return data;
}

// Images that need the login token (vehicle photos, CNIC) are fetched and shown as blobs.
const blobCache = new Map();
export const fileImg = (kind, name, cls = '', alt = '') => (name ? `<img data-file="${esc(kind)}/${esc(name)}" class="${cls}" alt="${esc(alt)}">` : '');
export async function hydrateImages(root = document) {
  for (const img of $$('img[data-file]', root)) {
    const key = img.dataset.file;
    try {
      if (!blobCache.has(key)) {
        const r = await fetch(`${API_URL}/api/files/${key}`, { headers: { Authorization: 'Bearer ' + session.token } });
        if (!r.ok) throw new Error('x');
        blobCache.set(key, URL.createObjectURL(await r.blob()));
      }
      img.src = blobCache.get(key);
    } catch (e) { img.alt = 'Image unavailable'; }
  }
}

// ---------- tiny event system: data-act="name" on buttons, data-form="name" on forms ----------
const ACTS = {};
export const act = (name, fn) => { ACTS[name] = fn; };
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]');
  if (!t) return;
  if (t.tagName === 'A' && !t.getAttribute('href')) e.preventDefault();
  const fn = ACTS[t.dataset.act];
  if (fn) { e.preventDefault(); Promise.resolve(fn(t.dataset, t, e)).catch(err => toast(err.message, 'err')); }
});
document.addEventListener('submit', async e => {
  const f = e.target.closest('form[data-form]');
  if (!f) return;
  e.preventDefault();
  const fn = ACTS[f.dataset.form];
  if (!fn) return;
  const btn = f.querySelector('[type=submit]');
  const errBox = f.querySelector('.err');
  if (errBox) errBox.textContent = '';
  if (btn) btn.setAttribute('disabled', '');
  try { await fn(new FormData(f), f, f.dataset); }
  catch (err) { if (errBox) errBox.textContent = err.message; else toast(err.message, 'err'); }
  finally { if (btn) btn.removeAttribute('disabled'); }
});
document.addEventListener('click', e => { if (e.target.classList && e.target.classList.contains('modal')) closeModal(); });
act('close', () => closeModal());

export function toast(msg, type = '') {
  const t = document.createElement('div');
  t.className = 'toast ' + type; t.textContent = msg;
  $('#toasts').appendChild(t);
  setTimeout(() => t.remove(), 3500);
}
export function openModal(html) { $('#modal').innerHTML = `<div class="modal"><div class="card">${html}</div></div>`; hydrateImages($('#modal')); }
export function closeModal() { $('#modal').innerHTML = ''; }
export const fd2obj = fd => { const o = {}; for (const [k, v] of fd.entries()) if (!(v instanceof File)) o[k] = v; return o; };

// ---------- icons ----------
const P = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.5 3-6 6.5-6s6.5 2.5 6.5 6M17 4.5a3.5 3.5 0 010 7M18.5 14.5c2 .7 3 2.5 3 5.5"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.5 3.5-7 8-7s8 2.5 8 7"/>',
  car: '<path d="M5 16v-5l2-5h10l2 5v5M3 16h18M7.5 19.5V16M16.5 19.5V16M5 11h14"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  out: '<path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/>',
  wallet: '<path d="M3 7h16a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2zM3 7l12-3v3M17 14h.01"/>',
  bell: '<path d="M6 8a6 6 0 1112 0c0 7 3 7 3 9H3c0-2 3-2 3-9M10 21a2 2 0 004 0"/>',
  heart: '<path d="M12 21s-8-5-8-11a4.5 4.5 0 018-2.7A4.5 4.5 0 0120 10c0 6-8 11-8 11z"/>',
  alert: '<path d="M12 3l10 18H2zM12 10v5M12 18h.01"/>',
  chat: '<path d="M21 12a8 8 0 01-11.5 7.2L3 21l1.8-5.5A8 8 0 1121 12z"/>',
  file: '<path d="M6 3h8l5 5v13H6zM14 3v5h5"/>',
  map: '<path d="M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>'
};
export const icon = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${P[n] || P.grid}</svg>`;

// ---------- charts and drawings ----------
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export function lineChart(v, labels = DAYS) {
  const W = 300, H = 120, m = Math.max(...v, 1), step = (W - 20) / (v.length - 1 || 1);
  const p = v.map((y, i) => [10 + i * step, H - 14 - (y / m) * (H - 34)]);
  const d = p.map((q, i) => (i ? 'L' : 'M') + q[0] + ' ' + q[1]).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="ch" role="img" aria-label="chart"><defs><linearGradient id="lg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#12a39c" stop-opacity=".35"/><stop offset="1" stop-color="#12a39c" stop-opacity="0"/></linearGradient></defs><path d="${d}L${p[p.length - 1][0]} ${H - 14}L${p[0][0]} ${H - 14}Z" fill="url(#lg)"/><path d="${d}" fill="none" stroke="#12a39c" stroke-width="2.5" stroke-linejoin="round"/>${p.map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="3.5" fill="#fff" stroke="#12a39c" stroke-width="2"/>`).join('')}${labels.map((l, i) => `<text x="${10 + i * step}" y="${H - 1}" font-size="9" text-anchor="middle" fill="#8aa0b2">${l}</text>`).join('')}</svg>`;
}
export function barChart(v, labels = DAYS) {
  const W = 300, H = 120, m = Math.max(...v, 1);
  return `<svg viewBox="0 0 ${W} ${H}" class="ch" role="img" aria-label="chart">${v.map((y, i) => { const h = (y / m) * (H - 34), x = 14 + i * 40; return `<rect x="${x}" y="${H - 14 - h}" width="24" height="${Math.max(h, 2)}" rx="6" fill="#12a39c" opacity="${y === m ? 1 : .5}"/><text x="${x + 12}" y="${H - 1}" font-size="9" text-anchor="middle" fill="#8aa0b2">${labels[i]}</text>`; }).join('')}</svg>`;
}
export function vsvg(t) {
  const [c, w, h, n] = { bus: ['#0e9a93', 236, 62, 5], van: ['#4a78e6', 190, 56, 3], car: ['#f2784b', 150, 42, 2] }[t || 'bus'];
  const x = (260 - w) / 2, y = 102 - h;
  let s = `<svg viewBox="0 0 260 120" role="img" aria-label="vehicle"><ellipse cx="130" cy="110" rx="${w / 2 + 8}" ry="5" fill="#0002"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${c}"/><rect x="${x + 12}" y="${y + 9}" width="${w - 24}" height="${h * .42}" rx="5" fill="#e6f6f5"/>`;
  for (let i = 1; i < n; i++) s += `<rect x="${x + 12 + i * (w - 24) / n - 1.5}" y="${y + 9}" width="3" height="${h * .42}" fill="${c}"/>`;
  return s + `<rect x="${x + w - 14}" y="${y + h - 16}" width="9" height="6" rx="2" fill="#ffe08a"/>` + [.22, .78].map(f => `<circle cx="${x + w * f}" cy="104" r="11" fill="#1b2a3a"/><circle cx="${x + w * f}" cy="104" r="4.5" fill="#cfd8e0"/>`).join('') + '</svg>';
}

// ---------- small html builders ----------
export const statCards = list => `<div class="stats">${list.map(([ic, label, val]) => `<div class="sc"><div><small>${esc(label)}</small><div class="stat">${esc(val)}</div></div><div class="ic">${icon(ic)}</div></div>`).join('')}</div>`;
export const table = (heads, rows) => `<div class="scroll"><table><thead><tr>${heads.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.join('') || `<tr><td colspan="${heads.length}">${empty('Nothing here yet')}</td></tr>`}</tbody></table></div>`;
export const vehicleThumb = v => `<div class="vthumb">${v.photos && v.photos[0] ? fileImg('public', v.photos[0], '', TYPES[v.type]) : vsvg(v.type)}</div>`;
export const field = (name, label, o = {}) => `<label for="f_${name}">${esc(label)}</label><input id="f_${name}" name="${name}" type="${o.type || 'text'}" value="${esc(o.value ?? '')}" ${o.required ? 'required' : ''} ${o.attrs || ''}>`;
