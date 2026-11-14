# Circuit Link source record

- Original game: Re-Wire, Jan Mankopf, js13kGames 2018.
- Repository: https://github.com/jmankopf/js13k-rewire
- Branch at download: master.
- Commit: 301ddc7cf865d324b13e23e837274452e4de8a14.
- Downloaded: 27 October 2026 (Asia/Calcutta).
- License: MIT; the original LICENSE is retained without changes.

Bootstrap changes:

- Local project and title renamed to Circuit Link (`circuit-link`).
- Replaced the older build/minification dependency chain with TypeScript 5.9.3 and Node's built-in local server.
- Added `dev`, `typecheck`, and `build` commands; retained uppercase command aliases.
- Corrected the extension on the utils reference and an unmatched closing canvas tag in the original HTML.
- Namespaced and validated saved level progress for this game's future shared origin.
- Scaled the original 1280 x 720 board to fit smaller desktop preview panes, with matching mouse coordinates.

The original puzzles, cable rules, generated artwork, and tutorial remain the baseline for the next design pass.
