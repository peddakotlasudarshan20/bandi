# Bandi (బండి)

Bandi helps small vegetable farmers around Madanapalle share a lorry to market and split the hire by weight.

![The home page, with a 3D lorry loaded with crates](docs/home.png)

## The problem

A farmer with 800 kg of tomatoes cannot fill a 4-tonne lorry, but hiring one costs the same either way. The choice is
to pay the full hire or to sell close to home for whatever the local market pays. Nearby farmers are often going to the
same market on the same day and do not know about each other.

## What it does

- **Find a lorry.** See lorries that still have space, filter by town and market, and see your share of the hire before you join.
- **Arrange a lorry.** Agree the hire with a driver, add the lorry, and other farmers can join it.
- **See the load in 3D.** Every crate on the lorry stands for real weight in the database, coloured by farmer. Type a weight and your crates drop on.
- **Compare markets.** For eight markets, see what you keep after hire and commission, by road distance and the latest price.
- **Report prices.** Farmers add what they were paid. Each market shows the median of its latest day, so one wrong entry does not move it.
- **Check the rain** at the loading place and at the market on the day the lorry leaves.
- **Get emails.** Farmers hear when someone joins, leaves or cancels, and can reset a forgotten password.
- **Sign in** with a phone number, an email address or Google.
- **Admin page.** Block users, cancel trips, delete wrong prices, and read a log of everything that happened.
- **Keep numbers private.** Phone numbers are only sent to farmers on the same lorry.

| Joining a lorry | On a phone |
| --- | --- |
| ![A trip page with loads, shares and a join form](docs/trip.png) | ![The home page on a phone](docs/phone.png) |

![Eight markets ranked by what the farmer keeps](docs/compare.png)

![The admin page with counts and an activity log](docs/admin.png)

## Technologies

| Part | Used |
| --- | --- |
| Database | MongoDB with Mongoose |
| API | Node.js, Express 5, Zod for validation |
| Frontend | React 19, React Router, Vite, plain CSS |
| 3D | Three.js with React Three Fiber |
| Sign-in | bcrypt password hashes, a JWT in an httpOnly cookie, Google Identity Services |
| Email | Nodemailer over SMTP |
| Outside data | OSRM (road distance), Open-Meteo (rain). Neither needs a key |
| Tests | Node test runner with Supertest, Vitest |

## Architecture

![Browsers use a React app and an Express API on Vercel. The API stores data in MongoDB Atlas and calls Google, Gmail, OSRM and Open-Meteo](docs/architecture.svg)

What happens when a farmer joins a lorry:

```mermaid
sequenceDiagram
    actor Farmer
    participant React
    participant API as Express API
    participant DB as MongoDB
    participant Mail as Gmail
    Farmer->>React: Types a weight, presses Join
    React->>API: POST /api/trips/:id/loads
    API->>API: Checks the session and the input
    API->>DB: Add the load only if it still fits
    DB-->>API: Updated trip, or nothing if full
    API->>DB: Save an activity log entry
    API->>Mail: Email both farmers
    API-->>React: Trip with new shares
    React-->>Farmer: Crates drop onto the lorry
```

```
client/src/pages        one file per page
client/src/components   shared parts; the 3D lorry is in components/lorry
client/src/lib          API calls, form state, formatting, take-home calculation
server/src/routes       endpoints and the Zod schemas that check input
server/src/services     prices, distances, weather, and what each viewer may see of a trip
server/src/models       Mongoose models
api/index.js            runs the same Express app as a Vercel function
```

Decisions worth knowing about:

- **Two farmers cannot book the same space.** The check for space and the booking are one atomic MongoDB update (`routes/trips.js`). A test sends ten bookings at once.
- **Shares always add up to the hire.** `lib/money.js` hands leftover rupees to the loads that lost most in rounding. The browser preview imports the same function.
- **Days are Indian days.** Servers run in UTC, so `lib/dates.js` works out "today" in Asia/Kolkata.
- **The admin role is checked on the server** on every request, by reading the user from the database. Blocking someone ends their session at once.
- **Google accounts link only to proved email addresses**, so nobody can register with another person's address and wait for them.
- **An email that fails never undoes a booking.** The admin sees it in the activity log.
- **Outside services can fail.** Without OSRM, distances are estimated and labelled. Without Open-Meteo, the rain box is hidden.

### API

| Method and path | What it does |
| --- | --- |
| `POST /api/auth/register`, `/login`, `/google`, `/logout`, `GET /api/auth/me` | Accounts and session |
| `POST /api/auth/forgot-password`, `/reset-password` | Reset link, works once within 30 minutes |
| `GET /api/trips?from=&market=&mine=1` | Open lorries, or your own |
| `POST /api/trips` | Arrange a lorry |
| `GET /api/trips/:id`, `GET /api/trips/:id/rain` | One trip, and its forecast |
| `POST /api/trips/:id/loads`, `DELETE /api/trips/:id/loads/mine` | Join or leave |
| `POST /api/trips/:id/cancel` | Cancel (only the farmer who arranged it) |
| `GET /api/compare?from=&crop=` | Distance and price for every market |
| `GET /api/prices?crop=`, `POST /api/prices` | Price board, and add a price |
| `GET /api/places` | Towns, markets and crops |
| `GET /api/admin/overview`, `/users`, `/trips`, `/prices`, `/logs` | Admin lists |
| `PATCH /api/admin/users/:id`, `POST /api/admin/trips/:id/cancel`, `DELETE /api/admin/prices/:id` | Admin actions |

## Set up

You need Node.js 22 or newer and MongoDB, either local or a free Atlas cluster.

On Windows, double-click `start-windows.bat`. It does every step below. Or, in a terminal:

```bash
npm install
npm run setup    # asks for your private settings and saves them in .env
npm run admin    # creates the admin account
```

`npm run setup` needs only the MongoDB connection string. The rest is optional:

- **Email:** a Gmail address and an [app password](https://myaccount.google.com/apppasswords), which needs 2-Step Verification.
- **Continue with Google:** already set for this site. To host your own copy, replace `GOOGLE_CLIENT_ID` in `.env` with a client ID from [Google Cloud](https://console.cloud.google.com/auth/clients). Choose "Web application" and add
  `http://localhost`, `http://localhost:3000` and your live address as authorized JavaScript origins.

There is no default admin password. `npm run admin` asks for one and stores only its hash.

## Run

```bash
npm run seed     # optional: adds sample farmers, lorries and prices, all labelled "Sample"
npm run dev      # opens on http://localhost:3000
```

For production, `npm run build` and then `npm start` serve everything on port 5000. To deploy on Vercel, import the
repository and import your `.env` file under Environment Variables. `vercel.json` does the rest.

## Tests

```bash
npm test         # needs MongoDB on localhost:27017, or set TEST_MONGODB_URI
```

The same tests run on GitHub for every pull request. There are 39: 31 for the API and its calculations, run against a real MongoDB database that is deleted afterwards,
and 8 for the browser code. The main workflows (register, arrange, join, leave, add a price) were also checked in Chrome
at desktop and phone sizes.

Bugs found while testing:

- The site crashed on newer Chrome versions, where `window.scrollTo` returns a promise that React took for an effect clean-up.
- The lorry had no shadow and was too small in wide spaces. The camera now adjusts to the shape of its box.

## AI development experience

This section is not written yet.

## Known limitations

- Prices come only from farmers. There is no feed from the market yards yet.
- Towns, markets and crops are a fixed list in `server/src/data/places.js`.
- Phone numbers are not verified by SMS.
- The site is in English only. Telugu and Kannada would matter most to its users.
- Hire per km and commission start at example values. The farmer has to enter the real ones.
- Farmers settle the hire between themselves. Bandi does not take payments.
- Attempt limits on sign-in are kept in memory, so on Vercel they apply per server instance.
