# Simple Darts

A darts score calculator for the phone. Static files only: everything runs in the browser. What it does and why is in [SPEC.md](SPEC.md).

## Try it

```sh
npm start    # serves public/ on port 8000
npm test     # needs Node, nothing to install
```

On the Mac, open `http://localhost:8000`. On a phone in the same network, open `http://<the Mac's IP>:8000`. Over plain HTTP everything works except the offline copy and keeping the screen on.

There is no build step: edit a file in `public/` and reload. A new file there also goes in the list in `public/sw.js`; a test reminds you.

## Container

```sh
podman build --build-arg VERSION=0.1.0 -t simple-darts:0.1.0 .
podman run --rm -p 8080:8080 simple-darts:0.1.0
```

It's nginx as a normal user on port 8080, with no volumes, secrets or settings. With a read-only root filesystem it needs a writable `/tmp`, which Quadlet's `ReadOnly=true` provides.

`VERSION` names the offline copy on the phones. Change it on every release, or they keep the old version. If a proxy in front can cache assets, turn that off for this site.
