import { ArrowDownIcon, ArrowUpIcon, PlusIcon } from '@phosphor-icons/react';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  useDeleteGear,
  useGear,
  useMoveGear,
  usePlaces,
  useSaveGear,
  type Gear,
  type GearInput,
  type Place,
} from './api.ts';
import { CATEGORY, CONDITION, count, shortDate, sum } from './format.ts';
import {
  ConfirmButton,
  HideAmounts,
  ImportCsv,
  Loading,
  Money,
  PageHead,
  PlaceTag,
  Problem,
  Sheet,
  useShared,
} from './ui.tsx';

const SORTS = {
  name: (a: Gear, b: Gear) => a.name.localeCompare(b.name),
  brand: (a: Gear, b: Gear) => a.brand.localeCompare(b.brand),
  bought: (a: Gear, b: Gear) => (a.purchaseDate ?? '').localeCompare(b.purchaseDate ?? ''),
  price: (a: Gear, b: Gear) => (a.priceCentavos ?? -1) - (b.priceCentavos ?? -1),
};
type Sort = keyof typeof SORTS;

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

  const all = gear.data ?? [];
  const words = value('q').toLowerCase().split(/\s+/).filter(Boolean);
  const shown = all
    .filter(
      (g) =>
        words.every((w) =>
          `${g.name} ${g.brand} ${g.serialNumber} ${g.notes}`.toLowerCase().includes(w),
        ) &&
        (!value('category') || g.category === value('category')) &&
        (!value('brand') || g.brand === value('brand')) &&
        (!value('year') || g.purchaseDate?.startsWith(value('year'))) &&
        (!value('place') || String(g.placeId ?? 'none') === value('place')),
    )
    .sort((a, b) => SORTS[sort](a, b) * (direction === 'down' ? -1 : 1));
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
            onClick={() => set({ q: '', category: '', brand: '', year: '', place: '' })}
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
              {header('price', 'Price', 'number')}
            </tr>
          </thead>
          <tbody>
            {shown.map((g) => (
              <tr key={g.id} data-selected={selected.has(g.id) || undefined}>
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
                  <button
                    type="button"
                    className="item-name"
                    onClick={() => set({ edit: String(g.id) })}
                  >
                    {g.name}
                  </button>
                  <span className="narrow">
                    <PlaceTag place={places.data.find((p) => p.id === g.placeId)} />
                  </span>
                </td>
                <td className="wide">{g.brand}</td>
                <td className="wider">{CATEGORY[g.category]}</td>
                <td className="wide">{g.purchaseDate ? shortDate(g.purchaseDate) : 'No date'}</td>
                <td className="wide">
                  <PlaceTag place={places.data.find((p) => p.id === g.placeId)} />
                </td>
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
        <button type="button" className="button primary" onClick={() => set({ edit: 'new' })}>
          <PlusIcon aria-hidden weight="bold" />
          Add gear
        </button>
      </PageHead>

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
            {Object.entries(CATEGORY).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </Filter>
          <Filter
            label="Brand"
            value={value('brand')}
            onChange={(brand) => set({ brand })}
            any="All brands"
          >
            {[...new Set(all.map((g) => g.brand))].sort().map((b) => (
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
          </Filter>
        </search>
      )}

      {shown.length > 0 && (
        <p className="result">
          {filtered ? `${shown.length} of ${count(all.length, 'item')}` : count(all.length, 'item')}
          , <Money centavos={sum(shown)} />
        </p>
      )}
      {list()}
      {chosen.length > 0 && places.data && (
        <MoveBar gear={chosen} places={places.data} onDone={() => setSelected(new Set())} />
      )}
      {editing && places.data && (
        <GearSheet
          key={edit}
          gear={editing === 'new' ? null : editing}
          places={places.data}
          brands={[...new Set(all.map((g) => g.brand))]}
          onClose={() => set({ edit: '' })}
        />
      )}
    </>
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

function MoveBar({ gear, places, onDone }: { gear: Gear[]; places: Place[]; onDone: () => void }) {
  const move = useMoveGear();
  const [to, setTo] = useState('');
  return (
    <form
      className="move-bar"
      aria-label="Move selected gear"
      onSubmit={(event) => {
        event.preventDefault();
        move.mutate(
          { gearIds: gear.map((g) => g.id), placeId: to === 'none' ? null : Number(to) },
          { onSuccess: onDone },
        );
      }}
    >
      <strong>{count(gear.length, 'item')} selected</strong>
      {places.length ? (
        <>
          <label>
            <span className="sr">Move to</span>
            <select value={to} onChange={(e) => setTo(e.target.value)} required>
              <option value="">Choose a place</option>
              {places.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code}, {p.name}
                </option>
              ))}
              <option value="none">No place</option>
            </select>
          </label>
          <button className="button sign" disabled={move.isPending}>
            {move.isPending ? 'Moving' : 'Move'}
          </button>
        </>
      ) : (
        <Link className="button sign" to="/places">
          Add a place first
        </Link>
      )}
      <button type="button" className="button bare" onClick={onDone}>
        Clear
      </button>
      {move.error && <p role="alert">{move.error.message}</p>}
    </form>
  );
}

function GearSheet(props: {
  gear: Gear | null;
  places: Place[];
  brands: string[];
  onClose: () => void;
}) {
  const { gear, places, onClose } = props;
  const save = useSaveGear();
  const remove = useDeleteGear();
  const [covered, setCovered] = useState(useShared().hidden && gear?.priceCentavos != null);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    save.mutate(
      {
        id: gear?.id,
        name: form.name,
        brand: form.brand,
        category: form.category as GearInput['category'],
        priceCentavos: covered
          ? gear!.priceCentavos
          : form.price
            ? Math.round(Number(form.price) * 100)
            : null,
        purchaseDate: form.purchaseDate || null,
        serialNumber: form.serialNumber,
        condition: form.condition as GearInput['condition'],
        notes: form.notes,
        placeId: form.placeId ? Number(form.placeId) : null,
      },
      { onSuccess: onClose },
    );
  };
  return (
    <Sheet title={gear ? 'Edit gear' : 'Add gear'} onClose={onClose}>
      <form className="fields" onSubmit={submit}>
        <label className="full">
          <span>Name</span>
          <input name="name" defaultValue={gear?.name} required maxLength={200} autoFocus={!gear} />
        </label>
        <label>
          <span>Brand</span>
          <input name="brand" defaultValue={gear?.brand} list="brands" maxLength={80} />
          <datalist id="brands">
            {props.brands.map((b) => (
              <option key={b}>{b}</option>
            ))}
          </datalist>
        </label>
        <label>
          <span>Category</span>
          <select name="category" defaultValue={gear?.category ?? 'accessory'}>
            {Object.entries(CATEGORY).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {covered ? (
          <div className="covered">
            <span>Price paid (₱)</span>
            <button type="button" className="button" onClick={() => setCovered(false)}>
              Show amount
            </button>
          </div>
        ) : (
          <label>
            <span>Price paid (₱)</span>
            <input
              name="price"
              type="number"
              inputMode="decimal"
              min="0"
              max="100000000"
              step="0.01"
              defaultValue={gear?.priceCentavos == null ? '' : gear.priceCentavos / 100}
            />
          </label>
        )}
        <label>
          <span>Bought on</span>
          <input name="purchaseDate" type="date" defaultValue={gear?.purchaseDate ?? ''} />
        </label>
        <label className="full">
          <span>Place</span>
          <select name="placeId" defaultValue={gear?.placeId ?? ''}>
            <option value="">No place yet</option>
            {places.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code}, {p.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Condition</span>
          <select name="condition" defaultValue={gear?.condition ?? 'new'}>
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
            defaultValue={gear?.serialNumber}
            maxLength={120}
            autoComplete="off"
          />
        </label>
        <label className="full">
          <span>Notes</span>
          <textarea name="notes" defaultValue={gear?.notes} rows={3} maxLength={2000} />
          <small>
            Facts like “weather sealed” or “fits the a6700” help packing lists. Notes are sent to
            the packing-list model.
          </small>
        </label>
        <Problem error={save.error ?? remove.error} />
        <footer>
          <button className="button primary" disabled={save.isPending}>
            {save.isPending ? 'Saving' : gear ? 'Save changes' : 'Add gear'}
          </button>
          {gear && (
            <ConfirmButton
              label="Delete"
              confirm="Delete for good"
              pending={remove.isPending}
              onConfirm={() => remove.mutate(gear.id, { onSuccess: onClose })}
            />
          )}
        </footer>
      </form>
    </Sheet>
  );
}
