// Firebase Cloud Messaging Service Worker for background push notifications
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js');

// Initialize Firebase in Service Worker using config or environment fallback
firebase.initializeApp({
  apiKey: "AIzaSyANi1hKBMLRQk2keakcLjLv9PsQAxJTQN8",
  projectId: "kingofdeep",
  messagingSenderId: "865058774465",
  appId: "1:865058774465:web:ef1a6855e883886ab92340"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  console.log('[FCM SW] Received background message: ', payload);
  const notificationTitle = payload.notification?.title || 'ملوك الأعماق';
  const notificationOptions = {
    body: payload.notification?.body || 'لديك حدث جديد في اللعبة!',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    data: payload.data || {}
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (let i = 0; i < windowClients.length; i++) {
        const client = windowClients[i];
        if (client.url && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow('/');
      }
    })
  );
});
