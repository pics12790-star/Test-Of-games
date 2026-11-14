# FPS trial working rules

This folder is the small Gamer Profile adaptation of CORO SOLTO, not the upstream site.
The user's instructions in the current conversation take precedence over upstream defaults.

- Keep the runtime vanilla JavaScript with vendored Three.js and no CDN dependencies.
- Keep one Piscina arena, team deathmatch, the selected weapon catalog, and the shared Trapfunk body.
- Keep allies blue and enemies red; preserve natural face and hand textures.
- Weapon, hand, recoil, animation and HUD changes form one system: edit them sequentially.
- Make targeted changes to game.js rather than replacing the engine.
- Preserve source/asset notices and keep secrets out of the repository.
- Run npm run check and npm run build for changes to the retained runtime.
- Inspect actual browser screenshots for visible changes; report what was verified.
- Before claiming a substantial gameplay/visual change is finished, use an independent reviewer
  with clean context. Only one agent should operate a browser at a time.
- server.py and tools/build.mjs preserve content-based module cache revisions.
