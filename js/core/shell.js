// App shell: hash router, sidebar layout, notification bell and the live Socket.io connection.
import { $, esc, icon, session, clearSession, api, act, toast, hydrateImages, BRAND, API_URL } from './lib.js';

let CFG = null, cleanup = null, socket = null, unread = 0, current = { path: '', query: {} };
const subs = [];

const compile = list => list.map(([p, fn]) => [new RegExp('^' + p + '$'), fn]);

export const refresh = () => navigate(true);
export const getSocket = () => socket;
// Pages subscribe to live events; the router removes the subscription when the page changes.
export function onLive(event, fn) {
  if (!socket) return () => {};
  socket.on(event, fn);
  return () => socket.off(event, fn);
}

function connectSocket() {
  if (socket || !window.io || !session.token) return;
  socket = window.io(API_URL || undefined, { auth: { token: session.token } });
  socket.on('notification', n => { unread += 1; paintBadge(); toast(n.title); });
  api('/notifications?unread=true').then(d => { unread = d.unread; paintBadge(); }).catch(() => {});
}
function paintBadge() {
  document.querySelectorAll('[data-badge]').forEach(b => { b.textContent = unread; b.style.display = unread ? '' : 'none'; });
}

function shell(html, title) {
  const u = session.user, path = current.path;
  const links = CFG.nav.map(([p, label, ic, badge]) => {
    const on = path === p || (p !== CFG.home && path.startsWith(p + '/')) ? 'on' : '';
    return `<a href="#${p}" class="${on}">${icon(ic)}<span>${esc(label)}</span>${badge ? '<span class="badge" data-badge style="display:none"></span>' : ''}</a>`;
  }).join('');
  return `<aside class="side"><div class="logo"><i></i>${esc(BRAND)}</div><nav class="nav">${links}</nav>
    <div class="who"><span class="av">${esc((u.full_name || '?')[0])}</span><div><b>${esc(u.full_name)}</b><small>${esc(CFG.roleLabel)}</small></div>
    <button data-act="logout" title="Log out" aria-label="Log out">${icon('out')}</button></div></aside>
    <main class="main"><div class="topbar"><a class="bell" href="#/notifications" aria-label="Notifications">${icon('bell')}<span class="badge" data-badge style="display:none"></span></a></div>${html}</main>`;
}

async function navigate(keepScroll) {
  const raw = location.hash.slice(1) || '/';
  const [path, qs] = raw.split('?');
  current = { path, query: Object.fromEntries(new URLSearchParams(qs || '')) };
  if (cleanup) { try { cleanup(); } catch (e) { /* ignore */ } cleanup = null; }
  const authed = !!session.token && session.user && session.user.role === CFG.role;
  if (session.token && !authed) clearSession();
  const table = authed ? CFG.routes : CFG.publicRoutes;
  const hit = compile(table).map(([re, fn]) => [re.exec(path), fn]).find(([m]) => m);
  if (!hit) { location.hash = authed ? '#' + CFG.home : '#' + CFG.loginPath; return; }
  const [m, fn] = hit;
  if (authed) connectSocket();
  const app = $('#app');
  if (!keepScroll) app.innerHTML = authed ? shell('<div class="empty">Loading...</div>') : '<div class="empty">Loading...</div>';
  try {
    const page = await fn(m.groups || m.slice(1).reduce((o, v, i) => ({ ...o, [i]: v, id: o.id ?? v }), {}), current.query);
    document.title = (page.title ? page.title + ' | ' : '') + BRAND;
    app.innerHTML = authed ? shell(page.html, page.title) : page.html;
    paintBadge();
    await hydrateImages(app);
    if (page.after) cleanup = (await page.after(app)) || null;
    if (!keepScroll) window.scrollTo(0, 0);
  } catch (e) {
    app.innerHTML = authed ? shell(`<div class="card"><h3>Something went wrong</h3><p class="bad">${esc(e.message)}</p><a class="btn" href="#${CFG.home}">Back to dashboard</a></div>`) : `<div class="pub"><div class="card authcard"><p class="bad">${esc(e.message)}</p></div></div>`;
  }
}

export function logout() {
  if (socket) { socket.disconnect(); socket = null; }
  clearSession(); unread = 0;
  location.hash = '#' + CFG.loginPath;
}
act('logout', () => logout());

// cfg: { role, roleLabel, home, loginPath, nav:[[path,label,icon,hasBadge]], routes:[[regex,handler]], publicRoutes:[[regex,handler]] }
export function startApp(cfg) {
  CFG = cfg;
  window.addEventListener('hashchange', () => navigate(false));
  navigate(false);
}
export const afterLogin = () => { location.hash = '#' + CFG.home; };
export const currentRoute = () => current;
