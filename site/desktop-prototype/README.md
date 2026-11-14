# Gamer Profile desktop prototype

Open `/desktop-prototype/` on the existing local collection server.

- WinBox 0.2.82 provides draggable/resizable windows and native window controls.
- Desktop, Start/search, Mail, Games folder, replay/continue selection and launch-preview flow work independently of the production game collection.
- Initial sample progress has Circuit Link and The Tower played. The remaining games can be completed through launch-preview buttons. Replays retain sequence position and consume only in-memory prototype allowances. Reset restores the sample. No production or localStorage score keys are read or written.
- The first mail opens a folder directly, without downloads or executables. Help and the detail pane explain replay availability.
- This is a local visual reference, not an integration or public deployment. Windows wallpaper is copied from the local Windows installation; rights remain with Microsoft. WinBox's Apache-2.0 license is retained in vendor/LICENSE.winbox.txt. App icons are authored SVG.
