# Tiny Call Sheet (Angular + localStorage)

A lightweight, mobile-first film production call sheet app built with **Angular 19**, **localStorage**, and **URL-based sharing**—no backend or sign-in required.

## Features
- **No sign-in & browser persistence**: Automatically saves your call sheet in `localStorage`.
- **Shoot Day Setup**: Set project title, shoot date, location, and general crew call time.
- **Scenes & Cast**: Add scenes (number, description, time) and cast (name, character, call time).
- **Chronological Schedule**: Merges General Crew Call, Cast Calls, and Scenes in strict 24-hour time order, with `All` / `Scenes` / `Cast` filter pills.
- **Shareable Phone Link**: Encodes the call sheet into `?d=<data>&view=sheet` so anyone can open it on their phone without a backend or login.
- **Quick Paste Helper**: Paste plain-text lines (e.g., `07:30 Maya Lin (Det. Sato)` or `08:30 - Scene 1A: Diner exterior`) to auto-populate the sheet client-side.
- **Download `.txt` & Print / PDF**: Export a formatted `.txt` file or print/save as PDF with a dedicated `@media print` stylesheet.

## Local Development

```powershell
cd frontend
npm install
npm start
```
Open `http://localhost:4200`.

## Build & Tests

```powershell
cd frontend
npm run build
npm test -- --watch=false --browsers=ChromeHeadless
```

## Deployment
Deploy the static `frontend/dist/frontend/browser` output to **Vercel**, **Netlify**, or **GitHub Pages** with zero server configuration.
