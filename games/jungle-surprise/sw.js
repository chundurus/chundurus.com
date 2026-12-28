const key='chundurus-jungle-surprise-v2';
const files=['./','index.html','192.png','512.png','app.webmanifest'];
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(c=>c.addAll(files.map(path=>new Request(path,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope))
 e.respondWith(caches.open(key).then(async c=>(await c.match(e.request,{ignoreSearch:true}))||fetch(e.request)));
});