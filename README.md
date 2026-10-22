# DirectorDash

[![CI](https://github.com/ifaizanrathore/directordash/actions/workflows/ci.yml/badge.svg)](https://github.com/ifaizanrathore/directordash/actions/workflows/ci.yml)

A lightweight team accountability dashboard for a company's directors. Each director has a daily task target. When a director hits their target, a shared progress bar fills up, and when everyone is on target the team earns the day's win.

**Live demo:** https://directordash.vercel.app

## How it works

1. Each director adds their tasks for the day, optionally with a recurrence (daily, weekdays or weekly).
2. Completing tasks moves a director toward their daily target (3 by default).
3. The shared bar runs from 0 to 10. Each director who reaches their target fills an equal share (10 ÷ number of directors).
4. When the bar reaches 10, the day is recorded as a team win and everyone's streak goes up.

## Features

- Per-director task lists with due dates and quick recurrence presets
- Shared team progress bar and daily achievement tracking
- Team status: who's on target and who's lagging
- Peer nudges (one per person per day) to encourage teammates who are behind
- A motivational quote when you open the app while behind on your target
- Quick tools to seed sample tasks or clear today's tasks for demos
- No backend: everything is saved in the browser's `localStorage`

## Tech stack

- [Next.js 15](https://nextjs.org) (App Router) and React 19
- [Tailwind CSS v4](https://tailwindcss.com)
- Deployed on [Vercel](https://vercel.com)

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Project structure

```
src/app/
├── page.tsx                         # renders the dashboard
└── components/
    ├── DirectorDashWrapper.tsx      # client-only wrapper
    └── DirectorDash.jsx             # the dashboard: state, tasks, team bar, nudges
```

This is a deliberately lean MVP: one component, no backend. Natural next steps would be a database with user accounts and a real recurrence engine.

## License

Released under the [MIT License](LICENSE).
