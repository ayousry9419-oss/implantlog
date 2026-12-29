# ImplantLog

PWA (Arabic) for tracking dental implant cases, using Palmer notation.

- `docs/` is the built site, served by GitHub Pages.
- `src/` is the source. Run `python3 build.py` after any change to rebuild `docs/`.
- `src/config.js` holds the Firebase web config. Empty: cases stay on the device, no login. Filled: the site asks for a login and syncs cases between the user's devices.
- `firestore.rules` must be pasted into Firestore > Rules: each account can reach only its own cases.
- Never commit JSON or CSV backups: they contain patient data.
