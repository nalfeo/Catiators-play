/* Installed only after both verified startup files have reached Cache Storage. */
const shell = {"index.apple-touch-icon.png": "a181d1f61e8d673037d46f56240b872445ca4afb366585ba767bcafa1820f39f", "index.audio.position.worklet.js": "be33985bc7160d6bf9646f259cd86b259cd67b02ccb297ee5c44f8ac84327bc8", "index.audio.worklet.js": "5b476a9c9ce642c0ee4256436d1bc31d9c38f868aca0f9a8e2a57c18d2dec2a3", "index.html": "912c84cf215de4fa6bf308f233dedb401334ba4d5e1dc9888dc2f6942e6be482", "index.icon.png": "897d0acc39a53c66c837af5822e769b0aa3bb5c1f4e21e7130280a945d93fb0c", "index.js?v=0051a194a0f717c3c16712314e1e68764b79fbb6bbdcba78168e8b34e8928b94": "0051a194a0f717c3c16712314e1e68764b79fbb6bbdcba78168e8b34e8928b94", "index.png": "c2153f77e11087fcb078ae38527fa83bef29791e3700e30cc87fec4405a66d0f", "game.webmanifest": "6a4d4e825bf182c62d93e4953e6500f29c47124b1b73d8d27272d48d0cb8ec32"};
const decoded = ["67a0261e6c06103047de7274a6688f5299d2676e101cdc2baa9f7dc24c4e54e4", "fc74679e3b97f76878947fcd4fbe1268cbfa6188182a2e33bbc3f5dc9bfa57d0"];
const root = self.registration.scope;
const prefix = "catiators-shell-v1:" + root + ":";
const version = prefix + shell["index.html"];
const absolute = name => new URL(name, root).href;

async function verified(name, digest) {
    // Reuse HTTP cache entries where possible. Pages can briefly serve different
    // revisions at different URLs during a deployment.
    for (const cache of ["force-cache", "reload"]) {
        const response = await fetch(absolute(name), {cache, headers:{"X-Catiators-Offline":"1"}});
        if (!response.ok) continue;
        const hash = await crypto.subtle.digest("SHA-256", await response.clone().arrayBuffer());
        const hex = Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2,"0")).join("");
        if (hex === digest) return response;
    }
    throw new Error("Incomplete offline build: " + name);
}

self.addEventListener("install", event => event.waitUntil((async () => {
    // Browsers also check for updates before the new page has finished loading.
    const startup = await caches.open("catiators-startup-v1");
    const present = new Set((await startup.keys()).map(key => key.url));
    if (!decoded.every(hash => present.has(absolute(".decoded/" + hash)))) {
        throw new Error("Startup download still pending");
    }
    const cache = await caches.open(version);
    await Promise.all(Object.entries(shell).map(async ([name, digest]) => {
        await cache.put(absolute(name), await verified(name, digest));
    }));
    await self.skipWaiting();
})()));

self.addEventListener("activate", event => event.waitUntil((async () => {
    await self.clients.claim();
    for (const key of await caches.keys()) {
        if (key.startsWith(prefix) && key !== version) await caches.delete(key);
    }
    const startup = await caches.open("catiators-startup-v1");
    for (const key of await startup.keys()) {
        if (key.url.startsWith(absolute(".decoded/")) && !decoded.includes(key.url.slice(key.url.lastIndexOf("/") + 1))) {
            await startup.delete(key);
        }
    }
})()));

async function navigate(request) {
    const fallback = async () => (await caches.open(version)).match(absolute("index.html"));
    if (self.navigator.onLine === false) {
        const page = await fallback();
        if (page) return page;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
        const response = await fetch(request, {cache:"no-cache", signal:controller.signal});
        if (response.ok) return response;
    } catch (_) { /* Airplane mode or unreachable host. */ }
    finally { clearTimeout(timer); }
    return fallback();
}

self.addEventListener("fetch", event => {
    const request = event.request;
    if (request.method !== "GET" || !request.url.startsWith(root)) return;
    const name = request.url.slice(root.length);
    if (request.mode === "navigate" && ["","index.html"].includes(name.split("?")[0])) {
        event.respondWith(navigate(request));
    } else if (Object.hasOwn(shell, name) && name !== "index.html") {
        event.respondWith(caches.open(version).then(async cache => (await cache.match(request)) || fetch(request)));
    }
});
