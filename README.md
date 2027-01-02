# Towerbound

A polished top-down 2D action climb that runs as a static site on GitHub Pages.

Play: https://tapo18.github.io/towerbound/

## Floor One

Begin in **Havenreach**, learn the first gate from **Warden Ysolde**, fight through the **Emerald Wilds**, and face the **Thornbound Guardian**.

- WASD / stick to move
- Mouse aim + click to strike (mobile action buttons)
- Space / Roll button to dodge
- Q Burst · E Salve · Esc pause

## Static hosting

No build step. Serve the repo root:

```bash
python3 -m http.server 8080
```

The previous monolithic WebGL build is kept under [`legacy/`](./legacy/).
