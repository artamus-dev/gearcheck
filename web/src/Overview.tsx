import { ArrowRightIcon, DownloadSimpleIcon, PlusIcon } from '@phosphor-icons/react';
import { useState } from 'react';
import { Link } from 'react-router';
import { hasShutter } from '../../server/src/kit.ts';
import { CATEGORIES, categoryLabel, inUse, isOwned, needsPlace } from '../../server/src/lists.ts';
import { isOut, lastKnownByItem } from '../../server/src/movements.ts';
import { statsCsv } from '../../server/src/stats.ts';
import {
  useGear,
  useMovements,
  usePlaces,
  useReadings,
  useTrips,
  type Gear,
  type Place,
  type Trip,
} from './api.ts';
import {
  age,
  count,
  isOver,
  longDate,
  number,
  pesos,
  shortDate,
  sum,
  today,
  weatherText,
} from './format.ts';
import { groupByPlace } from './places.ts';
import {
  HideAmounts,
  ImportCsv,
  Loading,
  Money,
  PageHead,
  PlaceShares,
  PlaceTag,
  Plate,
  Problem,
  Stored,
  ThemeButton,
  useShared,
} from './ui.tsx';

export function Overview() {
  const gear = useGear();
  const places = usePlaces();
  const trips = useTrips();
  const error = gear.error ?? places.error ?? trips.error;

  const page = () => {
    if (error)
      return (
        <Problem error={error} retry={() => [gear, places, trips].forEach((q) => q.refetch())} />
      );
    if (!gear.data || !places.data || !trips.data) return <Loading />;
    if (!gear.data.length) return <FirstRun />;
    const next = trips.data.find((t) => !isOver(t));
    const lost = gear.data.filter(needsPlace).length;
    return (
      <div className="overview">
        <Spend gear={gear.data} />
        {next ? <NextTrip trip={next} gear={gear.data} places={places.data} /> : <NoTrip />}
        <section className="sheet where" aria-labelledby="where">
          <div className="sheet-head">
            <h2 id="where">Where it is</h2>
            <Link to="/places">All places</Link>
          </div>
          <PlaceShares gear={gear.data} places={places.data} />
        </section>
        <NotBack trips={trips.data} gear={gear.data.filter(isOwned)} />
        {lost > 0 && (
          <p className="nudge">
            <PlaceTag place={undefined} compact />
            <span>
              {count(lost, 'item has', 'items have')} no place yet, so a packing list cannot say
              where to look.
            </span>
            <Link className="button" to="/gear?place=none">
              Assign places
            </Link>
          </p>
        )}
        <Latest gear={gear.data.filter(inUse)} places={places.data} />
        <Cameras cameras={gear.data.filter((g) => g.category === 'camera' && isOwned(g))} />
      </div>
    );
  };

  return (
    <>
      <PageHead title="Overview">
        <ThemeButton className="button phone-only" />
        <HideAmounts />
        <ImportCsv />
        {gear.data && gear.data.length > 0 && places.data && (
          <ExportStats gear={gear.data} places={places.data} />
        )}
        <Link className="button primary" to="/gear?edit=new">
          <PlusIcon aria-hidden weight="bold" />
          Add gear
        </Link>
      </PageHead>
      {page()}
    </>
  );
}

function ExportStats({ gear, places }: { gear: Gear[]; places: Place[] }) {
  const save = () => {
    // Excel needs the byte order mark to read accents.
    const url = URL.createObjectURL(
      new Blob(['\uFEFF', statsCsv(gear, places)], { type: 'text/csv' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = `gearcheck-stats-${today()}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };
  return (
    <button type="button" className="button" onClick={save}>
      <DownloadSimpleIcon aria-hidden />
      <span className="label">Export stats</span>
    </button>
  );
}

const VIEWS = {
  category: { label: 'Category', key: (g: Gear) => g.category as string },
  brand: { label: 'Brand', key: (g: Gear) => g.brand },
  year: { label: 'Year', key: (g: Gear) => g.purchaseDate?.slice(0, 4) ?? 'No date' },
};

/** Totals per built-in category, in a fixed order. The owner's own categories count as Other. */
const byCategory = (gear: Gear[]) =>
  [...CATEGORIES.keys()]
    .map((key) => ({
      key,
      total: sum(gear.filter((g) => (CATEGORIES.has(g.category) ? g.category : 'other') === key)),
    }))
    .filter((c) => c.total > 0);

function Spend({ gear }: { gear: Gear[] }) {
  const [view, setView] = useState<keyof typeof VIEWS>('category');
  const { hidden } = useShared();
  const groups = Object.entries(Object.groupBy(gear, VIEWS[view].key))
    .map(([key, items]) => ({
      key,
      total: sum(items!),
      items: items!.length,
      parts: view === 'year' ? byCategory(items!) : [],
    }))
    .sort((a, b) =>
      view === 'year'
        ? b.key.localeCompare(a.key)
        : Number(a.key === 'Other') - Number(b.key === 'Other') || b.total - a.total,
    );
  // Brands have a long tail. The rest share one bar, so the bars still add up to the total.
  const shown = view === 'brand' && groups.length > 8 ? groups.slice(0, 7) : groups;
  const rest = groups.slice(shown.length);
  if (rest.length)
    shown.push({
      key: '',
      total: rest.reduce((t, g) => t + g.total, 0),
      items: rest.reduce((t, g) => t + g.items, 0),
      parts: [],
    });
  const most = Math.max(...shown.map((g) => g.total), 1);
  const first = gear
    .map((g) => g.purchaseDate)
    .filter((d) => d !== null)
    .sort()[0];
  const retired = gear.filter((g) => !isOwned(g)).length;
  const unpriced = gear.filter((g) => g.priceCentavos === null).length;

  return (
    <section className="sheet spend" aria-labelledby="spend">
      <div className="sheet-head">
        <h2 id="spend">Spent on gear</h2>
        <div className="segments" role="group" aria-label="Group spending by">
          {Object.entries(VIEWS).map(([key, { label }]) => (
            <button
              key={key}
              type="button"
              aria-pressed={view === key}
              onClick={() => setView(key as keyof typeof VIEWS)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <p className="spent">
        <strong>
          <Money centavos={sum(gear)} />
        </strong>{' '}
        {count(gear.length, 'item')}
        {first && ` since ${longDate(first).split(' ').slice(2).join(' ')}`}
        {unpriced > 0 && `, ${unpriced} without a price`}
        {retired > 0 && (
          <>
            , <Link to="/gear?show=retired">{retired} retired</Link>
          </>
        )}
      </p>
      {view === 'year' && (
        <ul className="legend" aria-label="Colors">
          {byCategory(gear).map((c) => (
            <li key={c.key} data-category={c.key}>
              <i aria-hidden="true" />
              {categoryLabel(c.key)}
            </li>
          ))}
        </ul>
      )}
      <ul className="bars">
        {shown.map(({ key, total, items, parts }) => {
          const label = !key ? 'All others' : view === 'category' ? categoryLabel(key) : key;
          const row = (
            <>
              <span className="bar-label">{label}</span>
              <span className="bar" aria-hidden="true">
                <i
                  className={parts.length ? 'stack' : undefined}
                  style={{ inlineSize: `${(total / most) * 100}%` }}
                >
                  {parts.map((c) => (
                    <i
                      key={c.key}
                      data-category={c.key}
                      style={{ flexGrow: c.total }}
                      title={`${categoryLabel(c.key)}${hidden ? '' : ` ${pesos(c.total)}`}`}
                    />
                  ))}
                </i>
              </span>
              <span className="bar-items">{count(items, 'item')}</span>
              <span className="bar-total">
                <Money centavos={total} />
              </span>
            </>
          );
          return (
            <li key={key}>
              {key && key !== 'No date' ? (
                <Link to={`/gear?${view}=${encodeURIComponent(key)}&show=all`}>{row}</Link>
              ) : (
                <div>{row}</div>
              )}
              {parts.length > 0 && (
                <ul className="sr">
                  {parts.map((c) => (
                    <li key={c.key}>
                      {categoryLabel(c.key)} <Money centavos={c.total} />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Gear that left for a trip which is over, and that nobody has marked as back. */
function NotBack({ trips, gear }: { trips: Trip[]; gear: Gear[] }) {
  const out = [...lastKnownByItem(useMovements().data ?? []).values()].filter((m) => {
    const trip = trips.find((t) => t.id === m.tripId);
    return isOut(m) && gear.some((g) => g.id === m.gearId) && (!trip || isOver(trip));
  });
  if (!out.length) return null;
  const names = new Set(out.map((m) => m.tripId));
  const one = names.size === 1 && trips.some((t) => t.id === out[0].tripId);
  return (
    <p className="nudge plain">
      <span>
        {count(out.length, 'item is', 'items are')} not marked as back from{' '}
        {names.size === 1 ? out[0].trip : 'your trips'}.
      </span>
      <Link className="button" to={one ? `/trips/${out[0].tripId}` : '/gear?place=out&show=all'}>
        Check them in
      </Link>
    </p>
  );
}

function NextTrip({ trip, gear, places }: { trip: Trip; gear: Gear[]; places: Place[] }) {
  const packed = trip.items.filter((i) => i.packed).length;
  const done = packed === trip.items.length;
  const stops = groupByPlace(trip, gear, places);
  return (
    <section className="tag next" aria-labelledby="next-trip">
      <header>
        <h2 id="next-trip">{trip.name}</h2>
        <p>
          {longDate(trip.startDate)}. {weatherText(trip.plan.weather)}.
        </p>
      </header>
      <ul>
        {stops.slice(0, 3).map(({ place, items }) => (
          <li key={place?.id ?? 0}>
            <Plate place={place} />
            <span className="quiet">{place?.name ?? 'No place yet'}</span>
            <strong>
              {items.filter((i) => i.packed).length} of {items.length}
            </strong>
          </li>
        ))}
        {stops.length > 3 && <li className="more">and {count(stops.length - 3, 'more place')}</li>}
      </ul>
      <Link className="tag-action" to={`/trips/${trip.id}`}>
        <span>{done ? 'All packed' : packed ? 'Continue packing' : 'Start packing'}</span>
        <span>
          {packed} of {trip.items.length}
        </span>
      </Link>
    </section>
  );
}

const NoTrip = () => (
  <section className="tag next empty">
    <header>
      <h2>No trip coming up</h2>
      <p>
        Say where you are going and what the weather is like. You get a list of what to bring and
        where to fetch it.
      </p>
    </header>
    <Link className="tag-action" to="/trips/new">
      <span>Plan a trip</span>
      <ArrowRightIcon aria-hidden weight="bold" />
    </Link>
  </section>
);

function Latest({ gear, places }: { gear: Gear[]; places: Place[] }) {
  return (
    <section className="sheet latest" aria-labelledby="latest">
      <div className="sheet-head">
        <h2 id="latest">Latest gear</h2>
        <Link to="/gear">All {gear.length} items</Link>
      </div>
      <table>
        <thead>
          <tr>
            <th>Item</th>
            <th className="wide">Brand</th>
            <th className="wide">Bought</th>
            <th className="wide">Place</th>
            <th className="number">Price</th>
          </tr>
        </thead>
        <tbody>
          {gear.slice(0, 6).map((g) => (
            <tr key={g.id}>
              <td>
                <Link className="item-name" to={`/gear?edit=${g.id}`}>
                  {g.name}
                </Link>
                <span className="narrow">
                  <Stored item={g} gear={gear} places={places} />
                </span>
              </td>
              <td className="wide">{g.brand}</td>
              <td className="wide">{g.purchaseDate ? shortDate(g.purchaseDate) : 'No date'}</td>
              <td className="wide">
                <Stored item={g} gear={gear} places={places} />
              </td>
              <td className="number">
                <Money centavos={g.priceCentavos} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function Cameras({ cameras }: { cameras: Gear[] }) {
  const readings = useReadings().data;
  if (!cameras.length) return null;
  return (
    <section className="sheet camera-list" aria-labelledby="cameras">
      <div className="sheet-head">
        <h2 id="cameras">Cameras</h2>
        <Link to="/cameras">Ages and shutter counts</Link>
      </div>
      <ul>
        {cameras.map((g) => {
          const last = readings?.find((r) => r.gearId === g.id);
          return (
            <li key={g.id}>
              <strong>{g.name}</strong>
              <span>{g.purchaseDate ? `${age(g.purchaseDate)} old` : 'No purchase date'}</span>
              {hasShutter(g) && readings && (
                <span className="quiet">
                  {last ? `${number(last.count)} shots` : 'No shutter count yet'}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const FirstRun = () => (
  <section className="tag first-run">
    <header>
      <h2>Start with what you own</h2>
      <p>
        Import your gear list as a CSV, or add items one at a time. Then give each storage spot a
        three-letter code, and packing lists can tell you where to fetch things.
      </p>
      <p className="quiet">
        CSV columns: name, brand, category, purchase_price, purchase_date, serial_number, condition,
        notes.
      </p>
    </header>
    <div className="actions">
      <ImportCsv primary />
      <Link className="button" to="/gear?edit=new">
        Add gear
      </Link>
    </div>
  </section>
);
