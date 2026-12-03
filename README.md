# Checkmate — Chess

A small browser chess game with local two-player play, a tutorial, and optional online rooms.

## Play locally

Open the GitHub Pages site and choose **Play Chess**. If the board does not load, reload while online so the chess rules library can load from cdnjs.

## Set up online multiplayer (one-time)

Online rooms use Firebase Realtime Database. Each player opens the published site; one creates a room and shares the six-character code, and the other joins with that code.

1. Create a Firebase project at [Firebase Console](https://console.firebase.google.com/).
2. Add a **Web app** to the project and copy its Firebase config into `firebase-config.js` at the repository root. Start from `firebase-config.example.js`. Do not commit credentials you consider secret; Firebase web app config is public, so protect the database with rules.
3. In Firebase Console, create a **Realtime Database**. Copy its database URL into `databaseURL` in the config.
4. In Realtime Database → **Rules**, for a quick public demo you can use the following rules. Anyone can read and write room data, so do not use these rules for private or production play; the app currently has no user authentication or per-player authorization.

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

5. Commit `firebase-config.js` to the site repository, wait for GitHub Pages to redeploy, then open the site in two browser windows. Create a room in one window and join it from the other.

If online play reports that it is not configured, confirm `firebase-config.js` exists at the repository root, its values are correct, and Firebase Realtime Database is enabled. If writes are denied, review the database rules. Firebase web config and unrestricted demo rules are not suitable for sensitive data.
