/* Y-PUプロジェクト：通知を受け取る係（Service Worker）
 * サーバーからは「起こすだけ」の通知が届く。起きたら、お知らせの中身と件数をサーバーに取りに行って表示する。
 * このファイルは index.html と同じ場所（GitHub の一番上）に置く。 */
var DB = 'ypu-push';
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

function kv(key) {
  return new Promise(function (res) {
    try {
      var r = indexedDB.open(DB, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
      r.onsuccess = function () {
        var q = r.result.transaction('kv', 'readonly').objectStore('kv').get(key);
        q.onsuccess = function () { res(q.result || ''); };
        q.onerror = function () { res(''); };
      };
      r.onerror = function () { res(''); };
    } catch (e) { res(''); }
  });
}

self.addEventListener('push', function (e) {
  e.waitUntil((async function () {
    var d = { title: 'Y-PUプロジェクト', body: '新しいお知らせがあります。アプリを開いて確認してください。', badge: 0, url: './' };
    try {
      var api = await kv('api'), dev = await kv('device');
      if (api && dev) {
        var r = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ fn: 'pushDigest', args: [dev] }) });
        var j = await r.json();
        if (j && j.ok && j.result) d = j.result;
      }
    } catch (err) { /* 取れなくても通知は出す（出さないとスマホが通知の許可を取り消すため） */ }
    try {
      if (self.navigator.setAppBadge) {
        if (d.badge > 0) await self.navigator.setAppBadge(d.badge); else await self.navigator.clearAppBadge();
      }
    } catch (err) { /* 数字が付けられない機種もある */ }
    await self.registration.showNotification(d.title || 'Y-PUプロジェクト', {
      body: d.body || '', icon: 'icon-192.png', badge: 'badge-96.png', tag: 'ypu-daily', renotify: true, data: { url: d.url || './' }
    });
  })());
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (c.url.indexOf(self.registration.scope) === 0 && 'focus' in c) { c.postMessage({ go: url }); return c.focus(); }
    }
    return self.clients.openWindow(url);
  }));
});
