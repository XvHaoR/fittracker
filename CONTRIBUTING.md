# Contributing

Thanks for your interest in contributing to FitTracker.

This project is currently maintained as a local-first AI fitness app experiment built with Expo, React Native, TypeScript, and SQLite. Contributions are welcome, especially around reliability, data modeling, UI consistency, and AI workflow quality.

## Development Setup

### Requirements

- Node.js 20+
- npm
- Android Studio / Android SDK for Android testing

### Install

```bash
npm install
```

### Start Development Server

```bash
npm run start
```

### Run On Android

```bash
npx expo run:android
```

### Type Check

```bash
npx tsc --noEmit
```

## Project Structure

- `app/`: Expo Router screens and navigation
- `src/database/`: SQLite schema and service layer
- `src/features/`: feature-oriented domain modules
- `src/shared/`: shared components, hooks, constants, types, and utilities
- `docs/`: product and schema notes

## Contribution Guidelines

### Before You Start

- open an issue or discussion first for larger changes
- keep changes scoped and easy to review
- prefer incremental improvements over broad refactors unless clearly justified

### Code Style

- use TypeScript
- keep feature logic close to the relevant domain module
- prefer local-first behavior and avoid introducing unnecessary backend assumptions
- keep AI outputs structured and validate them before persisting
- avoid committing build artifacts, local keys, or generated native output unless explicitly required

### UI Changes

- preserve the existing navigation and screen structure unless the change is intentional
- prefer practical UX improvements over decorative changes
- keep mobile ergonomics in mind for data-entry-heavy flows

### Data Layer Changes

- make schema and service changes carefully
- avoid destructive changes that break existing local data without a migration path
- keep service APIs explicit and easy to reason about

### Pull Requests

Please include:

- a short summary of what changed
- the reason for the change
- any screenshots for UI changes
- notes about testing performed
- any migration or compatibility concerns

## Good First Contribution Areas

- form validation improvements
- AI request diagnostics and error handling
- plan normalization and fallback behavior
- nutrition recognition confirmation UX
- running session reliability and map rendering
- documentation and developer onboarding

## Notes

- API keys should never be committed
- local storage and secure storage behavior should remain transparent
- if a feature depends on a third-party AI provider, document the dependency clearly
