import { PlusIcon, XIcon } from '@phosphor-icons/react';
import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { savingPlan } from '../../server/src/saving.ts';
import {
  useAddSaving,
  useDeleteWish,
  useRemoveSaving,
  useSaveWish,
  useWishes,
  type Saving,
  type Wish,
} from './api.ts';
import { centavos, count, longDate, shortDate, today } from './format.ts';
import {
  AmountField,
  ConfirmButton,
  HideAmounts,
  Loading,
  Money,
  PageHead,
  Problem,
  Sheet,
  useShared,
  useWide,
} from './ui.tsx';

export function WishlistPage() {
  const wishes = useWishes();
  const wide = useWide();
  const { setNotice } = useShared();
  const [edit, setEdit] = useState<number | 'new' | null>(null);
  const unsaved = useRef(false);
  const editing = edit === 'new' ? 'new' : wishes.data?.find((w) => w.id === edit);
  const change = (next: typeof edit) => {
    unsaved.current = false;
    setEdit(next);
  };
  const open = (next: number | 'new') =>
    // Beside the panel the list stays clickable, so a click must not throw away typing.
    editing && unsaved.current && next !== edit
      ? setNotice(<p>Save or close the wish you are editing first.</p>, true)
      : change(next);

  const list = () => {
    if (wishes.error) return <Problem error={wishes.error} retry={() => wishes.refetch()} />;
    if (!wishes.data) return <Loading />;
    if (!wishes.data.length)
      return (
        <div className="sheet empty-state">
          <h2>Nothing on your wishlist</h2>
          <p>
            Add gear you want to buy, what it costs and when you want it. You then see how much to
            put aside each month.
          </p>
          <button type="button" className="button" onClick={() => open('new')}>
            Add the first one
          </button>
        </div>
      );
    return (
      <>
        {!wide && <Total wishes={wishes.data} />}
        <div className="wishes">
          {wishes.data.map((wish) => (
            <WishCard key={wish.id} wish={wish} onEdit={() => open(wish.id)} />
          ))}
        </div>
      </>
    );
  };

  return (
    <>
      <PageHead title="Wishlist">
        <HideAmounts />
        <button type="button" className="button primary" onClick={() => open('new')}>
          <PlusIcon aria-hidden weight="bold" />
          Add a wish
        </button>
      </PageHead>
      <div className="with-panel">
        <div>{list()}</div>
        {editing ? (
          <WishSheet
            key={edit}
            wish={editing === 'new' ? null : editing}
            onType={() => {
              unsaved.current = true;
            }}
            onClose={() => change(null)}
          />
        ) : (
          wide && Boolean(wishes.data?.length) && <Total wishes={wishes.data!} />
        )}
      </div>
    </>
  );
}

function Total({ wishes }: { wishes: Wish[] }) {
  const plans = wishes.map((w) => savingPlan(w, today()));
  const add = (key: 'perMonth' | 'toGo' | 'left') => plans.reduce((n, p) => n + (p[key] ?? 0), 0);
  const planned = plans.filter((p) => p.perMonth !== null).length;
  return (
    <section className="sheet panel wish-total" aria-labelledby="wish-total">
      <h2 id="wish-total">To put aside</h2>
      {planned > 0 ? (
        <>
          <p className="shots">
            <strong>
              <Money centavos={add('perMonth')} />
            </strong>{' '}
            a month for {count(planned, 'wish', 'wishes')}
          </p>
          <p>
            {add('toGo') ? (
              <>
                <Money centavos={add('toGo')} /> to go this month
              </>
            ) : (
              'This month is done'
            )}
          </p>
        </>
      ) : (
        <p>Set a target date on a wish to see a monthly amount.</p>
      )}
      <p className="quiet">
        <Money centavos={add('left')} /> still to save for everything here
      </p>
    </section>
  );
}

function WishCard({ wish, onEdit }: { wish: Wish; onEdit: () => void }) {
  const save = useAddSaving(wish.id);
  const removeSaving = useRemoveSaving();
  const { setNotice } = useShared();
  const [amount, setAmount] = useState('');
  const { saved, left, late, months, perMonth, toGo } = savingPlan(wish, today());
  const id = `wish-${wish.id}`;

  const add = (event: FormEvent) => {
    event.preventDefault();
    save.mutate({ date: today(), centavos: centavos(amount) }, { onSuccess: () => setAmount('') });
  };
  const takeOut = (saving: Saving) =>
    removeSaving.mutate(saving.id, {
      onSuccess: () =>
        setNotice(
          <p>
            Removed <Money centavos={saving.centavos} /> from {wish.name}.{' '}
            <button
              type="button"
              className="link"
              onClick={() => {
                save.mutate({ date: saving.date, centavos: saving.centavos });
                setNotice(null);
              }}
            >
              Undo
            </button>
          </p>,
          true,
        ),
    });

  return (
    <section className="sheet wish" aria-labelledby={id}>
      <header>
        <div>
          <h2 id={id}>{wish.name}</h2>
          <p className="quiet">
            {wish.targetDate ? `By ${longDate(wish.targetDate)}` : 'No target date'}
          </p>
        </div>
        <button type="button" className="button" onClick={onEdit}>
          Edit<span className="sr"> {wish.name}</span>
        </button>
      </header>
      {perMonth !== null && (
        <p className="shots">
          <strong>
            <Money centavos={perMonth} />
          </strong>{' '}
          {months === 1 ? 'this month' : `a month for ${months} months`}
        </p>
      )}
      <div className="life">
        <span className="bar" aria-hidden="true">
          {saved > 0 && (
            <i style={{ inlineSize: `${Math.min(saved / wish.priceCentavos, 1) * 100}%` }} />
          )}
        </span>
        <p>
          <Money centavos={saved} /> of <Money centavos={wish.priceCentavos} /> saved
        </p>
      </div>
      <p>
        {left === 0 ? (
          <strong>Saved in full. You can buy it.</strong>
        ) : late ? (
          <strong>
            The target date has passed with <Money centavos={left} /> to go. Set a new date.
          </strong>
        ) : toGo === null ? (
          'Set a target date to see how much to save each month.'
        ) : toGo === 0 ? (
          'This month is done.'
        ) : (
          <>
            <Money centavos={toGo} /> to go this month.
          </>
        )}
      </p>
      {wish.notes && <p className="quiet wish-notes">{wish.notes}</p>}
      <div className="wish-actions">
        {left > 0 && (
          <form onSubmit={add}>
            <label>
              <span>Put aside (₱)</span>
              <input
                type="number"
                inputMode="decimal"
                min="0.01"
                max="100000000"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>
            <button className="button" disabled={save.isPending}>
              {save.isPending ? 'Adding' : 'Add'}
              <span className="sr"> to {wish.name}</span>
            </button>
          </form>
        )}
        <Link className={left ? 'button' : 'button primary'} to={`/gear?edit=new&wish=${wish.id}`}>
          I bought it<span className="sr">: {wish.name}</span>
        </Link>
      </div>
      <Problem error={save.error ?? removeSaving.error} />
      {wish.savings.length > 0 && (
        <details>
          <summary>{count(wish.savings.length, 'amount')} put aside</summary>
          <ul>
            {wish.savings.map((s) => (
              <li key={s.id}>
                <span>{shortDate(s.date)}</span>
                <strong>
                  <Money centavos={s.centavos} />
                </strong>
                <button type="button" className="icon-button" onClick={() => takeOut(s)}>
                  <XIcon aria-hidden />
                  <span className="sr">Remove the amount from {shortDate(s.date)}</span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function WishSheet(props: { wish: Wish | null; onType: () => void; onClose: () => void }) {
  const { wish, onClose } = props;
  const save = useSaveWish();
  const remove = useDeleteWish();
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    save.mutate(
      {
        id: wish?.id,
        name: form.name,
        priceCentavos: centavos(form.price),
        startCentavos: centavos(form.start || '0'),
        targetDate: form.targetDate || null,
        notes: form.notes,
      },
      { onSuccess: onClose },
    );
  };
  return (
    <Sheet title={wish ? 'Edit wish' : 'Add a wish'} onClose={onClose}>
      <form className="fields" onSubmit={submit} onChange={props.onType}>
        <label className="full">
          <span>Name</span>
          <input name="name" defaultValue={wish?.name} required maxLength={200} autoFocus={!wish} />
        </label>
        <AmountField
          label="Price (₱)"
          name="price"
          centavos={wish?.priceCentavos}
          min="1"
          required
        />
        <label>
          <span>Target date</span>
          <input name="targetDate" type="date" defaultValue={wish?.targetDate ?? ''} />
        </label>
        <div className="full">
          <AmountField label="Already saved (₱)" name="start" centavos={wish?.startCentavos} />
          <small>What you had before you started adding amounts here.</small>
        </div>
        <label className="full">
          <span>Notes</span>
          <textarea name="notes" defaultValue={wish?.notes} rows={3} maxLength={2000} />
          <small>Where to buy it, or why you want it.</small>
        </label>
        <Problem error={save.error ?? remove.error} />
        <footer>
          <button className="button primary" disabled={save.isPending}>
            {save.isPending ? 'Saving' : wish ? 'Save changes' : 'Add to wishlist'}
          </button>
          {wish && (
            <ConfirmButton
              label="Delete"
              confirm="Delete for good"
              pending={remove.isPending}
              onConfirm={() => remove.mutate(wish.id, { onSuccess: onClose })}
            />
          )}
        </footer>
      </form>
    </Sheet>
  );
}
