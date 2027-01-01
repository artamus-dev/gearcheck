import { ArrowDownIcon, ArrowUpIcon, PlusIcon } from '@phosphor-icons/react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  useDeleteGear,
  useGear,
  useMoveGear,
  useMovements,
  useDeleteWish,
  usePlaces,
  useSaveGear,
  useSetStatus,
  useWishes,
  type Gear,
  type GearInput,
  type Place,
  type Wish,
} from './api.ts';
import { isOut, lastKnownByItem } from '../../server/src/movements.ts';
import {
  CABLES,
  CATEGORIES,
  categoryKey,
  categoryLabel,
  isOwned,
  needsPlace,
  type Status,
} from '../../server/src/lists.ts';
import { centavos, CONDITION, count, PROTECTION, shortDate, sum, today } from './format.ts';
import {
  AmountField,
  ConfirmButton,
  HideAmounts,
  ImportCsv,
  Loading,
  Money,
  PageHead,
  PickOrAdd,
  PlaceShares,
  Problem,
  readStorage,
  Shares,
  Sheet,
  SpecsBadge,
  StorageOptions,
  Stored,
  useShared,
  useWide,
} from './ui.tsx';
import { Whereabouts } from './Whereabouts.tsx';

const SORTS = {
  name: (a: Gear, b: Gear) => a.name.localeCompare(b.name),
  brand: (a: Gear, b: Gear) => a.brand.localeCompare(b.brand),
  bought: (a: Gear, b: Gear) => (a.purchaseDate ?? '').localeCompare(b.purchaseDate ?? ''),
  price: (a: Gear, b: Gear) => (a.priceCentavos ?? -1) - (b.priceCentavos ?? -1),
};
type Sort = keyof typeof SORTS;

/** Built-in categories first, then the owner's own. */
const categoriesOf = (gear: Gear[]) => [
  ...CATEGORIES.keys(),
  ...[...new Set(gear.map((g) => g.category))].filter((c) => !CATEGORIES.has(c)).sort(),
];
const brandsOf = (gear: Gear[]) =>
  [...new Set(gear.map((g) => g.brand))].sort((a, b) => a.localeCompare(b));

export function GearPage() {
  const gear = useGear();
  const places = usePlaces();
  const [params, setParams] = useSearchParams();
  const [selected, setSelected] = useState<Set<number>>(new Set());

  const set = (changes: Record<string, string>) =>
    setParams(
      (now) => {
        for (const [key, value] of Object.entries(changes))
          value ? now.set(key, value) : now.delete(key);
        return now;
      },
      { replace: true },
    );
  const value = (key: string) => params.get(key) ?? '';
  const [sortKey, direction] = (params.get('sort') ?? 'bought-down').split('-') as [Sort, string];
  const sort = sortKey in SORTS ? sortKey : 'bought';

  const movements = useMovements().data;
  const known = useMemo(() => lastKnownByItem(movements ?? []), [movements]);
  const all = gear.data ?? [];
  const words = value('q').toLowerCase().split(/\s+/).filter(Boolean);
  const show = value('show');
  const visible = (g: Gear) => show === 'all' || g.status === (show || 'use');
  const pool = all.filter(visible);
  const matching = all
    .filter(
      (g) =>
        words.every((w) =>
          `${g.name} ${g.brand} ${g.serialNumber} ${g.notes}`.toLowerCase().includes(w),
        ) &&
        (!value('category') || g.category === value('category')) &&
        (!value('brand') || g.brand === value('brand')) &&
        (!value('year') || g.purchaseDate?.startsWith(value('year'))) &&
        (!value('place') ||
          (value('place') === 'out'
            ? isOwned(g) && isOut(known.get(g.id))
            : String(g.placeId ?? 'none') === value('place'))),
    )
    .sort((a, b) => SORTS[sort](a, b) * (direction === 'down' ? -1 : 1));
  const shown = matching.filter(visible);
  // Searching for something that is hidden or retired must not look as if it was never there.
  const elsewhere = show
    ? []
    : (['hidden', 'retired'] as const).flatMap((status) => {
        const n = matching.filter((g) => g.status === status).length;
        return n ? `${n} ${status}` : [];
      });
  // Hidden rows never move: only what is both ticked and on screen counts.
  const chosen = shown.filter((g) => selected.has(g.id));
  const filtered = ['q', 'category', 'brand', 'year', 'place'].some((k) => value(k));

  const toggle = (ids: number[], on: boolean) =>
    setSelected((now) => {
      const next = new Set(now);
      for (const id of ids) on ? next.add(id) : next.delete(id);
      return next;
    });

  const edit = value('edit');
  const editing = edit === 'new' ? 'new' : all.find((g) => g.id === Number(edit));

  const wishes = useWishes().data;
  // The bought wish fills in the form, so the form waits for it.
  const wish = editing === 'new' ? wishes?.find((w) => w.id === Number(value('wish'))) : undefined;
  const waiting = editing === 'new' && value('wish') !== '' && !wishes;

  const noted = shown.some((g) => g.notes);
  const wide = useWide();
  const { setNotice } = useShared();
  const unsaved = useRef(false);
  const open = (id: string) => {
    // Beside the panel the list stays clickable, so a click must not throw away typing.
    if (editing && unsaved.current && id !== edit)
      return setNotice(<p>Save or close the item you are editing first.</p>, true);
    set({ edit: id, wish: '' });
  };

  const header = (key: Sort, label: string, className?: string) => {
    const active = sort === key;
    const Arrow = direction === 'down' ? ArrowDownIcon : ArrowUpIcon;
    return (
      <th
        className={className}
        aria-sort={!active ? undefined : direction === 'down' ? 'descending' : 'ascending'}
      >
        <button
          type="button"
          onClick={() => {
            const startsDown = key === 'price' || key === 'bought';
            const down = active ? direction !== 'down' : startsDown;
            set({ sort: `${key}-${down ? 'down' : 'up'}` });
          }}
        >
          {label}
          {active && <Arrow aria-hidden weight="bold" />}
        </button>
      </th>
    );
  };

  const list = () => {
    if (gear.error ?? places.error)
      return (
        <Problem
          error={gear.error ?? places.error}
          retry={() => [gear, places].forEach((q) => q.refetch())}
        />
      );
    if (!gear.data || !places.data) return <Loading rows={10} />;
    if (!all.length)
      return (
        <div className="sheet empty-state">
          <h2>No gear yet</h2>
          <p>Import your list as a CSV, or add the first item by hand.</p>
        </div>
      );
    if (!shown.length)
      return (
        <div className="sheet empty-state">
          <h2>Nothing matches</h2>
          <p>No item fits this search and these filters together.</p>
          <button
            type="button"
            className="button"
            onClick={() => set({ q: '', category: '', brand: '', year: '', place: '', show: '' })}
          >
            Clear search and filters
          </button>
        </div>
      );
    return (
      <div className="sheet table-sheet">
        <table className="gear-table">
          <thead>
            <tr>
              <th className="tick">
                <label>
                  <input
                    type="checkbox"
                    checked={chosen.length === shown.length}
                    ref={(box) => {
                      if (box)
                        box.indeterminate = chosen.length > 0 && chosen.length < shown.length;
                    }}
                    onChange={(e) =>
                      toggle(
                        shown.map((g) => g.id),
                        e.target.checked,
                      )
                    }
                  />
                  <span className="sr">Select all shown</span>
                </label>
              </th>
              {header('name', 'Item')}
              {header('brand', 'Brand', 'wide')}
              <th className="wider">Category</th>
              {header('bought', 'Bought', 'wide')}
              <th className="wide">Place</th>
              <th className="widest">Condition</th>
              {noted && <th className="widest">Notes</th>}
              {header('price', 'Price', 'number')}
            </tr>
          </thead>
          <tbody>
            {shown.map((g) => (
              <tr
                key={g.id}
                data-selected={selected.has(g.id) || undefined}
                data-retired={!isOwned(g) || undefined}
                data-editing={edit === String(g.id) || undefined}
              >
                <td className="tick">
                  <label>
                    <input
                      type="checkbox"
                      checked={selected.has(g.id)}
                      onChange={(e) => toggle([g.id], e.target.checked)}
                    />
                    <span className="sr">Select {g.name}</span>
                  </label>
                </td>
                <td>
                  <button type="button" className="item-name" onClick={() => open(String(g.id))}>
                    {g.name}
                  </button>
                  {isOwned(g) && <SpecsBadge item={g} />}
                  <span className="narrow">
                    <Stored item={g} gear={all} places={places.data} known={known.get(g.id)} />
                  </span>
                </td>
                <td className="wide">{g.brand}</td>
                <td className="wider">{categoryLabel(g.category)}</td>
                <td className="wide">{g.purchaseDate ? shortDate(g.purchaseDate) : 'No date'}</td>
                <td className="wide">
                  <Stored item={g} gear={all} places={places.data} known={known.get(g.id)} />
                </td>
                <td className="widest">{CONDITION[g.condition]}</td>
                {noted && <td className="widest notes">{g.notes}</td>}
                <td className="number">
                  <Money centavos={g.priceCentavos} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <>
      <PageHead title="Gear">
        <HideAmounts />
        <ImportCsv />
        <button type="button" className="button primary" onClick={() => open('new')}>
          <PlusIcon aria-hidden weight="bold" />
          Add gear
        </button>
      </PageHead>

      <div className="with-panel">
        <div>
          {all.length > 0 && (
            <search className="filters">
              <label className="grow">
                <span>Search</span>
                <input
                  type="search"
                  value={value('q')}
                  placeholder="Name, brand, serial number or note"
                  onChange={(e) => set({ q: e.target.value })}
                />
              </label>
              <Filter
                label="Category"
                value={value('category')}
                onChange={(category) => set({ category })}
                any="All categories"
              >
                {categoriesOf(all).map((key) => (
                  <option key={key} value={key}>
                    {categoryLabel(key)}
                  </option>
                ))}
              </Filter>
              <Filter
                label="Brand"
                value={value('brand')}
                onChange={(brand) => set({ brand })}
                any="All brands"
              >
                {brandsOf(all).map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </Filter>
              <Filter
                label="Year"
                value={value('year')}
                onChange={(year) => set({ year })}
                any="All years"
              >
                {[...new Set(all.flatMap((g) => g.purchaseDate?.slice(0, 4) ?? []))]
                  .sort()
                  .reverse()
                  .map((y) => (
                    <option key={y}>{y}</option>
                  ))}
              </Filter>
              <Filter
                label="Place"
                value={value('place')}
                onChange={(place) => set({ place })}
                any="All places"
              >
                {places.data?.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code}, {p.name}
                  </option>
                ))}
                <option value="none">No place yet</option>
                <option value="out">Packed, not back yet</option>
              </Filter>
              <Filter
                label="Status"
                value={show}
                onChange={(status) => set({ show: status })}
                any="In use"
              >
                <option value="hidden">Hidden</option>
                <option value="retired">Retired</option>
                <option value="all">Everything</option>
              </Filter>
            </search>
          )}

          {(shown.length > 0 || elsewhere.length > 0) && (
            <p className="result">
              {filtered
                ? `${shown.length} of ${count(pool.length, 'item')}`
                : count(pool.length, 'item')}
              , <Money centavos={sum(shown)} />
              {elsewhere.length > 0 && (
                <span className="elsewhere">
                  {elsewhere.join(' and ')} not shown.{' '}
                  <button type="button" className="link" onClick={() => set({ show: 'all' })}>
                    Show everything
                  </button>
                </span>
              )}
            </p>
          )}
          {list()}
          {chosen.length > 0 && places.data && (
            <MoveBar
              items={chosen}
              gear={all}
              places={places.data}
              onDone={() => setSelected(new Set())}
            />
          )}
        </div>
        {editing && places.data && !waiting ? (
          <GearSheet
            key={edit}
            item={editing === 'new' ? null : editing}
            wish={wish}
            gear={all}
            places={places.data}
            unsaved={unsaved}
            onClose={() => set({ edit: '', wish: '' })}
          />
        ) : (
          wide &&
          places.data &&
          shown.length > 0 && (
            <Totals shown={shown} places={places.data} filtered={filtered} show={show} />
          )
        )}
      </div>
    </>
  );
}

function Totals(props: { shown: Gear[]; places: Place[]; filtered: boolean; show: string }) {
  const placed = props.shown.some((g) => g.placeId !== null || needsPlace(g));
  return (
    <section className="sheet panel" aria-labelledby="totals">
      <header>
        <h2 id="totals">{props.filtered || props.show ? 'What is shown' : 'All your gear'}</h2>
      </header>
      {placed && (
        <>
          <h3>By place</h3>
          <PlaceShares gear={props.shown} places={props.places} />
        </>
      )}
      <h3>By category</h3>
      <Shares
        rows={categoriesOf(props.shown).map((key) => ({
          key,
          label: categoryLabel(key),
          to: `/gear?category=${encodeURIComponent(key)}${props.show && `&show=${props.show}`}`,
          items: props.shown.filter((g) => g.category === key),
        }))}
      />
      <p className="quiet small">Click an item’s name to edit it here.</p>
    </section>
  );
}

function Filter(props: {
  label: string;
  value: string;
  any: string;
  onChange: (value: string) => void;
  children: React.ReactNode;
}) {
  return (
    <label>
      <span>{props.label}</span>
      <select value={props.value} onChange={(e) => props.onChange(e.target.value)}>
        <option value="">{props.any}</option>
        {props.children}
      </select>
    </label>
  );
}

const STATUS_CHOICES: [Status, string][] = [
  ['hidden', 'Hide from the list'],
  ['retired', 'Retire, no longer have it'],
  ['use', 'Back in the list'],
];

function MoveBar(props: { items: Gear[]; gear: Gear[]; places: Place[]; onDone: () => void }) {
  const { items, gear, places, onDone } = props;
  const move = useMoveGear();
  const setStatus = useSetStatus();
  const [to, setTo] = useState('');
  const status = STATUS_CHOICES.find(([key]) => key === to)?.[0];
  const pending = move.isPending || setStatus.isPending;
  const error = move.error ?? setStatus.error;
  const gearIds = items.map((g) => g.id);
  const owned = items.every(isOwned);
  return (
    <form
      className="move-bar"
      aria-label="Move selected gear"
      onSubmit={(event) => {
        event.preventDefault();
        if (status) setStatus.mutate({ gearIds, status }, { onSuccess: onDone });
        else move.mutate({ gearIds, ...readStorage(to) }, { onSuccess: onDone });
      }}
    >
      <strong>{count(items.length, 'item')} selected</strong>
      {!places.length && (
        <Link className="button bare" to="/places">
          Add a place first
        </Link>
      )}
      <label>
        <span className="sr">Move to</span>
        <select value={to} onChange={(e) => setTo(e.target.value)} required>
          <option value="">Choose what to do</option>
          {owned && (
            <>
              <StorageOptions items={items} gear={gear} places={places} />
              <option value="none">No place</option>
            </>
          )}
          <optgroup label="Status">
            {STATUS_CHOICES.filter(([key]) => items.some((g) => g.status !== key)).map(
              ([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ),
            )}
          </optgroup>
        </select>
      </label>
      <button className="button sign" disabled={pending}>
        {pending ? 'Saving' : status ? 'Apply' : 'Move'}
      </button>
      <button type="button" className="button bare" onClick={onDone}>
        Clear
      </button>
      {error && <p role="alert">{error.message}</p>}
    </form>
  );
}

function GearSheet(props: {
  item: Gear | null;
  /** The wish this new item was bought from. It is done once the item is saved. */
  wish: Wish | undefined;
  gear: Gear[];
  places: Place[];
  unsaved: { current: boolean };
  onClose: () => void;
}) {
  const { item, wish, gear, places, onClose } = props;
  const done = useDeleteWish();
  const save = useSaveGear();
  const remove = useDeleteGear();
  const { unsaved } = props;
  useEffect(() => {
    unsaved.current = false;
    return () => {
      unsaved.current = false;
    };
  }, [unsaved]);
  const [brand, setBrand] = useState(item?.brand ?? 'Other');
  const [cable, setCable] = useState(item?.cable ?? '');
  const [protection, setProtection] = useState(item?.protection ?? 'unknown');
  const [weightSource, setWeightSource] = useState(item?.weightSource ?? 'weighed');
  const [typedCategory, setCategory] = useState(item?.category ?? 'accessory');
  const category = categoryKey(typedCategory, []);
  const [storage, setStorage] = useState(
    item?.bodyId ? `body-${item.bodyId}` : String(item?.placeId ?? ''),
  );
  const inside = item ? gear.filter((g) => g.bodyId === item.id) : [];
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    save.mutate(
      {
        id: item?.id,
        name: form.name,
        brand,
        category,
        priceCentavos: form.price ? centavos(form.price) : null,
        purchaseDate: form.purchaseDate || null,
        serialNumber: form.serialNumber,
        condition: form.condition as GearInput['condition'],
        notes: form.notes,
        cable,
        ...readStorage(storage),
        shutterLife:
          form.shutterLife === undefined
            ? (item?.shutterLife ?? null)
            : Number(form.shutterLife) || null,
        weightGrams: form.weightGrams ? Number(form.weightGrams) : null,
        weightSource,
        protection,
        ipRating: form.ipRating,
        ratedDepthM: Number(form.ratedDepthM) || null,
        protectionNote: form.protectionNote,
      },
      {
        onSuccess: () => {
          if (wish) done.mutate(wish.id);
          onClose();
        },
      },
    );
  };
  return (
    <Sheet title={item ? 'Edit gear' : 'Add gear'} onClose={onClose}>
      {item && item.status !== 'use' && (
        <StatusBox item={item} unsaved={unsaved} onDone={onClose} />
      )}
      {item && <Whereabouts item={item} places={places} />}
      <form
        className="fields"
        onSubmit={submit}
        onChange={() => {
          unsaved.current = true;
        }}
      >
        <label className="full">
          <span>Name</span>
          <input
            name="name"
            defaultValue={item?.name ?? wish?.name}
            required
            maxLength={200}
            autoFocus={!item}
          />
        </label>
        <PickOrAdd
          label="Brand"
          value={brand}
          onChange={setBrand}
          options={[...new Set([...brandsOf(gear), 'Other'])].map((b) => ({ value: b, label: b }))}
          addLabel="Add a new brand…"
          maxLength={80}
        />
        <PickOrAdd
          label="Category"
          value={typedCategory}
          onChange={(next) => {
            setCategory(next);
            if (categoryKey(next, []) === 'camera' && storage.startsWith('body-')) setStorage('');
          }}
          options={categoriesOf(gear).map((c) => ({ value: c, label: categoryLabel(c) }))}
          addLabel="Add a new category…"
          maxLength={40}
        />
        <AmountField
          label="Price paid (₱)"
          name="price"
          centavos={item?.priceCentavos ?? wish?.priceCentavos}
        />
        <label>
          <span>Bought on</span>
          <input
            name="purchaseDate"
            type="date"
            defaultValue={item?.purchaseDate ?? (wish ? today() : '')}
          />
        </label>
        {(!item || isOwned(item)) && (
          <label className="full">
            <span>Stored</span>
            <select value={storage} onChange={(e) => setStorage(e.target.value)}>
              <option value="">No place yet</option>
              <StorageOptions items={[{ id: item?.id, category }]} gear={gear} places={places} />
            </select>
            {inside.length > 0 && (
              <small>Stored with it: {inside.map((g) => g.name).join(', ')}.</small>
            )}
          </label>
        )}
        <label>
          <span>Condition</span>
          <select name="condition" defaultValue={item?.condition ?? 'new'}>
            {Object.entries(CONDITION).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Serial number</span>
          <input
            name="serialNumber"
            defaultValue={item?.serialNumber}
            maxLength={120}
            autoComplete="off"
          />
        </label>
        <div className="full">
          <PickOrAdd
            label="Charging cable"
            value={cable}
            onChange={setCable}
            options={[
              { value: '', label: 'None' },
              ...[...new Set([...CABLES, ...gear.map((g) => g.cable)])]
                .filter(Boolean)
                .map((c) => ({ value: c, label: c })),
            ]}
            addLabel="Add another kind…"
            maxLength={40}
          />
          <small>
            Packing lists tell you which cables to bring. If its battery charges in a separate
            charger, set the cable on the charger instead.
          </small>
        </div>
        <label>
          <span>Weight (g)</span>
          <input
            name="weightGrams"
            type="number"
            inputMode="numeric"
            min="0"
            max="100000"
            step="1"
            defaultValue={item?.weightGrams ?? ''}
            onChange={() => setWeightSource('weighed')}
          />
          <small>
            A camera counts with its battery and card, unless you list those as items of their own.
            Type 0 if it is too light to matter, such as a filter or strap. Leave empty if you do
            not know.
          </small>
        </label>
        <label>
          <span>Weight comes from</span>
          <select
            value={weightSource}
            onChange={(e) => setWeightSource(e.target.value as GearInput['weightSource'])}
          >
            <option value="weighed">My own scale</option>
            <option value="looked-up">Looked up</option>
          </select>
        </label>
        <label>
          <span>Water protection</span>
          <select
            value={protection}
            onChange={(e) => setProtection(e.target.value as GearInput['protection'])}
          >
            {Object.entries(PROTECTION).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          <small>
            Resistant is for rain and splashes, and for what makers call weather sealed.
          </small>
        </label>
        <label>
          <span>IP rating</span>
          <input
            name="ipRating"
            defaultValue={item?.ipRating}
            maxLength={20}
            placeholder="IP68"
            autoComplete="off"
          />
        </label>
        <label hidden={protection !== 'waterproof'}>
          <span>Rated depth (m)</span>
          <input
            name="ratedDepthM"
            type="number"
            inputMode="decimal"
            min="0.1"
            max="1000"
            step="any"
            disabled={protection !== 'waterproof'}
            defaultValue={item?.ratedDepthM ?? ''}
          />
          <small>By itself, without a dive case.</small>
        </label>
        <label className="full">
          <span>Protection conditions</span>
          <input
            name="protectionNote"
            defaultValue={item?.protectionNote}
            maxLength={300}
            placeholder="Lens Guard must be on. 60 m in Dive Case."
          />
        </label>
        {category === 'camera' && (
          <label className="full">
            <span>Shutter rating (shots)</span>
            <input
              name="shutterLife"
              type="number"
              inputMode="numeric"
              min="1"
              max="10000000"
              step="1"
              defaultValue={item?.shutterLife ?? ''}
            />
            <small>Optional. How many shots the maker says the shutter lasts.</small>
          </label>
        )}
        <label className="full">
          <span>Notes</span>
          <textarea
            name="notes"
            defaultValue={item?.notes ?? wish?.notes}
            rows={3}
            maxLength={2000}
          />
          <small>
            Facts like “weather sealed” or “fits the a6700” help packing lists. Notes are sent to
            the packing-list model.
          </small>
        </label>
        <Problem error={save.error ?? remove.error} />
        <footer>
          <button className="button primary" disabled={save.isPending}>
            {save.isPending ? 'Saving' : item ? 'Save changes' : 'Add gear'}
          </button>
          {item && (
            <ConfirmButton
              label="Delete"
              confirm="Delete for good"
              pending={remove.isPending}
              onConfirm={() => remove.mutate(item.id, { onSuccess: onClose })}
            />
          )}
        </footer>
      </form>
      {item?.status === 'use' && <StatusBox item={item} unsaved={unsaved} onDone={onClose} />}
    </Sheet>
  );
}

/** Takes an item out of the list without deleting it, or puts it back. */
function StatusBox(props: { item: Gear; unsaved: { current: boolean }; onDone: () => void }) {
  const { item, unsaved, onDone } = props;
  const change = useSetStatus();
  const { setNotice } = useShared();
  const set = (status: Status, done: string) => {
    if (unsaved.current) return setNotice(<p>Save your changes first.</p>, true);
    change.mutate(
      { gearIds: [item.id], status },
      {
        onSuccess: () => {
          setNotice(<p>{done}</p>, true);
          onDone();
        },
      },
    );
  };
  if (item.status !== 'use')
    return (
      <section className="status-box">
        <h3>{isOwned(item) ? 'Hidden' : `Retired ${shortDate(item.retiredOn!)}`}</h3>
        <p>
          {isOwned(item)
            ? 'Not in your gear list, and it needs no place. Trips can still use it.'
            : 'You no longer have this. It still counts in what you spent.'}
        </p>
        <button
          type="button"
          className="button"
          disabled={change.isPending}
          onClick={() => set('use', `${item.name} is back in your list.`)}
        >
          {isOwned(item) ? 'Show in the list' : 'I have it again'}
        </button>
        <Problem error={change.error} />
      </section>
    );
  return (
    <section className="status-box">
      <h3>Take it out of the list</h3>
      <p>
        <strong>Hide</strong> what you own but do not look for, such as a cabinet or a bag. It needs
        no place, and trips can still use it.
      </p>
      <p>
        <strong>Retire</strong> what you sold, lost or broke. It leaves its place and your trips.
      </p>
      <p>Both still count in what you spent.</p>
      <div className="actions">
        <button
          type="button"
          className="button"
          disabled={change.isPending}
          onClick={() => set('hidden', `${item.name} is hidden.`)}
        >
          Hide
        </button>
        <ConfirmButton
          label="Retire"
          confirm="Yes, I no longer have it"
          pending={change.isPending}
          onConfirm={() => set('retired', `${item.name} is retired.`)}
        />
      </div>
      <Problem error={change.error} />
    </section>
  );
}
