# SplitSmart

Three evaluation folders show how the expense tracker evolved. Start with the folder that matches the demonstration.

| Level | What to review | Entry point |
| --- | --- | --- |
| [c1](c1/) | HTML structure, CSS layout and navigation | [Static homepage](c1/index.html) |
| [c2](c2/) | Vanilla JavaScript, DOM events, localStorage and a separate Express API with Nodemon | [Homepage](c2/index.html) · [JavaScript](c2/js/) · [API](c2/server/) |
| [c3](c3/) | React, routing, authentication, MongoDB, group balances, analytics, UPI and QR invitations | [React source](c3/client/src/) · [API](c3/server/) · [Demo guide](c3/LEVEL-3.md) |

## C1 — Static design

Open `c1/index.html` in a browser. The earliest available revision (`359347a`) already included JavaScript. This static reconstruction keeps its HTML and CSS, removes scripts and event handlers, and disables form submission. Interactive controls are visual examples.

## C2 — JavaScript and Node.js

Open `c2/index.html` for the browser demo. It stores data in localStorage. The Express backend from `4c8e14d` runs separately and uses MongoDB. React code is grouped in C3.

For the API, create `c2/.env` using the variables below. Use a separate development database for each level and a different random JWT secret for each server.

```dotenv
PORT=5002
MONGODB_URI=mongodb://127.0.0.1:27017/splitsmart_c2
JWT_SECRET=replace_with_a_random_secret
```

From the repository root, run `npm --prefix c2 ci` and then `npm --prefix c2 run dev`. Nodemon restarts the API when the server code changes. Open http://localhost:5002/ to check the API.

## C3 — Current MERN app

Follow the [setup and evaluation guide](c3/LEVEL-3.md). Keep the private environment file in `c3/.env`. For local development the API uses port 5001 and Vite uses 5173.

```sh
cd c3
npm ci
npm --prefix client ci
npm start
```

In a second terminal from the repository root, run `npm --prefix c3 run client`. Open http://localhost:5173/.

## Existing checkouts and hosting

Keep local changes and secrets backed up before updating an older checkout. The React application previously in `SplitSmart/` now lives in `c3/` on this branch. Copy your private backend environment file into `c3/.env` locally. Never commit credentials.

For deployments tracking this layout, set the backend root to `c3` and the frontend root to `c3/client`. The historical phase branches retain their original paths.
