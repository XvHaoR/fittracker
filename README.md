# FitTracker

FitTracker is a local-first AI fitness app built with Expo, React Native, TypeScript, and SQLite.

This project is designed around a practical fitness data loop instead of a content or subscription model:

1. generate a structured training plan
2. log workout, meal, hydration, and running data locally
3. feed real user completion data back into the next planning cycle

From a technical perspective, the project combines Expo Router navigation, SQLite-backed local persistence, secure local API key storage, multimodal AI calls for food analysis, and GPS-based running records in a single mobile app codebase.

## Core Capabilities

- AI workout planning with daily exercise-level detail
- configurable 7 / 14 / 28 day plan generation
- per-exercise workout logging with sets, reps, weight, and notes
- meal logging through manual entry, camera capture, and photo library recognition
- running session tracking with elapsed time, distance, pace, and route-point storage
- body baseline, goals, hydration, and summary settings
- local-first storage with `expo-sqlite`
- secure provider configuration and API key storage with `expo-secure-store`

## Technical Highlights

- **Local-first architecture**: core records live on-device in SQLite instead of requiring a backend.
- **AI as a planning layer, not a source of truth**: accepted user logs remain the durable source of truth; AI outputs are suggestions or generated plan artifacts.
- **Structured storage for AI outputs**: plan versions and adjustment history are persisted for traceability.
- **Expo-native hybrid workflow**: the project uses Expo modules and Router, while still supporting native Android builds when needed.
- **Feature-oriented code organization**: route screens, data services, shared utilities, and domain features are clearly separated.

## Stack

- Expo 55
- React Native 0.83
- React 19
- Expo Router
- TypeScript
- Expo SQLite
- Expo Secure Store
- Expo Location
- Expo Image Picker

## Architecture Overview

### App Layer

The `app/` directory contains Expo Router screens and navigation layout.

- `app/(tabs)/` contains the primary tab-based experience
- `app/logs/` contains log-specific detail pages
- `app/profile/` contains user profile and goal flows
- `app/settings/` contains AI and app-level settings
- `app/run/` contains active running session flows

### Data Layer

The `src/database/` directory owns persistence and service access.

- [`schema.ts`](./src/database/schema.ts) defines the SQLite schema
- `services/` provides table-specific service classes
- `services/index.ts` exposes the service container used by screens and features

Important persisted domains:

- user profile
- goal profile
- body baseline and measurements
- workout plans and day plans
- workout completions and exercises performed
- food entries and food photo analyses
- run sessions and route points
- AI plan versions and adjustment events

### Feature Layer

The `src/features/` directory contains domain-oriented modules such as:

- AI
- food
- home
- plan
- running
- settings
- water
- weight
- workouts

### Shared Layer

The `src/shared/` directory contains:

- reusable UI components
- constants
- hooks
- utility helpers
- database type definitions

## Repository Layout

```text
app/                    Expo Router screens
assets/                 app icons and splash assets
docs/                   product and schema design notes
src/database/           SQLite schema and service layer
src/features/           feature-oriented modules
src/shared/             shared UI, hooks, types, and utils
app.json                Expo app config
eas.json                EAS build config
package.json            scripts and dependencies
```

## Current Feature Status

### Training

- current plan view
- upcoming day list
- day detail modal
- exercise-level completion logging
- local starter-plan fallback when AI generation fails

### Nutrition

- meal timeline
- macro summary
- manual meal entry
- AI image-based meal recognition
- camera and photo library support

### Running

- run dashboard
- GPS-based run tracking
- elapsed time, distance, and pace calculations
- route-point persistence for later map rendering
- Baidu Map integration hooks reserved in settings and running modules

### Profile and Settings

- body baseline entry
- goal settings
- AI provider settings
- app-level settings screens

## Getting Started

### Prerequisites

- Node.js 20 or newer
- npm
- Android Studio / Android SDK for Android builds
- a physical Android device or emulator for local testing

### Install Dependencies

```bash
npm install
```

The repository includes `.npmrc` with `legacy-peer-deps=true` to reduce dependency resolution issues with local installs.

### Start Expo Development Server

```bash
npm run start
```

### Run On Android

```bash
npx expo run:android
```

### Build A Release APK Locally

```bash
cd android
./gradlew assembleRelease
```

On Windows:

```powershell
cd android
.\gradlew.bat assembleRelease
```

## Scripts

Defined in [`package.json`](./package.json):

```bash
npm run start
npm run android
npm run ios
npm run web
```

## AI Integration

The app uses OpenAI-compatible `chat/completions` style APIs through configurable provider settings.

Current provider presets:

- Kimi
- MiMo
- MiniMax

AI is currently used for:

- plan generation
- meal image analysis

### Storage Model

- API keys are stored locally with `expo-secure-store`
- provider settings are stored locally
- accepted AI plan outputs can be versioned into SQLite
- final user-confirmed data remains the source of truth

### Important Note

The repository does **not** include any API key, cloud backend, or remote sync service.

## Native Folder Strategy

This repository is currently structured as an Expo-first project. Native folders can be generated and used locally, but they are not intended to be the primary committed source of truth for open-source collaboration.

If you clone the repository without native folders, you can still work with it through the Expo workflow and regenerate native output when needed.

## Documentation

Design notes included in the repository:

- [App Navigation V2](./docs/app-navigation-v2.md)
- [Database Schema V2](./docs/database-schema-v2.md)
- [Contributing](./CONTRIBUTING.md)

## Development Notes

- data persistence is intentionally local-first
- the app is optimized for iterative product and architecture exploration
- AI-generated plans are normalized before being saved into the local database
- image recognition output is confirmed by the user before being treated as final nutrition data

## Known Limitations

- AI quality depends on third-party provider latency and model quality
- no cloud sync is implemented
- iOS has not been the primary target so far
- running background behavior still depends on platform constraints and can be improved further
- food recognition is intentionally conservative and may still require manual correction

## Roadmap

- stronger AI adjustment logic based on completion history
- clearer plan history and weekly summary review
- better map visualization for running routes
- more robust nutrition parsing and confirmation UX
- improved validation and diagnostics for AI connection testing

## License

MIT. See [LICENSE](./LICENSE).
