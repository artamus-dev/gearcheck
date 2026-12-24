<img src="web/public/icon.svg" width="64" height="64" alt="">

# gearcheck

See every camera, lens and accessory you own, what it cost and where it is stored. Plan a trip and get a packing list
drawn only from that gear, grouped by the place you fetch it from.

- **Overview:** total spend by category, brand and year, the next trip, and gear without a place.
- **Gear:** search, filter, sort, edit, import a CSV, and move many items to a place at once.
- **Places:** each storage spot has a three-letter code, such as `DRY` for the dry cabinet.
- **Trips:** four questions (activity, date and region, weather, load) make a packing list. Tick items off as you pack.

## Run it

With Docker:

```sh
cp .env.example .env   # add AI_API_KEY for model-made lists
docker compose up -d --build
```

Or with Node 24 or newer:

```sh
npm install
cp .env.example .env   # add AI_API_KEY for model-made lists
npm run build
npm start
```

Open <http://localhost:3000>. On a phone on the same Wi-Fi, use this computer's address, such as
`http://192.168.1.20:3000`.

**There is no login.** Anyone on your network can read and change the data, so do not expose the port to the internet.

For development, run `npm run dev:server` and `npm run dev:web` in two terminals, then open the address Vite prints.
`npm test` and `npm run typecheck` check the code.

## Data

Everything is in one SQLite file, `data/gearcheck.db`. Git ignores it. To back it up, stop the server and copy the file.

With Docker the file is in the `data` volume instead, separate from the `data/` folder. `docker compose down` keeps it;
`docker compose down -v` deletes it. To back it up:

```sh
docker compose stop
docker compose cp gearcheck:/app/data ./backup
docker compose start
```

CSV columns: `name,brand,category,purchase_price,purchase_date,serial_number,condition,notes`. Dates are `YYYY-MM-DD`.
Importing the same file twice adds nothing.

## Packing lists

Lists come from any OpenAI-compatible Chat Completions endpoint, set in `.env`. The default is Vultr Serverless
Inference with `glm-5.3-flash`. It receives your trip answers and each item's name, brand, category, condition (when
fair or poor) and notes. It does not receive prices, dates, serial numbers or places.

Suggestions that are not in the inventory are dropped. If the model is not set up or fails, built-in rules make the
list. Either way the app checks that lenses fit the cameras on the list and that a card and spare battery are there.
Mounts and models are read from item names, so keep words like `Sony E`, `EF-M` or `a6700` in them.

Weather is a general assumption by region and month, not a forecast. You can change it in the wizard.
