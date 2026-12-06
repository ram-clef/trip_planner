# TrailMate Trip Planner (PWA)

## Deploy on GitHub Pages
1. Create a new repository, for example `trip-planner`.
2. Upload everything inside this folder to the repository root (keep `vendor/` and `icons/`).
3. Open Settings > Pages. Source: "Deploy from a branch", branch `main`, folder `/ (root)`.
4. Open `https://<username>.github.io/trip-planner/` after a minute or two.
5. Install: Android Chrome menu > "Install app"; iPhone Safari Share > "Add to Home Screen".

## Planning
The first screen asks for From, To, dates and who is travelling (Individual, Couple, Family, Friends, Others).
Groups get a list per person plus a shared list. Suggested lists are in `lists.js`.
Nothing is preset: each user enters their own places and dates. Light, Dark and Auto modes are in the Trip tab.

## New trip
Tap "+ New". You can carry over travellers and checklists (unticked) or start fresh.

## Themes
Snow, Hills, Beach, Forest, Desert and City. Artwork is in `scenes.js`, colours and styles in `styles.css`.

## Updating
After editing any file, change `VERSION` in `sw.js` (v5 -> v6), then reopen the app twice.

## Data
Stored in the browser's localStorage on each device. It does not sync. Use Trip > Export backup.

## Run locally
`python3 -m http.server` then open http://localhost:8000
