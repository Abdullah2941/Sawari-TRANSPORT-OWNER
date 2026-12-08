// Pages used by more than one app: the booking page (offers, chat, live map), notifications, profile.
import { $, $$, esc, money, fdate, fdt, pill, empty, api, act, toast, session, openModal, closeModal, fd2obj, fileImg, field, TYPES } from './lib.js';
import { refresh, onLive, getSocket } from './shell.js';

const STEPS = [['requested', 'Requested'], ['quoted', 'Price talk'], ['booked', 'Booked'], ['in_progress', 'On trip'], ['completed', 'Done']];
const rank = s => ({ requested: 0, quoted: 1, countered: 1, booked: 2, in_progress: 3, completed: 4 }[s]);

export const linkToHash = (link, role) => {
  const m = /^\/bookings\/(\d+)/.exec(link || '');
  if (m) return '#/booking/' + m[1];
  if (/complaints/.test(link || '')) return '#/complaints';
  return role === 'admin' ? '#/' : '#/notifications';
};

// ---------------- Booking page ----------------
export async function bookingPage({ id }) {
  const role = session.user.role, me = session.user.id;
  const [b, msgs] = await Promise.all([api(`/bookings/${id}`), api(`/bookings/${id}/messages`)]);
  const done = ['cancelled', 'rejected', 'expired'].includes(b.status);
  const now = rank(b.status);
  const stepper = done ? `<div class="stepper"><span class="now" style="background:var(--bad)">${esc(b.status)}</span></div>`
    : `<div class="stepper">${STEPS.map(([k, l], i) => `<span class="${i < now ? 'done' : i === now ? 'now' : ''}">${l}</span>`).join('')}</div>`;
  const last = b.offers[b.offers.length - 1];

  const offers = b.offers.length ? b.offers.map(o => `<div class="offer ${o.by_role}"><b>${money(o.amount)}</b> <span class="mut small">from ${o.by_role === role ? 'you' : o.by_role} · ${fdt(o.created_at)}</span> ${pill(o.status)}${o.note ? `<div class="small mut">${esc(o.note)}</div>` : ''}</div>`).join('') : '<p class="mut">No price has been offered yet.</p>';

  let actions = '';
  const ownerTurn = role === 'owner' && ['requested', 'countered'].includes(b.status);
  const clientTurn = role === 'client' && b.status === 'quoted';
  if (ownerTurn) {
    const sug = b.suggested_amount ? `<div class="offer"><span class="small mut">Suggested from your rate card</span><br><b>${money(b.suggested_amount)}</b> <button class="btn sm" data-act="useSuggested" data-amount="${b.suggested_amount}">Use this</button>${b.suggestion && b.suggestion.breakdown ? `<div class="small mut">${b.suggestion.breakdown.map(x => esc(x.label) + ': ' + money(x.amount)).join(' · ')}</div>` : ''}</div>` : '<p class="small mut">Tip: fill a rate card on the vehicle to get a suggested price here.</p>';
    actions = `${sug}${b.status === 'countered' ? `<button class="btn p" data-act="accept" data-id="${b.id}">Accept ${money(last.amount)}</button> <span class="mut small">or send a new price:</span>` : ''}
      <form data-form="offerForm" data-id="${b.id}"><div class="row"><div><label>Your price (PKR)</label><input name="amount" id="offerAmount" type="number" min="1" required></div><div><label>Note (optional)</label><input name="note" maxlength="300"></div></div><p class="err"></p><button class="btn p" type="submit">Send quote</button> <button class="btn d" type="button" data-act="decline" data-id="${b.id}">Decline request</button></form>`;
  }
  if (clientTurn) {
    actions = `<button class="btn p" data-act="accept" data-id="${b.id}">Accept ${money(last.amount)}</button>
      <form data-form="offerForm" data-id="${b.id}"><div class="row"><div><label>Your counter offer (PKR)</label><input name="amount" type="number" min="1" required></div><div><label>Note (optional)</label><input name="note" maxlength="300"></div></div><p class="err"></p><button class="btn" type="submit">Send counter offer</button></form>`;
  }
  if (role === 'client' && b.status === 'requested') actions = '<p class="mut">Waiting for the owner to send a price. You will get a notification.</p>';
  if (role === 'owner' && b.status === 'quoted') actions = '<p class="mut">Waiting for the client to accept or counter.</p>';
  if (role === 'client' && b.status === 'countered') actions = '<p class="mut">Waiting for the owner to reply to your offer.</p>';
  const canCancel = ['requested', 'quoted', 'countered', 'booked'].includes(b.status) && role !== 'admin';

  // payment, start code, completion
  let trip = '';
  if (['booked', 'in_progress', 'completed'].includes(b.status)) {
    const p = b.payment;
    trip += `<div class="card"><h3>Payment</h3><p><b>${money(b.agreed_amount)}</b> · ${esc(p ? p.method : '-')} ${p ? pill(p.status) : ''}</p>${p && p.reference ? `<p class="small mut">Transfer reference: ${esc(p.reference)}</p>` : ''}
      ${role === 'client' && p && p.status === 'pending' && p.method !== 'cash' ? `<form data-form="payRef" data-id="${b.id}"><label>Transfer reference</label><input name="reference" required maxlength="60"><p class="err"></p><button class="btn p" type="submit">Send reference</button></form>` : ''}
      ${p && p.method === 'cash' ? '<p class="small mut">Cash trip: pay the owner directly. The owner owes the platform commission.</p>' : ''}</div>`;
  }
  if (role === 'client' && ['booked', 'in_progress'].includes(b.status) && b.start_code) {
    trip += `<div class="card"><h3>Trip start code</h3><div class="code">${esc(b.start_code)}</div><p class="small mut">Tell this code to the driver at pickup. Do not share it earlier.</p>
      <p class="small">Family tracking link: <input readonly value="${esc(location.origin)}/track.html?t=${esc(b.share_token)}" style="margin-top:6px"></p><button class="btn sm" data-act="newShare" data-id="${b.id}">Make a new link</button></div>`;
  }
  if (role === 'owner' && b.status === 'booked') trip += `<div class="card"><h3>Start the trip</h3><form data-form="startTrip" data-id="${b.id}"><label>Client's 4-digit code</label><input name="code" inputmode="numeric" maxlength="4" required><p class="err"></p><button class="btn p" type="submit">Start trip</button></form></div>`;
  if ((role === 'owner' || role === 'admin') && ['booked', 'in_progress'].includes(b.status)) trip += `<div class="card"><h3>Finish</h3><button class="btn p" data-act="complete" data-id="${b.id}">Mark trip completed</button></div>`;
  if (role === 'client' && b.status === 'completed' && !b.rating) {
    trip += `<div class="card"><h3>Rate this trip</h3><form data-form="rateForm" data-id="${b.id}"><div class="stars" id="stars">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-act="star" data-n="${n}">&#9733;</button>`).join('')}</div><input type="hidden" name="rating" id="ratingVal"><label>Review (optional)</label><textarea name="review" maxlength="500" rows="2"></textarea><p class="err"></p><button class="btn p" type="submit">Submit rating</button></form></div>`;
  }
  if (b.rating) trip += `<div class="card"><h3>Rating</h3><p style="color:var(--acc);font-size:22px">${'&#9733;'.repeat(b.rating)}</p>${b.review ? `<p>${esc(b.review)}</p>` : ''}</div>`;

  const showMap = ['booked', 'in_progress', 'completed'].includes(b.status);
  const live = ['booked', 'in_progress'].includes(b.status) && role !== 'admin';
  const chatHtml = msgs.map(m => msgHtml(m, me)).join('') || '<p class="mut" id="nomsg">No messages yet. Phone numbers, emails and links are blocked.</p>';

  const html = `<div class="pagehead"><div><h2>${esc(b.pickup_location)} &rarr; ${esc(b.destination)}</h2><span class="mut">Trip #${b.id} · ${esc(TYPES[b.vehicle_type])} ${esc(b.plate_number)} · ${fdate(b.trip_date)}${b.days > 1 ? ` (${b.days} days)` : ''}${b.pickup_time ? ' · ' + esc(String(b.pickup_time).slice(0, 5)) : ''}</span></div>${pill(b.status)}</div>
  ${stepper}
  <div class="dg"><div>
    <div class="card"><h3>Price talk</h3>${offers}${actions}${canCancel ? `<p style="margin-top:14px"><button class="btn sm d" data-act="cancel" data-id="${b.id}">Cancel this booking</button></p>` : ''}</div>
    ${trip}
    ${showMap ? `<div class="card"><h3>Live map</h3><div id="map">Map loads here</div>${live ? '<p style="margin-top:10px"><button class="btn sm" data-act="shareLoc" id="shareBtn">Share my location</button> <span class="small mut" id="locState"></span></p>' : ''}</div>` : ''}
  </div><div>
    <div class="card"><h3>Details</h3><p class="small"><b>Client:</b> ${esc(b.client_name)}<br><b>Owner:</b> ${esc(b.owner_name)}<br>${b.passengers ? `<b>Passengers:</b> ${b.passengers}<br>` : ''}${b.distance_km ? `<b>Distance:</b> ${b.distance_km} km<br>` : ''}${b.notes ? `<b>Notes:</b> ${esc(b.notes)}<br>` : ''}<b>Payment method:</b> ${esc(b.payment_method)}</p>
      ${['booked', 'in_progress', 'completed'].includes(b.status) && role !== 'admin' ? `<button class="btn sm" data-act="complaint" data-id="${b.id}">Report a problem</button>` : ''}</div>
    <div class="card"><h3>Chat</h3><div class="chat" id="chatbox">${chatHtml}</div>
      ${role !== 'admin' && !done ? `<form data-form="sendMsg" data-id="${b.id}" style="margin-top:10px"><div class="flex"><input name="body" maxlength="1000" placeholder="Type a message" required style="flex:1"><button class="btn p" type="submit">Send</button></div><p class="err"></p></form>` : ''}</div>
  </div></div>`;

  const after = async () => {
    const box = $('#chatbox'); if (box) box.scrollTop = box.scrollHeight;
    const seen = new Set(msgs.map(m => m.id));
    const offs = [onLive('message', m => { if (m.bookingId !== b.id || seen.has(m.id)) return; seen.add(m.id); const nm = $('#nomsg'); if (nm) nm.remove(); box.insertAdjacentHTML('beforeend', msgHtml(m, me)); box.scrollTop = box.scrollHeight; }),
      onLive('booking-update', u => { if (u.bookingId === b.id) refresh(); })];
    const sock = getSocket();
    if (sock) { sock.emit('join-booking', b.id); if (showMap) sock.emit('join-trip', b.id); }
    window.__seen = seen;
    let watch = null, marker = null, map = null;
    const put = (lat, lng) => {
      if (!map) return;
      if (!marker) marker = window.L.marker([lat, lng]).addTo(map); else marker.setLatLng([lat, lng]);
      map.setView([lat, lng], 14);
    };
    if (showMap) {
      if (window.L) {
        $('#map').textContent = ''; map = window.L.map('map').setView([24.8607, 67.0011], 11);
        window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap' }).addTo(map);
        try { const l = await api(`/bookings/${b.id}/location`); if (l) put(l.lat, l.lng); } catch (e) { /* none yet */ }
      } else $('#map').textContent = 'Map library did not load (check your internet).';
      offs.push(onLive('location', p => { if (p.bookingId === b.id) put(p.lat, p.lng); }));
    }
    act('shareLoc', () => {
      if (watch) { navigator.geolocation.clearWatch(watch); watch = null; $('#shareBtn').textContent = 'Share my location'; $('#locState').textContent = ''; return; }
      if (!navigator.geolocation) throw new Error('Location is not supported on this device');
      watch = navigator.geolocation.watchPosition(p => {
        const pt = { bookingId: b.id, lat: p.coords.latitude, lng: p.coords.longitude };
        sock ? sock.emit('location', pt) : api(`/bookings/${b.id}/location`, { method: 'POST', body: pt }).catch(() => {});
        $('#locState').textContent = 'Sharing live location'; put(pt.lat, pt.lng);
      }, () => toast('Location permission denied', 'err'), { enableHighAccuracy: true });
      $('#shareBtn').textContent = 'Stop sharing';
    });
    return () => { offs.forEach(f => f()); if (watch) navigator.geolocation.clearWatch(watch); if (map) map.remove(); };
  };
  return { title: 'Trip #' + b.id, html, after };
}

const msgHtml = (m, me) => `<div class="msg ${m.sender_id === me ? 'me' : ''}"><small>${esc(m.sender)} · ${fdt(m.created_at)}</small>${esc(m.body)}</div>`;

act('useSuggested', d => { $('#offerAmount').value = d.amount; });
act('star', d => { $('#ratingVal').value = d.n; $$('#stars button').forEach((b, i) => b.classList.toggle('on', i < Number(d.n))); });
act('offerForm', async (fd, f, d) => { await api(`/bookings/${d.id}/offers`, { method: 'POST', body: fd2obj(fd) }); toast('Offer sent'); refresh(); });
act('accept', async d => { await api(`/bookings/${d.id}/accept`, { method: 'POST' }); toast('Price agreed. Trip booked!'); refresh(); });
act('decline', async d => { if (!confirm('Decline this request?')) return; await api(`/bookings/${d.id}/decline`, { method: 'POST', body: {} }); refresh(); });
act('cancel', async d => { if (!confirm('Cancel this booking?')) return; await api(`/bookings/${d.id}/cancel`, { method: 'POST', body: {} }); toast('Cancelled'); refresh(); });
act('payRef', async (fd, f, d) => { await api(`/bookings/${d.id}/payment-reference`, { method: 'POST', body: fd2obj(fd) }); toast('Reference sent'); refresh(); });
act('startTrip', async (fd, f, d) => { await api(`/bookings/${d.id}/start`, { method: 'POST', body: fd2obj(fd) }); toast('Trip started'); refresh(); });
act('complete', async d => { if (!confirm('Mark this trip as completed?')) return; await api(`/bookings/${d.id}/complete`, { method: 'POST' }); refresh(); });
act('rateForm', async (fd, f, d) => { const o = fd2obj(fd); if (!o.rating) throw new Error('Pick a star rating'); await api(`/bookings/${d.id}/rate`, { method: 'POST', body: { rating: Number(o.rating), review: o.review } }); toast('Thanks for rating'); refresh(); });
act('newShare', async d => { await api(`/bookings/${d.id}/share-link`, { method: 'POST' }); toast('New link created'); refresh(); });
act('sendMsg', async (fd, f, d) => {
  const m = await api(`/bookings/${d.id}/messages`, { method: 'POST', body: fd2obj(fd) });
  f.reset();
  if (window.__seen && !window.__seen.has(m.id)) { window.__seen.add(m.id); const nm = $('#nomsg'); if (nm) nm.remove(); const box = $('#chatbox'); box.insertAdjacentHTML('beforeend', msgHtml(m, session.user.id)); box.scrollTop = box.scrollHeight; }
});
act('complaint', d => openModal(`<h3>Report a problem</h3><form data-form="complaintForm" data-id="${d.id}"><label>What happened?</label><select name="category"><option value="no_show">No show</option><option value="overcharge">Overcharge</option><option value="vehicle_condition">Vehicle condition</option><option value="behaviour">Behaviour</option><option value="safety">Safety</option><option value="other">Other</option></select><label>Details</label><textarea name="description" rows="4" minlength="10" maxlength="1500" required></textarea><p class="err"></p><div class="flex"><button class="btn p" type="submit">Send to admin</button><button class="btn" type="button" data-act="close">Cancel</button></div></form>`));
act('complaintForm', async (fd, f, d) => { await api('/complaints', { method: 'POST', body: { ...fd2obj(fd), booking_id: Number(d.id) } }); closeModal(); toast('Complaint sent. Admin will review it.'); });

// ---------------- Notifications ----------------
export async function notificationsPage() {
  const d = await api('/notifications');
  const html = `<div class="pagehead"><h2>Notifications</h2><button class="btn sm" data-act="readAll">Mark all as read</button></div><div class="card">${d.items.length ? d.items.map(n => `<a class="rb" href="${linkToHash(n.link, session.user.role)}" data-act="openNotif" data-id="${n.id}" style="color:inherit"><div><b>${esc(n.title)}</b> ${n.read ? '' : '<span class="chip">new</span>'}<small>${esc(n.body)} · ${fdt(n.created_at)}</small></div></a>`).join('') : empty('No notifications yet')}</div>`;
  return { title: 'Notifications', html };
}
act('openNotif', async (d, el) => { await api(`/notifications/${d.id}/read`, { method: 'POST' }).catch(() => {}); location.hash = el.getAttribute('href'); });
act('readAll', async () => { await api('/notifications/read-all', { method: 'POST' }); refresh(); });

// ---------------- Profile ----------------
export async function profilePage() {
  const me = await api('/auth/me');
  const files = me.role !== 'admin';
  const html = `<div class="pagehead"><h2>Profile</h2></div><div class="row"><div class="card"><h3>${esc(me.full_name)}</h3><p class="mut">${esc(me.email)}<br>${esc(me.phone || '')} · ${esc(me.address || '')}</p>
    ${files ? `<form data-form="profileForm"><label>Profile picture</label><input type="file" name="profile_pic" accept="image/*"><label>Banner</label><input type="file" name="banner" accept="image/*"><label>Language</label><select name="language"><option value="en" ${me.language === 'ur' ? '' : 'selected'}>English</option><option value="ur" ${me.language === 'ur' ? 'selected' : ''}>Urdu (coming soon)</option></select><p class="err"></p><button class="btn p" type="submit">Save</button></form>` : ''}</div>
    <div class="card"><h3>Change password</h3><form data-form="passForm">${field('old_password', 'Current password', { type: 'password', required: true })}${field('new_password', 'New password (8+ characters)', { type: 'password', required: true, attrs: 'minlength="8"' })}<p class="err"></p><button class="btn p" type="submit">Change password</button></form></div></div>`;
  return { title: 'Profile', html };
}
act('profileForm', async fd => { await api('/auth/profile', { method: 'PATCH', form: fd }); toast('Profile saved'); });
act('passForm', async (fd, f) => { await api('/auth/change-password', { method: 'POST', body: fd2obj(fd) }); f.reset(); toast('Password changed'); });
