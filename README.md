<img src="web/public/icon.svg" width="64" height="64" alt="">

# gearcheck

See every camera, lens and accessory you own, what it cost and where it is stored. Plan a trip and get a packing list
drawn only from that gear, grouped by the place you fetch it from.

- **Overview:** total spend by category, brand and year, the next trip, and gear without a place. **Export stats** saves
  the totals by category, brand, year and place as a CSV, amounts included even when they are hidden on screen.
- **Gear:** search, filter, sort, edit, import a CSV, and move many items to a place at once. Add your own brands and
  categories from the lists in the edit form.
- **Hide or retire:** hide what you own but do not look for, such as a cabinet or a bag. It leaves the gear list and needs
  no place, and trips can still use it. Retire what you sold, lost or broke. It leaves its place, the cameras page and
  upcoming trips. Both still count in what you spent. The **Status** filter shows them again.
- **Cameras:** age, price, condition and what is stored with each camera. Type in the shutter count now and then to see
  shots a month, and how far the shutter is through its rating.
- **Stored with a camera:** a card, battery or one lens can live with a camera instead of in a place of its own. It moves
  when the camera moves. A camera that already has a lens cannot take another.
- **Last known location:** open an item to see where it was last, and every move before that. The app logs changes of
  place, packing for a trip and coming back. **I just saw it there** confirms an item is still in its place. After a trip,
  mark items as back: what stays on that list is what to look for.
- **Places:** each storage spot has a three-letter code, such as `DRY` for the dry cabinet, and a color.
- **Charging cables:** set the kind of cable an item needs, such as USB-C. A packing list then shows which cables to
  bring and what each one charges, with the model's advice on how many.
- **Wishlist:** gear you want, with a price and a target date. It works out what to put aside each month so the money is
  there before the target month starts. Log what you save; a missed month raises the next ones. **I bought it** moves the
  item to your gear.
- **Weight and protection:** record what an item weighs and how much water it withstands, with its IP rating and depth.
  Items with both are marked **Verified**. Type 0 g for things too light to matter, such as filters and straps.
- **AI agent:** let your own agent pack for you, within a weight limit. See [Use it from an AI agent](#use-it-from-an-ai-agent).
- **Trips:** four questions (activity, date and region, weather, load) make a packing list. Tick items off as you pack.

## Run it

With Docker:

```sh
cp .env.example .env   # add AI_API_KEY for model-made lists
docker compose up -d --build
```

Or with Node 24 or newer:

```sh
npm ci
cp .env.example .env   # add AI_API_KEY for model-made lists
npm run build
npm start
```

Open <http://localhost:3000>. On a phone on the same Wi-Fi, use this computer's address, such as
`http://192.168.1.20:3000`.

**There is no login.** Anyone on your network can read and change the data, so do not expose the port to the internet.

For development, run `npm run dev:server` and `npm run dev:web` in two terminals, then open the address Vite prints.
`npm test` and `npm run typecheck` check the code.

## Demo

`npm run build:demo` makes a version without a server, in `web/dist-demo`. The real server code runs inside the visitor's
browser, on SQLite for the web and made-up gear from `web/demo/seed.ts`. What a visitor changes stays in that browser tab, and
closing the tab deletes it. The demo has no language model and no MCP server.

Vercel builds it from `vercel.json`, with no settings or secrets to fill in. Any other host for static files works too, if it
answers unknown addresses with `index.html`.

## Use it from an AI agent

While gearcheck runs, it is also an MCP server at `http://localhost:3000/mcp`. To add it to Claude Code:

```sh
claude mcp add --transport http --scope user gearcheck http://localhost:3000/mcp
```

Then ask, for example: "I want to bring my camera gear to Thailand in October for 3 days, mainly for video. 10 kg carry-on
only, and the gear has its own 0.5 kg container."

| Tool             | What it does                                                                                        |
| ---------------- | --------------------------------------------------------------------------------------------------- |
| `list_gear`      | Lists what you own, with weight and protection                                                      |
| `check_kit`      | Adds up a kit against the limit, and finds gaps and what rain or water could harm                   |
| `save_trip`      | Saves a new trip with its packing list                                                              |
| `set_gear_specs` | Fills in weight and protection. It never replaces a weight from your own scale with a looked-up one |

The agent works out the weather. Everything you carry on counts toward the limit: the empty bag, the gear container, gear,
clothes and electronics. Clothes and toiletries are estimated at 1 kg plus 0.4 kg a day when hot, 0.6 kg when mild and 0.9 kg
when cold, for at most five days. Tell the agent if you know better.

The agent sees names, notes, condition, cables, weight and protection. It does not see prices, dates, serial numbers or
places, and it cannot delete, move or retire gear or change a trip that exists. gearcheck does not update a list your agent
made; **Make a new list** on the trip replaces it, after you confirm.

The address answers only to `localhost`, which keeps web pages and ordinary requests from other devices out. It is not a login:
a program on your network that fakes the address can still get in, as it can with the rest of the app.

Each tool call writes one line to the server log: the tool, whether it worked, how long it took and what the agent sent. With
Docker, read them with `docker compose logs gearcheck`.

`npm run test:agent` checks that an agent uses the tools as intended. It gives Claude Sonnet 5.6 real requests against a
throwaway server with made-up gear, three times each, and prints how often each rule held. It needs the `claude` command,
signed in, and it uses your Claude plan. Add a number for more or fewer rounds: `npm run test:agent -- 1`.

## Update dependencies

Nothing updates by itself. `package.json` names exact versions, `package-lock.json` fixes every sub-dependency with a
checksum, and the Docker image is pinned by digest. `.npmrc` stops packages from running code when they are installed, skips
versions younger than 7 days, and refuses anything that is not from the npm registry.

- Install with `npm ci`. It follows the lockfile and fails if something does not match.
- To update one package: `npm install NAME@VERSION -w server` (or `-w web`). Look over the `package-lock.json` diff, then
  run `npm audit signatures`, `npm test` and `npm run build`.
- Dependabot opens a pull request when an update or a security fix is out. Nothing changes until you merge it. Read the
  lockfile diff first.
- `npm audit` lists known problems. Look now and then, because pinned versions do not get fixes by themselves. If a fix is
  younger than 7 days and cannot wait, add `--min-release-age=0` to that one command.
- `npm run scan` checks the built Docker image for known problems with Grype, and lists what it finds with the version that
  fixes it. Run it now and then, also when nothing changed: new problems are found in old versions.
- To update the Docker image, run `docker buildx imagetools inspect node:24-alpine` and put the new version and digest in
  both `FROM` lines of the `Dockerfile`.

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
Inference with `deepseek-v4.1-flash-1214:free`. It receives your trip answers and each item's name, brand, category, condition (when
fair or poor), notes and charging cable. It does not receive prices, dates, serial numbers or places.

When your gear changes, an upcoming trip's list is updated the next time you open it. It keeps what you packed, added or
took off. Once you have started packing it asks first. Changes to prices, places and shutter counts do not count.

Suggestions that are not in the inventory are dropped. If the model is not set up or fails, built-in rules make the
list. Either way the app checks that lenses fit the cameras on the list and that a card and spare battery are there.
Mounts and models are read from item names, so keep words like `Sony E`, `EF-M` or `a6700` in them.

Weather is a general assumption by region and month, not a forecast. You can change it in the wizard.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Report security problems [in private](SECURITY.md).

## License

Copyright (C) 2026 Baldwin John Sumatra and contributors.

gearcheck is free software under the [GNU Affero General Public License, version 3](LICENSE). If you change it and let
others use it over a network, offer them your source code too: point the **Source code** link in `web/src/App.tsx` to it.
The fonts in `web/src/fonts` have [their own license](web/src/fonts/OFL.txt).
