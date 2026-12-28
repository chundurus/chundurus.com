const key='chundurus-color-magic-v1';
const files=['./','index.html','create.html','match.html','game.js','192.png','512.png','app.webmanifest','aquarium.png','balloons.png','baskets.png','families.png','family.png','flowers.png','garages.png','sprites.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(c=>c.addAll(files))));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope))
 e.respondWith(caches.open(key).then(async c=>(await c.match(e.request,{ignoreSearch:true}))||fetch(e.request)));
});
