/* avisos-sw.js: muestra los recordatorios aunque el panel esté cerrado. No guarda nada en el teléfono. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json(); } catch (x) {}
  e.waitUntil(self.registration.showNotification(d.titulo || 'Tienes un aviso', { body: d.texto || '', icon: '/icono-192.png', badge: '/insignia.png', tag: d.marca || 'aviso', data: { ir: d.ir || 'inicio' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close(); const u = new URL('/apanel#' + e.notification.data.ir, self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((l) => { const c = l.find((x) => new URL(x.url).pathname.startsWith('/apanel')); return c ? c.focus().then((x) => { x.postMessage({ ir: e.notification.data.ir }); }) : self.clients.openWindow(u); }));
});
