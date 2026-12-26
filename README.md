# Stormfort

A small third-person shooter for two friends, in the browser. Everything you see and hear is made from code: no models, no textures, no recordings.

Play: https://zacid.github.io/stormfort/ (a PC with keyboard and mouse)

Open the page, copy your link and send it to a friend. The two browsers then connect to each other directly; the public [PeerJS](https://peerjs.com) service only introduces them.

To run it locally: `node server.mjs`, then open http://localhost:8790.

Uses [three.js](https://threejs.org) and [PeerJS](https://peerjs.com), both MIT licensed (see `web/vendor`).
