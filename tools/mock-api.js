// A fake backend with sample data, no database needed. Lets you click through all three front-ends
// without running the real API:  node tools/mock-api.js   (listens on port 4000)
const http = require('http');
const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const ts = () => new Date().toISOString();
const USERS = { 'client@demo.pk': { id: 3, role: 'client', full_name: 'Ayesha Khan', email: 'client@demo.pk', status: 'active' }, 'owner@demo.pk': { id: 2, role: 'owner', full_name: 'Rashid Ali', email: 'owner@demo.pk', status: 'active' }, 'admin@demo.pk': { id: 1, role: 'admin', full_name: 'Admin', email: 'admin@demo.pk', status: 'active' } };
const V = [
  { id: 1, type: 'bus', plate_number: 'KHI-4821', seats: 28, description: 'Air-conditioned coaster, well maintained, ideal for weddings and tours.', has_ac: true, has_sound: true, photos: ['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg'], owner_name: 'Rashid Ali', rating: 4.5, rating_count: 2, completed_trips: 6, status: 'verified', registered_owner_name: 'Rashid Ali', plate_image: 'p.jpg', excise_note: null },
  { id: 2, type: 'van', plate_number: 'KHI-7788', seats: 14, description: 'Hiace grand cabin', has_ac: true, has_sound: false, photos: [], owner_name: 'Imran Traders', rating: 0, rating_count: 0, completed_trips: 0, status: 'verified', registered_owner_name: 'Imran Traders', plate_image: 'p.jpg' }
];
const mk = (id, status, extra = {}) => ({ id, vehicle_id: 1, plate_number: 'KHI-4821', type: 'bus', vehicle_type: 'bus', trip_date: day(5 + id), days: 1, pickup_time: '09:00:00', pickup_location: 'Clifton, Karachi', destination: 'Hyderabad', passengers: 30, status, agreed_amount: null, rating: null, payment_method: 'cash', payment_status: null, latest_offer: null, latest_offer_by: null, client_name: 'Ayesha Khan', owner_name: 'Rashid Ali', client_id: 3, owner_id: 2, notes: null, distance_km: 170, ...extra });
const B = [mk(1, 'quoted', { latest_offer: 52000, latest_offer_by: 'owner' }), mk(2, 'requested', { suggested_amount: 45000, suggestion: { amount: 45000, basis: 'fixed_route', breakdown: [{ label: 'Fixed route Clifton to Hyderabad', amount: 45000 }] }, destination: 'Hunza', distance_km: 1800 }),
  mk(3, 'booked', { agreed_amount: 48000, payment_status: 'pending', start_code: '4821', share_token: 'a'.repeat(32) }), mk(4, 'completed', { agreed_amount: 42000, payment_status: 'released', trip_date: day(-3) })];
const OFFERS = { 1: [{ id: 1, by_role: 'owner', amount: 52000, note: 'Includes driver and fuel', status: 'open', created_at: ts() }], 2: [], 3: [{ id: 2, by_role: 'owner', amount: 50000, status: 'superseded', created_at: ts() }, { id: 3, by_role: 'client', amount: 48000, status: 'accepted', created_at: ts() }], 4: [] };
const MSGS = [{ id: 1, sender_id: 3, sender: 'Ayesha Khan', body: 'Salaam, AC chalega?', created_at: ts() }, { id: 2, sender_id: 2, sender: 'Rashid Ali', body: 'Ji bilkul, full AC.', created_at: ts() }];
const wk = [2, 1, 3, 2, 4, 1, 0];
const routes = {
  'POST /auth/login': (b) => USERS[b.email] && b.password === '1234' ? { token: 'tok-' + USERS[b.email].role, user: USERS[b.email] } : [401, { error: 'Wrong email or password' }],
  'POST /auth/admin-login': (b) => b.email === 'admin@demo.pk' && b.password === '1234' ? { token: 'tok-admin', user: USERS['admin@demo.pk'] } : [401, { error: 'Wrong email or password' }],
  'POST /auth/signup': () => [201, { message: 'created' }], 'POST /auth/verify-otp': () => ({ message: 'ok' }),
  'GET /auth/me': (b, u) => ({ ...u, phone: '0300-1112223', address: 'Karachi', language: 'en' }),
  'GET /notifications': () => ({ unread: 2, items: [{ id: 1, type: 'offer', title: 'You received a quote', body: 'PKR 52,000 for Clifton to Hyderabad', link: '/bookings/1', read: false, created_at: ts() }, { id: 2, type: 'booked', title: 'Price agreed, trip booked', body: '', link: '/bookings/3', read: true, created_at: ts() }] }),
  'GET /vehicles': () => V, 'GET /vehicles/mine': () => V.filter(v => v.id === 1).map(v => ({ ...v, fitness_expiry: day(200), insurance_expiry: day(90) })), 'GET /vehicles/favorites/mine': () => [V[1]],
  'GET /vehicles/1': () => ({ ...V[0], excise_verified: true, booked_dates: [day(2), day(3), day(9)], reviews: [{ rating: 5, review: 'Very comfortable and on time', rated_at: ts(), client_name: 'Sara' }], is_favorite: false }),
  'GET /vehicles/1/availability': () => ({ month: day(0).slice(0, 7), booked: [day(4)] }), 'GET /vehicles/1/rate-card': () => ({ per_km: 120, per_day: 20000, min_charge: 30000, fixed_routes: [{ from: 'Clifton', to: 'Hyderabad', price: 45000, two_way: true }] }),
  'GET /client/dashboard': () => ({ stats: { upcoming_trips: 1, open_quotes: 2, completed_trips: 3, total_spent: 126000 }, quotes_waiting_for_you: [{ id: 1, pickup_location: 'Clifton, Karachi', destination: 'Hyderabad', trip_date: day(6) }], trips_to_rate: [{ id: 4, pickup_location: 'DHA', destination: 'Thatta' }], next_trip: { id: 3, trip_date: day(8), pickup_time: '09:00:00', pickup_location: 'Clifton, Karachi', destination: 'Hyderabad', plate_number: 'KHI-4821' } }),
  'GET /bookings': (b, u, q) => (q.status ? B.filter(x => x.status === q.status) : B), 'POST /bookings': () => [201, { id: 2, status: 'requested', message: 'Quote request sent. The owner will reply with a price.' }],
  'GET /owner/dashboard': () => ({ stats: { vehicles: 1, upcoming_trips: 1, quote_requests: 1, salary_pending: 60000 }, weekdays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], trips: wk, earnings: [40000, 0, 95000, 45000, 110000, 36000, 0], recent: B.map(b => ({ id: b.id, status: b.status, trip_date: b.trip_date, agreed_amount: b.agreed_amount, client_name: b.client_name })) }),
  'GET /owner/fleet': () => [{ id: 1, type: 'bus', plate_number: 'KHI-4821', status: 'verified', driver_name: 'Imran', state: 'booked', trips: [{ id: 3, vehicle_id: 1, trip_date: day(8), days: 1, pickup_time: '09:00:00', pickup_location: 'Clifton, Karachi', destination: 'Hyderabad', status: 'booked', client_name: 'Ayesha Khan', last_location: null }] }],
  'GET /owner/drivers': () => ({ month: day(0).slice(0, 7), summary: { payroll: 60000, paid: 0, pending: 60000 }, drivers: [{ id: 9, full_name: 'Imran', cnic: '42101-1234567-1', phone: '0300-1112223', license_no: 'L-99', license_expiry: day(40), monthly_salary: 60000, vehicle_id: 1, plate_number: 'KHI-4821', paid: false }] }),
  'GET /owner/earnings': () => ({ month: day(0).slice(0, 7), gross: 126000, commission: 12600, net: 113400, by_vehicle: [{ plate_number: 'KHI-4821', trips: 3, gross: 126000, commission: 12600, net: 113400 }] }),
  'GET /owner/payouts': () => [{ id: 1, amount: 37800, status: 'due', booking_id: 4, created_at: ts() }], 'GET /owner/commission-due': () => ({ total: 4800, items: [{ booking_id: 3, trip_date: day(8), amount: 48000, commission: 4800 }] }),
  'GET /admin/overview': () => ({ stats: { owners: 12, clients: 48, pending_owners: 2, vehicles: 20, pending_vehicles: 3, bookings: 64, completed_trips: 40, open_complaints: 1, flagged_users: 1, booking_value: 2450000, commission_earned: 180000, commission_to_collect: 21000, payouts_due: 96000 }, weekdays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], requests_by_weekday: [4, 6, 3, 8, 9, 5, 2], recent: B.map(b => ({ id: b.id, status: b.status, trip_date: b.trip_date, agreed_amount: b.agreed_amount, client_name: b.client_name })) }),
  'GET /admin/users': () => [{ id: 7, role: 'owner', full_name: 'Bilal Transport', father_name: 'Hanif', cnic: '42201-7654321-9', phone: '0321-5556667', email: 'bilal@demo.pk', status: 'pending', chat_strikes: 0, cnic_image: 'c.jpg', license_image: 'l.jpg', created_at: ts() }, { id: 3, role: 'client', full_name: 'Ayesha Khan', email: 'client@demo.pk', phone: '0300-1', status: 'active', chat_strikes: 2, created_at: ts() }],
  'GET /admin/vehicles': () => [{ ...V[1], owner_name: 'Imran Traders', owner_cnic: '42101-1111111-1', owner_phone: '0300-9', status: 'pending', created_at: ts() }],
  'GET /admin/payments': () => [{ id: 1, booking_id: 3, plate_number: 'KHI-4821', client_name: 'Ayesha Khan', owner_name: 'Rashid Ali', amount: 48000, commission: 4800, method: 'easypaisa', reference: 'TXN123', status: 'pending' }, { id: 2, booking_id: 4, plate_number: 'KHI-4821', client_name: 'Ayesha Khan', owner_name: 'Rashid Ali', amount: 42000, commission: 4200, method: 'cash', status: 'cash_collected' }],
  'GET /admin/payouts': () => [{ id: 1, owner_name: 'Rashid Ali', booking_id: 4, amount: 37800, status: 'due' }], 'GET /admin/salary-payments': () => [{ owner_name: 'Rashid Ali', driver_name: 'Imran', month: day(-30).slice(0, 7), amount: 60000, paid_at: ts() }],
  'GET /admin/complaints': () => [{ id: 1, booking_id: 4, category: 'overcharge', description: 'The driver asked for extra money at the end of the trip.', status: 'open', raised_by_name: 'Ayesha Khan', against_name: 'Rashid Ali', created_at: ts() }],
  'GET /admin/flagged-chats': () => [{ id: 1, booking_id: 3, user_id: 3, full_name: 'Ayesha Khan', role: 'client', chat_strikes: 2, body: 'call me on 0300 1234567', reviewed: false, created_at: ts() }],
  'GET /admin/expiring-documents': () => [{ kind: 'vehicle_fitness', ref_id: 1, name: 'KHI-4821', expires: day(10) }, { kind: 'driver_license', ref_id: 9, name: 'Imran', expires: day(-2) }],
  'GET /admin/audit-logs': () => [{ id: 1, created_at: ts(), role: 'admin', full_name: 'Admin', email: 'admin@demo.pk', action: 'login', details: {}, ip: '::1' }, { id: 2, created_at: ts(), role: null, full_name: null, email: null, action: 'login_failed', details: { email: 'x@y.pk' }, ip: '::1' }],
  'GET /admin/blocked-plates': () => [{ plate_norm: 'KHI9999', reason: 'Not found on Excise record', blocked_at: ts() }]
};
http.createServer((req, res) => {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
  const url = new URL(req.url, 'http://x'), path = url.pathname.replace(/^\/api/, '');
  if (url.pathname.startsWith('/api/files/')) { res.writeHead(200, { ...cors, 'Content-Type': 'image/svg+xml' }); return res.end('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="260"><defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#bfe6e3"/><stop offset="1" stop-color="#ffe2b0"/></linearGradient></defs><rect width="400" height="260" fill="url(#g)"/><text x="200" y="135" text-anchor="middle" font-family="sans-serif" fill="#456">sample photo</text></svg>'); }
  let body = ''; req.on('data', c => { body += c; }); req.on('end', () => {
    let json = {}; try { json = JSON.parse(body); } catch (e) { /* form data */ }
    const role = (req.headers.authorization || '').replace('Bearer tok-', ''), u = Object.values(USERS).find(x => x.role === role) || null;
    const send = (code, data) => { res.writeHead(code, { ...cors, 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); };
    const bm = /^\/bookings\/(\d+)(\/(\w+(?:-\w+)*))?$/.exec(path);
    if (bm) {
      const b = B.find(x => x.id === Number(bm[1])), sub = bm[3];
      if (!b) return send(404, { error: 'Booking not found' });
      if (req.method === 'GET' && !sub) { const o = { ...b, offers: OFFERS[b.id] || [], payment: b.payment_status ? { status: b.payment_status, method: b.payment_method, amount: b.agreed_amount, reference: null } : null }; if (role !== 'client') { delete o.start_code; delete o.share_token; } else if (!['booked', 'in_progress'].includes(b.status)) { delete o.start_code; delete o.share_token; } if (role === 'client') { delete o.suggested_amount; delete o.suggestion; } return send(200, o); }
      if (req.method === 'GET' && sub === 'messages') return send(200, MSGS);
      if (req.method === 'GET' && sub === 'location') return send(200, null);
      if (req.method === 'POST' && sub === 'offers') { (OFFERS[b.id] = OFFERS[b.id] || []).push({ id: Date.now(), by_role: role, amount: json.amount, note: json.note, status: 'open', created_at: ts() }); b.status = role === 'owner' ? 'quoted' : 'countered'; return send(201, { status: b.status }); }
      if (req.method === 'POST' && sub === 'accept') { b.status = 'booked'; b.agreed_amount = 52000; b.payment_status = 'pending'; b.start_code = '1234'; b.share_token = 'b'.repeat(32); return send(200, { status: 'booked' }); }
      if (req.method === 'POST' && sub === 'messages') { const m = { id: Date.now(), sender_id: u.id, sender: u.full_name, body: json.body, created_at: ts() }; MSGS.push(m); return send(201, m); }
      return send(200, { ok: true });
    }
    const handler = routes[req.method + ' ' + path];
    if (!handler) return send(req.method === 'GET' ? 404 : 200, req.method === 'GET' ? { error: 'Not mocked: ' + path } : { ok: true, message: 'ok' });
    const out = handler(json, u, Object.fromEntries(url.searchParams));
    Array.isArray(out) && typeof out[0] === 'number' ? send(out[0], out[1]) : send(200, out);
  });
}).listen(4000, () => console.log('Mock API on http://localhost:4000  (login: client@demo.pk, owner@demo.pk, admin@demo.pk, password 1234)'));
