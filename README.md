# Mariana Photographer

Mariana Photographer is the website of a portrait and event photographer, with a private dashboard for running her business. Clients can view her work, book a date, accept quotes and receive their photos, while she manages everything from her phone or computer.

Built with vanilla HTML, CSS and JavaScript, with no front-end framework or build step. It runs on Cloudflare Workers, with D1 for data and R2 for photos.

![Home page with a spinning camera](docs/home.jpg)

| Dashboard | Booking page |
| --- | --- |
| ![Dashboard home](docs/dashboard.jpg) | ![Online booking](docs/booking.jpg) |

The public site is available in Spanish and English; the dashboard is in Spanish. All photos, names and prices in the screenshots are samples.

## Features

**Public site**
- Home page with a camera that spins as you scroll while the photos spread around it
- Collections grouped by category or date, with a full-screen viewer
- Online booking that only offers free days and times
- Private quote links that clients can accept from their phone
- Spanish and English versions, with a language switch
- Legal pages (privacy notice, terms) written and published from the dashboard
- Private delivery links with original-quality downloads, optional password and expiry date

**Dashboard** (`/apanel`)
- Booking calendar with payments, balances and overlap warnings
- Clients with booking, payment and message history
- Photo release per client: photos of anyone who has not given permission cannot be used on the site
- Editable message templates for WhatsApp and email
- Reminders with web push notifications
- Packages, quotes, expenses and monthly profit
- Photo library and editors for the home page, collections, categories, services, English translations and legal pages

## Requirements

- [Node.js](https://nodejs.org) 22 or later
- A [Cloudflare](https://dash.cloudflare.com) account with R2 enabled

## Run locally

```bash
npm install
```

Copy `.dev.vars.example` to `.dev.vars`, set a local password in it, then start the server:

```bash
npm run dev
```

Open `http://localhost:8787` for the site and `http://localhost:8787/apanel` for the dashboard. Local data stays on your computer, in `.wrangler/`.

## Deploy

```bash
npm install
npx wrangler login
npm run deploy
npm run password
```

`npm run deploy` deploys the Worker and creates the D1 database and R2 bucket the first time. `npm run password` asks for the dashboard password and stores it as a Cloudflare secret. Never commit the password.

A step-by-step guide in Spanish is in [`LEEME.txt`](LEEME.txt).

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the project locally |
| `npm run deploy` | Deploys to Cloudflare |
| `npm run password` | Sets the dashboard password |

## Project structure

```
src/
  index.js        Worker: routes, sessions, uploads, deliveries and scheduled reminders
  nucleo.js       Business rules, with no Cloudflare-specific code
  push.js         Encrypted web push notifications
  semilla.js      Initial content
publico/
  index.html, colecciones.html, reservar.html, legal.html    Public site
  cotizacion.html, entrega.html                  Private client links
  apanel.html                                    Dashboard
  css/  js/  fonts/  img/
  js/idioma.js                                   English text and language switch
wrangler.jsonc    Cloudflare configuration
```

## Roadmap

- Contracts with online signature
- Online deposit payments
