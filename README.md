# Smaran

Smaran is an Expo and React Native task app for organizing tasks by date and
time. It includes voice-based task entry, reminders, an Android home-screen
widget, and task wallpaper customization.

## Requirements

- Node.js compatible with the installed Expo SDK
- npm
- Android Studio/Xcode and their native toolchains to build and run a
  development build

## Getting started

Install the exact dependency versions from the lockfile:

```bash
npm ci
```

Start the Expo development server:

```bash
npm start
```

This app uses native modules for voice recognition, reminders, and the Android
widget. Expo Go does not include these project-specific native modules; create
and install a development build before testing those features:

```bash
npm run android
# or
npm run ios
```

After the development build is installed, run `npm start` and open the app in
that build. Rebuild after changing native dependencies or native app
configuration.

## Project structure

- `src/app/` — Expo Router screens and layouts
- `src/components/` — reusable UI components
- `src/hooks/` — task, voice, reminder, and wallpaper behavior
- `src/utils/` — date/time, color, and task parsing utilities
- `src/widget/` — Android widget UI and update handling
- `modules/` — local Expo native modules
- `assets/` — app icons, splash screen, and other images

## Checks

Run the linter and TypeScript check before submitting changes:

```bash
npm run lint
npx tsc --noEmit
```

## GitHub contribution notes

- Keep real credentials and machine-specific values out of the repository.
- If environment variables are introduced, document their names in
  `.env.example` and keep actual values in an ignored local `.env` file.
- Review `git status` before committing so that only intended source files and
  assets are included.
