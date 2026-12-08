import { startApp } from './core/shell.js';
import { bookingPage, notificationsPage, profilePage } from './core/pages.js';
import { landing, login, signup, verify, forgot, reset } from './pages/public.js';
import { dashboard, vehicles, bookings, fleet, drivers, earnings } from './pages/owner.js';

startApp({
  role: 'owner', roleLabel: 'Transport Owner', home: '/', loginPath: '/login',
  nav: [['/', 'Dashboard', 'grid'], ['/bookings', 'Bookings', 'list'], ['/fleet', 'Fleet schedule', 'cal'], ['/vehicles', 'My vehicles', 'car'],
        ['/drivers', 'Drivers & salary', 'users'], ['/earnings', 'Earnings', 'wallet'], ['/notifications', 'Notifications', 'bell', true], ['/profile', 'Profile', 'user']],
  routes: [['/', dashboard], ['/bookings', bookings], ['/fleet', fleet], ['/vehicles', vehicles], ['/drivers', drivers], ['/earnings', earnings],
           ['/booking/(?<id>\\d+)', bookingPage], ['/notifications', notificationsPage], ['/profile', profilePage]],
  publicRoutes: [['/', landing], ['/login', login], ['/signup', signup], ['/verify', verify], ['/forgot', forgot], ['/reset', reset]]
});
