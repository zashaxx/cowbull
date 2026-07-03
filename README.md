# Bulls & Cows Game

A production-ready Bulls and Cows number-guessing game built with **Next.js 16 (App Router)**, **TypeScript**, **Tailwind CSS**, and **Zustand**.

## Architecture

### Feature-First Structure

```
src/
├── app/                          # Next.js App Router
│   ├── api/game/                 # Server-side game validation
│   │   ├── new/route.ts          # Create new game (returns gameId)
│   │   └── guess/route.ts        # Score guess server-side (prevents cheating)
│   ├── game/                     # Game route
│   │   ├── page.tsx              # Main game page (RSC)
│   │   ├── error.tsx             # Error boundary
│   │   └── not-found.tsx         # Not found page
│   ├── settings/                 # Settings route (placeholder)
│   ├── layout.tsx                # Root layout (RSC)
│   ├── page.tsx                  # Root page (redirect to /game)
│   └── globals.css               # Global styles (Tailwind)
├── features/game/                # Game logic & state
│   ├── utils.ts                  # Pure utilities (generateSecret, scoreGuess)
│   ├── bot.ts                    # AI opponents (easy, medium, hard)
│   ├── store.ts                  # Zustand client state
│   └── GameClient.tsx            # Client-side game UI (use client)
├── hooks/
│   └── useAudio.ts               # Web Audio API for click/blip sounds
└── lib/
    └── serverGames.ts            # In-memory server game store
```

### Separation of Concerns

- **Logic:** Pure game rules in `src/features/game/utils.ts` and `src/features/game/bot.ts`
- **State:** Zustand store for client, in-memory store for server
- **Presentation:** React components with Framer Motion animations
- **API:** Server-side guess validation prevents tampering

### Performance

- **React Server Components:** Layout and page render on server
- **Client-only:** Interactive game component uses `'use client'`
- **Lazy loading:** GameClient loaded dynamically with `ssr: false`

## Design System

**Monochromatic Minimalism**

- Background: `#000000`, Foreground: `#ffffff`
- Subtle gray scale for borders and accents
- Framer Motion for smooth transitions
- Web Audio API for low-latency sound feedback

## Game Rules

- **Bull:** Correct digit in correct position
- **Cow:** Correct digit in wrong position

## Bot Difficulty

- **Easy:** Random guessing
- **Medium:** Constraint-based elimination
- **Hard:** Minimax algorithm (Knuth's variant)

## Running Locally

### Install

```bash
npm install --legacy-peer-deps
```

### Development

```bash
npm run dev
# Visit http://localhost:3000/game
```

### Production

```bash
npm run build
npm start
```

## Key Files

- Game logic: [src/features/game/utils.ts](src/features/game/utils.ts)
- Bot AI: [src/features/game/bot.ts](src/features/game/bot.ts)
- Client UI: [src/features/game/GameClient.tsx](src/features/game/GameClient.tsx)
- Server API: [src/app/api/game/](src/app/api/game/)
- State management: [src/features/game/store.ts](src/features/game/store.ts)
- Audio hook: [src/hooks/useAudio.ts](src/hooks/useAudio.ts)

## Notes

- **Peer deps:** `--legacy-peer-deps` required for framer-motion v10 + React 19
- **Server games:** Currently in-memory; use database for production
- **Audio:** Gracefully degrades if Web Audio API unavailable
- **Accessibility:** Semantic HTML, keyboard navigation, ARIA labels

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
