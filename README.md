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
Inference with `deepseek-v4.1-flash-1214:free`. It receives your trip answers and each item's name, brand, category, condition (when
fair or poor), notes and charging cable. It does not receive prices, dates, serial numbers or places.

When your gear changes, an upcoming trip's list is updated the next time you open it. It keeps what you packed, added or
took off. Once you have started packing it asks first. Changes to prices, places and shutter counts do not count.

Suggestions that are not in the inventory are dropped. If the model is not set up or fails, built-in rules make the
list. Either way the app checks that lenses fit the cameras on the list and that a card and spare battery are there.
Mounts and models are read from item names, so keep words like `Sony E`, `EF-M` or `a6700` in them.

Weather is a general assumption by region and month, not a forecast. You can change it in the wizard.
