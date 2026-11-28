# Beyond the Classroom

A mobile-first student opportunity discovery web application and Progressive Web App (PWA) for University of Lagos students and beyond.

## Features

- **Animated Brand Intro (`/`)**: Cream canvas (`#F8F6ED`) with a 2-second graduation cap emblem animation, clickable tagline (`Discover opportunities. Build experience.`), and user-initiated voiceover audio (`GET /api/brand-audio` via Gemini TTS with browser fallback).
- **Light & Dark Mode**: Persistent theme toggle (Sun/Moon) across desktop header, mobile header, onboarding, and Preferences (`/settings`), with pre-hydration class initialization to prevent flash.
- **Discovery & Search (`/home`, `/opportunities`, `/opportunities/:slug`)**: Search, category tabs (Events, Volunteering, Internships, Scholarships, Competitions, Workshops), mode/topic/location filters, West Africa Time (WAT) deadlines, `.ics` calendar export, and local readiness checklists.
- **Bookmarks & Record-Driven Updates (`/saved`, `/notifications`)**: Local browser persistence with explicit "Saved is not Applied" status tracking and in-app deadline/new-listing updates.
- **Moderation & Submissions (`/submit`, `/admin`)**: Community submissions enter a pending review queue backed by `data/store.json`; protected Moderator Console verifies sources, edits listings, handles issue reports, and manages lifecycle statuses.
- **PWA Support**: Web App Manifest, custom app icons, offline status banner, and iOS/Chromium install prompts.

## Public Link & Deployment

### Option 1: Share Directly via Google AI Studio (Full-Stack + Voiceover + Moderation)
Click the **Share** button in Google AI Studio to make the live hosted full-stack app public at:
- `https://ais-pre-gey6g4qlqctkavlzcdlxus-942523287238.europe-west2.run.app`

This hosts both the React frontend and the Express backend (`server.ts`), keeping submissions, moderation, and Gemini voice audio active.

### Option 2: Push to GitHub & Deploy to Vercel
Because this sandbox does not include your GitHub or Vercel credentials, run the following commands from your local machine after downloading the project:

```bash
git init
git add .
git commit -m "Initial commit: Beyond the Classroom"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

Then import the repository in [Vercel](https://vercel.com/new) (`vercel.json` is preconfigured for Vite + SPA routing). Note that a static Vercel/GitHub Pages deployment serves the frontend in read-only sample showcase mode unless paired with a Node server running `server.ts`.

## Local Development

```bash
npm install
cp .env.example .env
npm run dev
```

- `GEMINI_API_KEY`: Optional server-side key for `/api/brand-audio` Gemini TTS synthesis.
- `ADMIN_PASSCODE`: Moderator console passcode (if omitted, first visitor to `/admin` can claim an initial passcode).

## Verification Commands

```bash
npm run lint
npm run build
npm test
```
