# Checkmate — Chess game

A responsive chess website for GitHub Pages. It includes:
- **Play Chess:** two people take turns on one device.
- **Play Multiplayer:** online rooms with a six-character code (Firebase setup required).
- **Tutorial:** six beginner-friendly lessons.
- Legal move highlighting, check/checkmate/stalemate detection, pawn promotion, move history, board flip, undo in local games, and simple move animations.

## Put it on GitHub

1. Download and unzip this project.
2. Open your GitHub repository.
3. Upload `index.html`, `style.css`, `app.js`, and `README.md` to the repository's root.
4. To publish: open **Settings → Pages**, choose **Deploy from a branch**, select `main` and `/ (root)`, then save.
5. Open the Pages URL GitHub gives you.

The game uses chess.js from a CDN for complete chess rules. An internet connection is needed to load it.

## Enable online multiplayer (Firebase)

Online multiplayer needs a Firebase Realtime Database. The local two-player game and tutorial work without this setup.

1. Create a project at https://console.firebase.google.com/.
2. Add a **Web app** to the project and copy its Firebase config.
3. Create a **Realtime Database** (choose a region).
4. In Realtime Database → Rules, use the following starter rules while testing:

```json
{
  "rules": {
    "rooms": {
      "$room": {
        ".read": true,
        ".write": true
      }
    }
  }
}
```

**Important:** these open rules are for a quick demo only. Anyone who knows a room code can read or change its game. Before sharing publicly, add Firebase Authentication and restrictive database rules.

5. Copy `firebase-config.example.js` to a new file named `firebase-config.js`.
6. Replace the placeholder values with your Firebase web app config, including `databaseURL`.
7. Upload `firebase-config.js` to your GitHub repository root and redeploy Pages.

Create a room to play White and share the code. Your friend enters the code to join as Black. Both players need the published website open. Never commit private service-account credentials; the browser config shown here is a public web-app config, not a server secret.

## Notes

- Multiplayer uses Firebase Realtime Database and is not enabled until configured.
- Online games disable undo to prevent the two clients from getting out of sync.
- The app currently assigns White to the room creator and Black to the person joining.
- This is a lightweight starter project, not a tournament anti-cheat platform.
