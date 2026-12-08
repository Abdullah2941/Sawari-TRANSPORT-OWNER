import { esc, api, act, toast, setSession, fd2obj, field, icon, BRAND } from '../core/lib.js';
import { afterLogin } from '../core/shell.js';

const CFG = window.APP_CONFIG;
const nav = `<div class="pub"><div class="pubnav"><a class="logo" href="#/" style="text-decoration:none"><i></i>${esc(BRAND)} <span class="small mut" style="font:500 13px var(--hd)">for owners</span></a><div class="flex"><a href="#/login">Log in</a><a class="btn p" href="#/signup">Register as owner</a></div></div></div>`;

export async function landing() {
  const f = [['car', 'List your vehicles', 'Buses, coasters, vans and cars with photos, features and a calendar.'], ['wallet', 'You decide the price', 'Clients ask for a price. You reply, negotiate and agree. Prices are never public.'], ['users', 'Run your fleet', 'Manage drivers, salaries, fleet schedule and your earnings in one place.'], ['shield', 'Verified and trusted', 'Excise-verified listings help clients trust you and book faster.']];
  return { title: 'For transport owners', html: `${nav}<div class="pub"><section class="hero"><div><span class="eyebrow">For transport owners</span><h1>Fill your vehicles with <span class="gt">verified</span> bookings.</h1>
    <p class="lead">One dashboard for your fleet, your drivers and your trips. Get price requests from real clients and keep every trip on record.</p>
    <ul><li>Free to join. Admin verifies your documents</li><li>Private chat and trip start codes</li><li>Payouts and commission shown clearly</li></ul>
    <div class="flex"><a class="btn p" href="#/signup">Register as owner</a><a class="btn" href="#/login">Log in</a></div></div>
    <div class="card" style="margin:0"><h3>Your fleet at a glance</h3><div class="stats" style="margin:0">${f.slice(0, 2).map(([i, t]) => `<div class="sc"><div><small>${t}</small></div><div class="ic">${icon(i)}</div></div>`).join('')}</div></div></section>
    <div class="steps">${f.map(([i, t, d]) => `<div class="card"><div class="ic" style="margin-bottom:10px">${icon(i)}</div><h3>${t}</h3><p class="mut" style="margin:0">${d}</p></div>`).join('')}</div>
    <section class="card"><div class="flex between"><div><h3>Looking to book a vehicle?</h3><p class="mut" style="margin:0">Clients use the main website.</p></div><a class="btn" href="${esc(CFG.CLIENT_SITE_URL || '#')}">Go to the client website</a></div></section></div>
    <footer class="foot">${esc(BRAND)} for owners</footer>` };
}

export async function login(_p, q) {
  return { title: 'Owner login', html: `${nav}<div class="pub"><div class="card authcard"><h2>Owner login</h2>${q.done ? '<p class="ok">Email verified. Please log in. Your account will be approved by the admin.</p>' : ''}
    <form data-form="login">${field('email', 'Email', { type: 'email', required: true })}${field('password', 'Password', { type: 'password', required: true })}<p class="err"></p><button class="btn p" type="submit" style="width:100%">Log in</button></form>
    <p class="small" style="margin-top:14px"><a href="#/forgot">Forgot password?</a> &middot; <a href="#/signup">Register</a></p></div></div>` };
}
act('login', async fd => {
  const r = await api('/auth/login', { method: 'POST', body: fd2obj(fd) });
  if (r.user.role !== 'owner') throw new Error('This is the owner portal. Clients please use the client website.');
  setSession(r.token, r.user); afterLogin();
});

export async function signup() {
  return { title: 'Register as owner', html: `${nav}<div class="pub"><div class="card authcard" style="max-width:640px"><h2>Register as a transport owner</h2><p class="mut">Even if you own just one vehicle. The admin checks your documents before your vehicles go live.</p>
    <form data-form="signup"><div class="row">${field('full_name', 'Full name', { required: true })}${field('father_name', 'Father name', { required: true })}</div>
    <div class="row">${field('cnic', 'CNIC', { required: true, attrs: 'placeholder="42101-1234567-1" pattern="\\d{5}-\\d{7}-\\d"' })}${field('phone', 'Mobile number', { required: true, attrs: 'placeholder="0300-1234567"' })}</div>
    ${field('address', 'Address', { required: true })}
    <div class="row"><div><label>CNIC picture</label><input type="file" name="cnic_image" accept="image/*" required></div><div><label>Driving license picture</label><input type="file" name="license_image" accept="image/*" required></div></div>
    ${field('license_expiry', 'License expiry date (for reminders)', { type: 'date' })}
    <div class="row">${field('email', 'Email', { type: 'email', required: true })}${field('password', 'Password (8+ characters)', { type: 'password', required: true, attrs: 'minlength="8"' })}</div>
    <p class="err"></p><button class="btn p" type="submit" style="width:100%">Send OTP to my email</button></form><p class="small" style="margin-top:14px">Already registered? <a href="#/login">Log in</a></p></div></div>` };
}
act('signup', async fd => {
  fd.set('role', 'owner');
  await api('/auth/signup', { method: 'POST', form: fd });
  location.hash = '#/verify?email=' + encodeURIComponent(fd.get('email'));
});

export async function verify(_p, q) {
  return { title: 'Verify email', html: `${nav}<div class="pub"><div class="card authcard"><h2>Check your email</h2><p class="mut">We sent a 6-digit code to <b>${esc(q.email || '')}</b>.</p>
    <form data-form="verify" data-email="${esc(q.email || '')}">${field('code', '6-digit code', { required: true, attrs: 'inputmode="numeric" maxlength="6"' })}<p class="err"></p><button class="btn p" type="submit" style="width:100%">Verify</button></form>
    <p class="small" style="margin-top:14px"><a href="#" data-act="resend" data-email="${esc(q.email || '')}">Send a new code</a></p></div></div>` };
}
act('verify', async (fd, f, d) => { await api('/auth/verify-otp', { method: 'POST', body: { email: d.email, code: fd.get('code') } }); location.hash = '#/login?done=1'; });
act('resend', async d => { await api('/auth/resend-otp', { method: 'POST', body: { email: d.email } }); toast('A new code was sent'); });
export async function forgot() { return { title: 'Forgot password', html: `${nav}<div class="pub"><div class="card authcard"><h2>Reset password</h2><form data-form="forgot">${field('email', 'Your email', { type: 'email', required: true })}<p class="err"></p><button class="btn p" type="submit" style="width:100%">Send code</button></form></div></div>` }; }
act('forgot', async fd => { await api('/auth/forgot-password', { method: 'POST', body: fd2obj(fd) }); location.hash = '#/reset?email=' + encodeURIComponent(fd.get('email')); });
export async function reset(_p, q) { return { title: 'New password', html: `${nav}<div class="pub"><div class="card authcard"><h2>Choose a new password</h2><form data-form="reset" data-email="${esc(q.email || '')}">${field('code', '6-digit code', { required: true })}${field('new_password', 'New password (8+ characters)', { type: 'password', required: true, attrs: 'minlength="8"' })}<p class="err"></p><button class="btn p" type="submit" style="width:100%">Change password</button></form></div></div>` }; }
act('reset', async (fd, f, d) => { await api('/auth/reset-password', { method: 'POST', body: { email: d.email, code: fd.get('code'), new_password: fd.get('new_password') } }); toast('Password changed'); location.hash = '#/login'; });
