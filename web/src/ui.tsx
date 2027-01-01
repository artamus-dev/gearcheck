import {
  CheckIcon,
  EyeIcon,
  EyeSlashIcon,
  MoonIcon,
  SunIcon,
  UploadSimpleIcon,
  WarningIcon,
  XIcon,
} from '@phosphor-icons/react';
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { Link } from 'react-router';
import { attachProblem } from '../../server/src/kit.ts';
import { isOwned, missingSpecs, needsPlace } from '../../server/src/lists.ts';
import { isOut, type Movement } from '../../server/src/movements.ts';
import { useImport, type Gear, type Place } from './api.ts';
import { count, pesos, shortDate, sum } from './format.ts';
import { NOT_NEEDED } from './places.ts';

interface Shared {
  hidden: boolean;
  setHidden: (hidden: boolean) => void;
  notice: ReactNode;
  /** A `brief` notice goes away by itself. Others stay until dismissed. */
  setNotice: (notice: ReactNode, brief?: boolean) => void;
  brief: boolean;
}
export const SharedContext = createContext<Shared>(null!);
export const useShared = () => useContext(SharedContext);

/** Matches the wide layout in styles.css, where a side panel fits next to the content. */
const WIDE = matchMedia('(min-width: 1720px)');
export const useWide = () =>
  useSyncExternalStore(
    (changed) => {
      WIDE.addEventListener('change', changed);
      return () => WIDE.removeEventListener('change', changed);
    },
    () => WIDE.matches,
  );

export function Money({ centavos }: { centavos: number | null }) {
  const { hidden } = useShared();
  if (centavos === null) return <span className="quiet">No price</span>;
  if (hidden)
    return (
      <span>
        <span aria-hidden="true">₱•••</span>
        <span className="sr">Amount hidden</span>
      </span>
    );
  return <span>{pesos(centavos)}</span>;
}

/** Verified means that both weight and protection are filled in. */
export function SpecsBadge({ item }: { item: Gear }) {
  const missing = missingSpecs(item).join(' or ');
  if (!missing)
    return (
      <span className="badge" data-verified>
        <CheckIcon aria-hidden weight="bold" />
        Verified
      </span>
    );
  return (
    <span className="badge" title={`No ${missing} yet`}>
      Unverified<span className="sr">, no {missing} yet</span>
    </span>
  );
}

/** The three-letter code for a place, or a dashed mark when the place is unknown. */
export function PlaceTag({ place, compact }: { place: Place | undefined; compact?: boolean }) {
  if (!place)
    return (
      <span className="place">
        <span className="code none" aria-hidden="true">
          ?
        </span>
        <span className={compact ? 'sr' : 'place-name'}>No place yet</span>
      </span>
    );
  return (
    <span className="place">
      <span className="code" data-color={place.color}>
        {place.code}
      </span>
      <span className={compact ? 'sr' : 'place-name'}>{place.name}</span>
    </span>
  );
}

/** The code at sign size. The place's name always stands next to it. */
export const Plate = ({ place }: { place: Place | undefined }) => (
  <span className={place ? 'plate' : 'plate none'} data-color={place?.color} aria-hidden="true">
    {place?.code ?? '?'}
  </span>
);

/** What a set of gear is worth, split into rows with a bar each. */
export function Shares({
  rows,
}: {
  rows: { key: string; label: ReactNode; to: string; items: Gear[]; color?: string }[];
}) {
  const shown = rows.filter((r) => r.items.length).sort((a, b) => sum(b.items) - sum(a.items));
  const most = Math.max(1, ...shown.map((r) => sum(r.items)));
  return (
    <ul className="shares">
      {shown.map(({ key, label, to, items, color }) => (
        <li key={key}>
          <Link to={to}>
            <span>{label}</span>
            <span className="quiet small">{count(items.length, 'item')}</span>
            <strong>
              <Money centavos={sum(items)} />
            </strong>
            <span className="bar" data-color={color} aria-hidden="true">
              <i style={{ inlineSize: `${(sum(items) / most) * 100}%` }} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export const PlaceShares = ({ gear, places }: { gear: Gear[]; places: Place[] }) => (
  <Shares
    rows={[...places, undefined].map((place) => ({
      key: String(place?.id ?? 'none'),
      label: <PlaceTag place={place} />,
      to: place ? `/gear?place=${place.id}&show=all` : '/gear?place=none',
      items: gear.filter((g) => (place ? g.placeId === place.id : needsPlace(g))),
      color: place?.color ?? 'none',
    }))}
  />
);

/** No name can start with a space, so this never clashes with a real one. */
const ADD = ' add';

/** A list to choose from that also takes a new name. */
export function PickOrAdd(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  addLabel: string;
  maxLength: number;
}) {
  const [adding, setAdding] = useState(false);
  const [before, setBefore] = useState(props.value);
  return (
    <div>
      <label>
        <span>{props.label}</span>
        {adding ? (
          <input
            value={props.value}
            onChange={(e) => props.onChange(e.target.value)}
            maxLength={props.maxLength}
            pattern=".*\S.*"
            title="Type a name"
            required
            autoFocus
          />
        ) : (
          <select
            value={props.value}
            onChange={(e) => {
              if (e.target.value !== ADD) return props.onChange(e.target.value);
              setBefore(props.value);
              setAdding(true);
              props.onChange('');
            }}
          >
            {props.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
            <option value={ADD}>{props.addLabel}</option>
          </select>
        )}
      </label>
      {adding && (
        <button
          type="button"
          className="link small"
          onClick={() => {
            setAdding(false);
            props.onChange(before);
          }}
        >
          Choose from the list
        </button>
      )}
    </div>
  );
}

/** Where an item is: its place, the camera it is stored with, and what its history adds to that. */
export function Stored(props: {
  item: Gear;
  gear: Gear[];
  places: Place[];
  known?: Movement | undefined;
}) {
  const { item, known } = props;
  if (!isOwned(item)) return <span className="quiet">Retired {shortDate(item.retiredOn!)}</span>;
  const body = props.gear.find((g) => g.id === item.bodyId);
  const place = props.places.find((p) => p.id === item.placeId);
  const tag = <PlaceTag place={place ?? (item.status === 'hidden' ? NOT_NEEDED : undefined)} />;
  const trail = isOut(known)
    ? `packed for ${known!.trip}`
    : item.placeId === null && !body && known
      ? known.place || known.body
        ? `last in ${known.place ?? known.body}`
        : `back from ${known.trip}`
      : null;
  if (!body && !trail) return tag;
  return (
    <span className="stored">
      {tag}
      {body && <small>with {body.name}</small>}
      {trail && <small>{trail}</small>}
    </span>
  );
}

/** Options for a storage select: every place, then every camera that can hold these items. */
export function StorageOptions(props: {
  items: { id?: number; category: Gear['category'] }[];
  gear: Gear[];
  places: Place[];
}) {
  const cameras = props.gear
    .filter((g) => g.category === 'camera' && isOwned(g))
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <>
      {props.places.length > 0 && (
        <optgroup label="In a place">
          {props.places.map((p) => (
            <option key={p.id} value={p.id}>
              {p.code}, {p.name}
            </option>
          ))}
        </optgroup>
      )}
      {cameras.length > 0 && !props.items.some((i) => i.category === 'camera') && (
        <optgroup label="With a camera">
          {cameras.map((camera) => {
            const problem = attachProblem(props.items, camera, props.gear);
            return (
              <option key={camera.id} value={`body-${camera.id}`} disabled={problem !== null}>
                {camera.name}
                {problem && ` (${problem})`}
              </option>
            );
          })}
        </optgroup>
      )}
    </>
  );
}

/** Reads the value of a select made with StorageOptions. */
export const readStorage = (value: string) =>
  value.startsWith('body-')
    ? { placeId: null, bodyId: Number(value.slice(5)) }
    : { placeId: Number(value) || null, bodyId: null };

export function PageHead({ title, children }: { title: string; children?: ReactNode }) {
  useEffect(() => {
    document.title = `${title} · gearcheck`;
  }, [title]);
  return (
    <header className="head">
      <h1>{title}</h1>
      {children && <div className="actions">{children}</div>}
    </header>
  );
}

export function HideAmounts() {
  const { hidden, setHidden } = useShared();
  return (
    <button type="button" className="button" onClick={() => setHidden(!hidden)}>
      {hidden ? <EyeIcon aria-hidden /> : <EyeSlashIcon aria-hidden />}
      <span className="label">{hidden ? 'Show amounts' : 'Hide amounts'}</span>
    </button>
  );
}

/** In the side rail, and on the overview on phones, where the navigation bar has no room for it. */
export function ThemeButton({ className }: { className: string }) {
  const [dark, setDark] = useState(() => {
    const saved = document.documentElement.dataset.theme;
    return saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  });
  const change = () => {
    const theme = dark ? 'light' : 'dark';
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('theme', theme);
    setDark(!dark);
  };
  return (
    <button type="button" className={className} onClick={change}>
      {dark ? <SunIcon aria-hidden weight="bold" /> : <MoonIcon aria-hidden weight="bold" />}
      <span className="label">
        {dark ? 'Light' : 'Dark'}
        <span className="sr"> theme</span>
      </span>
    </button>
  );
}

/** An amount in pesos. Covered while amounts are hidden, and then sent back unchanged. */
export function AmountField(props: {
  label: string;
  name: string;
  centavos: number | null | undefined;
  min?: string;
  required?: boolean;
}) {
  const typed = props.centavos == null ? '' : props.centavos / 100;
  const [covered, setCovered] = useState(useShared().hidden && typed !== '');
  if (covered)
    return (
      <div className="covered">
        <span>{props.label}</span>
        <input type="hidden" name={props.name} value={typed} />
        <button type="button" className="button" onClick={() => setCovered(false)}>
          Show amount
        </button>
      </div>
    );
  return (
    <label>
      <span>{props.label}</span>
      <input
        name={props.name}
        type="number"
        inputMode="decimal"
        min={props.min ?? '0'}
        max="100000000"
        step="0.01"
        required={props.required}
        defaultValue={typed}
      />
    </label>
  );
}

export function ImportCsv({ primary }: { primary?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const { setNotice } = useShared();
  const load = useImport();
  const read = async (file: File) => {
    try {
      const { added, skipped, errors } = await load.mutateAsync(await file.text());
      setNotice(
        <>
          <p>
            <strong>{count(added, 'item')} added.</strong>
            {skipped > 0 && ` ${count(skipped, 'row')} skipped because they are already here.`}
          </p>
          {errors.length > 0 && (
            <>
              <p>{count(errors.length, 'row')} could not be read:</p>
              <ul>
                {errors.slice(0, 8).map((e) => (
                  <li key={`${e.line}${e.message}`}>
                    Line {e.line}: {e.message}
                  </li>
                ))}
                {errors.length > 8 && <li>and {errors.length - 8} more</li>}
              </ul>
            </>
          )}
        </>,
      );
    } catch (error) {
      setNotice(<p>{(error as Error).message}</p>);
    }
  };
  return (
    <>
      <button
        type="button"
        className={primary ? 'button primary' : 'button'}
        disabled={load.isPending}
        onClick={() => input.current!.click()}
      >
        <UploadSimpleIcon aria-hidden />
        <span className={primary ? undefined : 'label'}>
          {load.isPending ? 'Importing' : 'Import CSV'}
        </span>
      </button>
      <input
        ref={input}
        type="file"
        accept=".csv,text/csv"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void read(file);
        }}
      />
    </>
  );
}

export function Notice() {
  const { notice } = useShared();
  return <div role="status">{notice && <Toast />}</div>;
}

/** Mounted per notice: removing a focused button fires no blur, so `held` must not outlive it. */
function Toast() {
  const { notice, setNotice, brief } = useShared();
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!brief || held) return;
    const timer = setTimeout(() => setNotice(null), 8000);
    return () => clearTimeout(timer);
  }, [notice, brief, held, setNotice]);
  return (
    <div
      className="notice"
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <div>{notice}</div>
      <button type="button" className="icon-button" onClick={() => setNotice(null)}>
        <XIcon aria-hidden />
        <span className="sr">Dismiss</span>
      </button>
    </div>
  );
}

export function Problem({ error, retry }: { error: Error | null; retry?: () => void }) {
  if (!error) return null;
  return (
    <div className="problem" role="alert">
      <WarningIcon aria-hidden weight="fill" />
      <p>{error.message}</p>
      {retry && (
        <button type="button" className="button" onClick={retry}>
          Try again
        </button>
      )}
    </div>
  );
}

export const Loading = ({ rows = 6 }: { rows?: number }) => (
  <div className="sheet skeleton" role="status">
    <span className="sr">Loading</span>
    {Array.from({ length: rows }, (_, i) => (
      <i key={i} />
    ))}
  </div>
);

/** Asks once more in place of a dialog. The second press does it. */
export function ConfirmButton(props: {
  label: string;
  confirm: string;
  pending: boolean;
  onConfirm: () => void;
}) {
  const [armed, setArmed] = useState(false);
  return (
    <button
      type="button"
      className={armed ? 'button danger' : 'button'}
      disabled={props.pending}
      onBlur={() => setArmed(false)}
      onClick={() => (armed ? props.onConfirm() : setArmed(true))}
    >
      {armed ? props.confirm : props.label}
    </button>
  );
}

interface SheetProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** A panel beside the page on a wide screen, a drawer over it on others. */
export const Sheet = (props: SheetProps) =>
  useWide() ? <Panel {...props} /> : <Drawer {...props} />;

function Panel({ title, onClose, children }: SheetProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    heading.current!.focus({ preventScroll: true });
    return () => opener?.focus({ preventScroll: true });
  }, []);
  return (
    <section className="sheet panel" aria-labelledby="panel-title">
      <header>
        <h2 id="panel-title" ref={heading} tabIndex={-1}>
          {title}
        </h2>
        <button type="button" className="icon-button" onClick={onClose}>
          <XIcon aria-hidden />
          <span className="sr">Close</span>
        </button>
      </header>
      {children}
    </section>
  );
}

function Drawer({ title, onClose, children }: SheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current!.showModal();
  }, []);
  return (
    <dialog ref={dialog} className="drawer" aria-labelledby="drawer-title" onClose={onClose}>
      <header>
        <h2 id="drawer-title">{title}</h2>
        <button type="button" className="icon-button" onClick={() => dialog.current!.close()}>
          <XIcon aria-hidden />
          <span className="sr">Close</span>
        </button>
      </header>
      {children}
    </dialog>
  );
}
