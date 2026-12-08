import { $, $$, esc, money, fdate, pill, empty, api, act, toast, fd2obj, fileImg, vsvg, vehicleThumb, statCards, table, openModal, closeModal, lineChart, barChart, DAYS, TYPES, session, field } from '../core/lib.js';
import { refresh } from '../core/shell.js';

const thisMonth = () => new Date().toISOString().slice(0, 7);
const recent = list => list.length ? list.map(b => `<a class="rb" href="#/booking/${b.id}" style="color:inherit"><span class="av">${esc((b.client_name || '?')[0])}</span><div><b>${esc(b.client_name)}</b><small>${fdate(b.trip_date)}</small></div><div class="rr"><b>${b.agreed_amount ? money(b.agreed_amount) : '-'}</b>${pill(b.status)}</div></a>`).join('') : empty('No bookings yet');

// ---------------- Dashboard ----------------
export async function dashboard() {
  const [d, me, reqs] = await Promise.all([api('/owner/dashboard'), api('/auth/me'), api('/bookings?status=requested')]);
  const s = d.stats;
  const html = `${me.status === 'pending' ? '<div class="card" style="border-color:var(--acc)"><b>Your account is waiting for admin approval.</b> <span class="mut">You can add vehicles now. Clients will see them after the admin approves you and verifies each vehicle.</span></div>' : ''}
    <div class="pagehead"><div><h2>Salaam, ${esc(me.full_name)}</h2><span class="mut">Your fleet, drivers and trips at a glance</span></div></div>
    ${statCards([['car', 'Vehicles', s.vehicles], ['cal', 'Upcoming trips', s.upcoming_trips], ['list', 'Quote requests', s.quote_requests], ['wallet', 'Salary pending', money(s.salary_pending)]])}
    <div class="dg"><div class="card"><h3>Trips this week</h3><small class="mut">Bookings by weekday</small>${lineChart(d.trips, d.weekdays)}</div><div class="card"><h3>Earnings overview</h3><small class="mut">Agreed trip value by weekday (PKR)</small>${barChart(d.earnings, d.weekdays)}</div></div>
    <div class="dg"><div class="card"><h3>Waiting for your price</h3>${reqs.length ? reqs.slice(0, 5).map(r => `<a class="rb" href="#/booking/${r.id}" style="color:inherit"><div><b>${esc(r.pickup_location)} &rarr; ${esc(r.destination)}</b><small>${esc(r.client_name)} &middot; ${fdate(r.trip_date)}${r.suggested_amount ? ' &middot; suggested ' + money(r.suggested_amount) : ''}</small></div><div class="rr"><span class="btn sm p">Send price</span></div></a>`).join('') : empty('No new requests')}</div>
    <div class="card"><h3>Recent bookings</h3>${recent(d.recent)}</div></div>`;
  return { title: 'Dashboard', html };
}

// ---------------- Bookings ----------------
let tab = 'action';
const TABS = { action: ['Needs action', s => ['requested', 'countered'].includes(s)], waiting: ['Waiting', s => s === 'quoted'], booked: ['Booked', s => ['booked', 'in_progress'].includes(s)], completed: ['Completed', s => s === 'completed'], closed: ['Closed', s => ['cancelled', 'rejected', 'expired'].includes(s)] };
export async function bookings() {
  const all = await api('/bookings');
  const rows = all.filter(b => TABS[tab][1](b.status)).map(b => `<tr><td><a href="#/booking/${b.id}"><b>${esc(b.pickup_location)} &rarr; ${esc(b.destination)}</b></a><br><span class="mut small">${esc(b.client_name)} &middot; ${esc(b.plate_number)}</span></td><td class="nowrap">${fdate(b.trip_date)}${b.days > 1 ? ` (${b.days}d)` : ''}</td><td>${pill(b.status)}</td><td class="nowrap">${b.agreed_amount ? money(b.agreed_amount) : b.latest_offer ? 'Offer ' + money(b.latest_offer) : b.suggested_amount ? 'Suggested ' + money(b.suggested_amount) : '-'}</td><td><a class="btn sm" href="#/booking/${b.id}">Open</a></td></tr>`);
  return { title: 'Bookings', html: `<div class="pagehead"><h2>Bookings</h2></div><div class="tabs">${Object.entries(TABS).map(([k, [l, f]]) => `<button class="${tab === k ? 'on' : ''}" data-act="otab" data-k="${k}">${l} (${all.filter(b => f(b.status)).length})</button>`).join('')}</div><div class="card">${table(['Trip', 'Date', 'Status', 'Price', ''], rows)}</div>` };
}
act('otab', d => { tab = d.k; refresh(); });

// ---------------- Fleet schedule ----------------
export async function fleet() {
  const list = await api('/owner/fleet');
  const label = { free: ['Free', 'completed'], booked: ['Booked', 'booked'], on_trip: ['On trip', 'in_progress'] };
  const html = `<div class="pagehead"><h2>Fleet schedule</h2></div>${list.length ? list.map(v => `<div class="card"><div class="flex between"><div class="flex"><div class="vthumb" style="width:110px;height:64px;margin:0">${vsvg(v.type)}</div><div><h3 style="margin:0">${esc(v.plate_number)}</h3><span class="mut small">${esc(TYPES[v.type])} &middot; Driver: ${v.driver_name ? esc(v.driver_name) : '<span class="bad">none assigned</span>'}</span></div></div>${pill(label[v.state][1]).replace(label[v.state][1].replace(/_/g, ' '), label[v.state][0])}</div>
      ${v.trips.length ? table(['When', 'Route', 'Client', 'Status', 'Last location'], v.trips.map(t => `<tr><td class="nowrap">${fdate(t.trip_date)}${t.days > 1 ? ` (${t.days}d)` : ''} ${t.pickup_time ? esc(String(t.pickup_time).slice(0, 5)) : ''}</td><td><a href="#/booking/${t.id}">${esc(t.pickup_location)} &rarr; ${esc(t.destination)}</a></td><td>${esc(t.client_name)}</td><td>${pill(t.status)}</td><td>${t.last_location ? `<a target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=${t.last_location.lat}&mlon=${t.last_location.lng}#map=15/${t.last_location.lat}/${t.last_location.lng}">Open map</a>` : '-'}</td></tr>`)) : '<p class="mut" style="margin:12px 0 0">No upcoming trips.</p>'}</div>`).join('') : `<div class="card">${empty('Add a vehicle first.')}</div>`}`;
  return { title: 'Fleet schedule', html };
}

// ---------------- Vehicles ----------------
let MINE = [];
const statusNote = v => v.status === 'verified' ? '<span class="chip">&#10004; Verified</span>' : pill(v.status);
export async function vehicles() {
  MINE = await api('/vehicles/mine');
  const html = `<div class="pagehead"><h2>My vehicles</h2><button class="btn p" data-act="addVehicle">+ Add vehicle</button></div>${MINE.length ? `<div class="grid">${MINE.map(v => `<div class="card">${vehicleThumb(v)}<div class="flex between"><h3 style="margin:0">${esc(TYPES[v.type])}</h3>${statusNote(v)}</div><div class="mut">${esc(v.plate_number)} &middot; registered to ${esc(v.registered_owner_name)}</div>
      <div style="margin:6px 0">${v.has_ac ? '<span class="tag">AC</span>' : ''}${v.has_sound ? '<span class="tag">Sound</span>' : ''}${v.seats ? `<span class="tag">${v.seats} seats</span>` : ''}</div>
      <div class="small mut">${v.rating_count ? '&#9733; ' + v.rating + ' (' + v.rating_count + ')' : 'No ratings yet'} &middot; ${v.completed_trips} trips</div>${v.status === 'rejected' && v.excise_note ? `<p class="bad small">Rejected: ${esc(v.excise_note)}</p>` : ''}
      <div class="flex" style="margin-top:12px"><button class="btn sm" data-act="editVehicle" data-id="${v.id}">Edit</button><button class="btn sm" data-act="rateCard" data-id="${v.id}">Rate card</button></div></div>`).join('')}</div>` : `<div class="card">${empty('You have not added a vehicle yet.')}</div>`}`;
  return { title: 'My vehicles', html };
}
const vehicleForm = (v = {}) => {
  const edit = !!v.id;
  return `<h3>${edit ? 'Edit vehicle' : 'Add a vehicle'}</h3><form data-form="saveVehicle" data-id="${v.id || ''}">
    <label>Vehicle type</label><select name="type">${Object.entries(TYPES).map(([k, l]) => `<option value="${k}" ${v.type === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
    ${edit ? `<p class="small mut">Number plate: <b>${esc(v.plate_number)}</b> (cannot be changed)</p>` : `${field('plate_number', 'Number plate (type it first)', { required: true, attrs: 'placeholder="KHI-4821"' })}<label>Number plate picture</label><input type="file" name="plate_image" accept="image/*" required>`}
    ${field('registered_owner_name', 'Registered owner name (as on the Excise record)', { required: true, value: v.registered_owner_name })}
    <div class="row">${field('seats', 'Seats', { type: 'number', value: v.seats, attrs: 'min="1"' })}<div><label>Features</label><div class="flex" style="padding-top:8px"><label style="margin:0;text-transform:none"><input type="checkbox" name="has_ac" ${v.has_ac ? 'checked' : ''}> AC</label><label style="margin:0;text-transform:none"><input type="checkbox" name="has_sound" ${v.has_sound ? 'checked' : ''}> Sound system</label></div></div></div>
    <label>Description</label><textarea name="description" rows="2" maxlength="600">${esc(v.description || '')}</textarea>
    <div class="row">${field('fitness_expiry', 'Fitness certificate expiry', { type: 'date', value: v.fitness_expiry })}${field('insurance_expiry', 'Insurance expiry', { type: 'date', value: v.insurance_expiry })}</div>
    <label>Photos ${edit ? '(optional, replaces all, 4 or more)' : '(at least 4)'}</label><input type="file" name="photos" accept="image/*" multiple ${edit ? '' : 'required'}>
    <p class="err"></p><div class="flex" style="margin-top:12px"><button class="btn p" type="submit">${edit ? 'Save' : 'Send for verification'}</button><button class="btn" type="button" data-act="close">Cancel</button></div></form>`;
};
act('addVehicle', () => openModal(vehicleForm()));
act('editVehicle', d => openModal(vehicleForm(MINE.find(v => v.id === Number(d.id)))));
act('saveVehicle', async (fd, f, d) => {
  fd.set('has_ac', f.has_ac.checked ? 'true' : 'false'); fd.set('has_sound', f.has_sound.checked ? 'true' : 'false');
  if (!fd.get('fitness_expiry')) fd.delete('fitness_expiry'); if (!fd.get('insurance_expiry')) fd.delete('insurance_expiry');
  const photos = fd.getAll('photos').filter(x => x.size);
  if (!d.id && photos.length < 4) throw new Error('Upload at least 4 photos');
  if (!photos.length) fd.delete('photos');
  const r = d.id ? await api('/vehicles/' + d.id, { method: 'PUT', form: fd }) : await api('/vehicles', { method: 'POST', form: fd });
  closeModal(); toast(r.message || 'Saved'); refresh();
});

// Rate card: private. Only used to suggest a price to the owner.
const routeRow = (r = {}) => `<div class="row3 rrow" style="grid-template-columns:1fr 1fr 110px 90px"><input name="r_from" placeholder="From" value="${esc(r.from || '')}"><input name="r_to" placeholder="To" value="${esc(r.to || '')}"><input name="r_price" type="number" min="1" placeholder="PKR" value="${esc(r.price || '')}"><select name="r_two"><option value="0">One way</option><option value="1" ${r.two_way ? 'selected' : ''}>Both ways</option></select></div>`;
act('rateCard', async d => {
  const rc = (await api(`/vehicles/${d.id}/rate-card`)) || {}, v = MINE.find(x => x.id === Number(d.id));
  openModal(`<h3>Rate card: ${esc(v.plate_number)}</h3><p class="mut small">Private to you. Clients never see these numbers. They only help you to suggest a price when a request arrives.</p><form data-form="saveRate" data-id="${d.id}">
    <div class="row">${field('per_km', 'Price per km (PKR)', { type: 'number', value: rc.per_km })}${field('per_day', 'Minimum per day (PKR)', { type: 'number', value: rc.per_day })}</div>
    <div class="row">${field('min_charge', 'Minimum charge for any trip', { type: 'number', value: rc.min_charge })}${field('waiting_per_hour', 'Waiting per hour', { type: 'number', value: rc.waiting_per_hour })}</div>
    <h3 style="margin-top:16px">Fixed routes</h3><div id="routes">${(rc.fixed_routes || []).map(routeRow).join('') || routeRow()}</div><button type="button" class="btn sm" data-act="addRoute" style="margin-top:8px">+ Add route</button>
    <p class="err"></p><div class="flex" style="margin-top:12px"><button class="btn p" type="submit">Save rate card</button><button class="btn" type="button" data-act="close">Cancel</button></div></form>`);
});
act('addRoute', () => $('#routes').insertAdjacentHTML('beforeend', routeRow()));
act('saveRate', async (fd, f, d) => {
  const from = fd.getAll('r_from'), to = fd.getAll('r_to'), price = fd.getAll('r_price'), two = fd.getAll('r_two');
  const fixed_routes = from.map((x, i) => ({ from: x, to: to[i], price: Number(price[i]), two_way: two[i] === '1' })).filter(r => r.from && r.to && r.price > 0);
  const o = fd2obj(fd);
  await api(`/vehicles/${d.id}/rate-card`, { method: 'PUT', body: { per_km: o.per_km, per_day: o.per_day, min_charge: o.min_charge, waiting_per_hour: o.waiting_per_hour, fixed_routes } });
  closeModal(); toast('Rate card saved');
});

// ---------------- Drivers and salary ----------------
let DR = [];
export async function drivers() {
  const d = await api('/owner/drivers');
  DR = d.drivers;
  const rows = d.drivers.map(x => `<tr><td><b>${esc(x.full_name)}</b><br><span class="mut small">${esc(x.cnic || '')}</span></td><td>${esc(x.phone || '-')}</td><td>${x.plate_number ? esc(x.plate_number) : '-'}</td><td>${x.license_expiry ? fdate(x.license_expiry) : '-'}</td><td class="nowrap">${money(x.monthly_salary)}</td><td>${x.paid ? pill('paid') : pill('due')}</td>
    <td class="nowrap"><button class="btn sm ${x.paid ? '' : 'p'}" data-act="payDriver" data-id="${x.id}" data-paid="${x.paid ? 1 : 0}" data-month="${d.month}">${x.paid ? 'Undo' : 'Mark paid'}</button> <button class="btn sm" data-act="editDriver" data-id="${x.id}">Edit</button> <button class="btn sm d" data-act="delDriver" data-id="${x.id}">Remove</button></td></tr>`);
  return { title: 'Drivers & salary', html: `<div class="pagehead"><div><h2>Drivers and salary</h2><span class="mut">Salary month: ${d.month}</span></div><button class="btn p" data-act="addDriver">+ Add driver</button></div>
    ${statCards([['users', 'Monthly payroll', money(d.summary.payroll)], ['shield', 'Paid this month', money(d.summary.paid)], ['alert', 'Pending', money(d.summary.pending)]])}
    <div class="card">${table(['Driver', 'Phone', 'Vehicle', 'License expiry', 'Salary', 'This month', ''], rows)}</div>` };
}
const driverForm = async (x = {}) => {
  const mine = await api('/vehicles/mine');
  openModal(`<h3>${x.id ? 'Edit driver' : 'Add a driver'}</h3><form data-form="saveDriver" data-id="${x.id || ''}">
    ${field('full_name', 'Full name', { required: true, value: x.full_name })}<div class="row">${field('cnic', 'CNIC', { value: x.cnic })}${field('phone', 'Phone', { value: x.phone })}</div>
    <div class="row">${field('license_no', 'License number', { value: x.license_no })}${field('license_expiry', 'License expiry', { type: 'date', value: x.license_expiry })}</div>
    <div class="row">${field('monthly_salary', 'Monthly salary (PKR)', { type: 'number', required: true, value: x.monthly_salary, attrs: 'min="0"' })}<div><label>Assigned vehicle</label><select name="vehicle_id"><option value="">None</option>${mine.map(v => `<option value="${v.id}" ${x.vehicle_id === v.id ? 'selected' : ''}>${esc(TYPES[v.type])} ${esc(v.plate_number)}</option>`).join('')}</select></div></div>
    <p class="err"></p><div class="flex" style="margin-top:12px"><button class="btn p" type="submit">Save</button><button class="btn" type="button" data-act="close">Cancel</button></div></form>`);
};
act('addDriver', () => driverForm());
act('editDriver', d => driverForm(DR.find(x => x.id === Number(d.id))));
act('saveDriver', async (fd, f, d) => {
  const o = fd2obj(fd); o.monthly_salary = Number(o.monthly_salary); o.vehicle_id = o.vehicle_id ? Number(o.vehicle_id) : null;
  Object.keys(o).forEach(k => { if (o[k] === '') delete o[k]; });
  d.id ? await api('/owner/drivers/' + d.id, { method: 'PUT', body: o }) : await api('/owner/drivers', { method: 'POST', body: o });
  closeModal(); toast('Saved'); refresh();
});
act('payDriver', async d => { d.paid === '1' ? await api(`/owner/drivers/${d.id}/pay/${d.month}`, { method: 'DELETE' }) : await api(`/owner/drivers/${d.id}/pay`, { method: 'POST', body: { month: d.month } }); refresh(); });
act('delDriver', async d => { if (!confirm('Remove this driver?')) return; await api('/owner/drivers/' + d.id, { method: 'DELETE' }); refresh(); });

// ---------------- Earnings ----------------
export async function earnings(_p, q) {
  const month = q.month || thisMonth();
  const [e, po, cd] = await Promise.all([api('/owner/earnings?month=' + month), api('/owner/payouts'), api('/owner/commission-due')]);
  const html = `<div class="pagehead"><h2>Earnings</h2><form onsubmit="return false" class="flex"><input type="month" id="emonth" value="${esc(month)}" style="width:auto"><button class="btn" data-act="goMonth" type="button">Show</button></form></div>
    ${statCards([['wallet', 'Trip value', money(e.gross)], ['alert', 'Platform commission', money(e.commission)], ['shield', 'You keep', money(e.net)], ['cal', 'Cash commission to pay', money(cd.total)]])}
    <div class="card"><h3>By vehicle (${esc(month)})</h3>${table(['Vehicle', 'Trips', 'Trip value', 'Commission', 'You keep'], e.by_vehicle.map(v => `<tr><td>${esc(v.plate_number)}</td><td>${v.trips}</td><td>${money(v.gross)}</td><td>${money(v.commission)}</td><td><b>${money(v.net)}</b></td></tr>`))}</div>
    <div class="dg" style="grid-template-columns:1fr 1fr"><div class="card"><h3>Payouts from the platform</h3>${table(['Trip', 'Amount', 'Status', 'Date'], po.map(p => `<tr><td><a href="#/booking/${p.booking_id}">#${p.booking_id}</a></td><td>${money(p.amount)}</td><td>${pill(p.status)}</td><td>${fdate(p.paid_at || p.created_at)}</td></tr>`))}</div>
    <div class="card"><h3>Commission you owe (cash trips)</h3>${table(['Trip', 'Date', 'Trip value', 'Commission'], cd.items.map(i => `<tr><td><a href="#/booking/${i.booking_id}">#${i.booking_id}</a></td><td>${fdate(i.trip_date)}</td><td>${money(i.amount)}</td><td>${money(i.commission)}</td></tr>`))}</div></div>`;
  return { title: 'Earnings', html };
}
act('goMonth', () => { location.hash = '#/earnings?month=' + $('#emonth').value; });
