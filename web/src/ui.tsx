import { EyeIcon, EyeSlashIcon, UploadSimpleIcon, WarningIcon, XIcon } from '@phosphor-icons/react';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useImport, type Place } from './api.ts';
import { count, pesos } from './format.ts';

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
      <span className="code">{place.code}</span>
      <span className={compact ? 'sr' : 'place-name'}>{place.name}</span>
    </span>
  );
}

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

export function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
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
