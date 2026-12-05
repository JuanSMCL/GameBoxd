# Frontend

GameBoxd SPA in HTML5 + TypeScript, with no framework, using Vite as the development
server and bundler.

## Getting started (local)

```bash
cd frontend
npm install
npm run dev               # http://localhost:5173
```

The API Gateway (3000) and, behind it, both microservices must be running.
In development, Vite forwards `/api/*` to the Gateway (see `vite.config.ts`), so the
frontend never hard-codes the backend host.

| Script | What it does |
|---|---|
| `npm run dev` | Development server with hot reload |
| `npm run typecheck` | Checks types |
| `npm run build` | Checks types and builds the production version into `dist/` |
| `npm run preview` | Serves `dist/` to try the production build |

## Structure

```
index.html               single page; everything is rendered inside #app
src/
├── main.ts              header, route registration and start-up
├── router.ts            hash router (#/library, #/game/1942) with protected routes
├── auth.ts              token in localStorage and current user
├── types.ts             types for the API responses
├── dom.ts               h() to create elements safely, debounce, dates
├── styles.css           dark theme (variables in :root)
├── api/
│   ├── client.ts        fetch + token + errors (ApiError) + expired session
│   └── endpoints.ts     one function per Gateway endpoint
├── components/          reusable pieces
│   ├── gameCard.ts      cover, card and game grid
│   ├── rating.ts        stars and score picker (0.5 to 5)
│   ├── status.ts        library statuses (labels and picker)
│   └── feedback.ts      loading, errors, toasts and empty states
└── views/               one function per screen
    ├── auth.ts          #/login and #/register
    ├── home.ts          #/          overview, playing now, popular
    ├── search.ts        #/search    IGDB search
    ├── gameDetail.ts    #/game/:igdbId  details, library, rating, reviews
    ├── library.ts       #/library   filters, status, favourite, remove
    ├── reviews.ts       #/reviews   my ratings
    └── stats.ts         #/stats     statistics with CSS bar charts
```

## Design decisions

- **No framework**: views are functions that receive a container and fill it.
- **Hash router**: needs no server configuration and every screen has its own URL.
- **Security (XSS)**: API data is always inserted as text (`h()` / `textContent`),
  never with `innerHTML`. A review containing `<script>` is shown as plain text.
- **Errors**: the Gateway always returns `{ error: { code, message, details } }`;
  `ApiError` converts it and `errorBox()` displays it (including invalid fields, if any).
- **Expired session**: on a 401 while logged in, the token is cleared and the user is sent back to the login page.
- **Adding and rating from search**: the client sends `igdb_id` and the Gateway imports the game.
