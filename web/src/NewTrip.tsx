import {
  BinocularsIcon,
  BuildingsIcon,
  ConfettiIcon,
  DroneIcon,
  PersonSimpleHikeIcon,
  MicrophoneIcon,
  MoonStarsIcon,
  MountainsIcon,
  SwimmingPoolIcon,
  UserFocusIcon,
  type Icon,
} from '@phosphor-icons/react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { isOwned } from '../../server/src/lists.ts';
import { useCreateTrip, useGear, useModel, type TripInput } from './api.ts';
import { REGIONS, usualWeather } from './climate.ts';
import { count, RAIN, TEMPERATURE, today } from './format.ts';
import { PageHead, Problem } from './ui.tsx';

type Activity = TripInput['activities'][number];

const ACTIVITIES: Record<Activity, { label: string; hint: string; icon: Icon }> = {
  zoo: { label: 'Zoo', hint: 'Animals far off or behind glass', icon: BinocularsIcon },
  swimming: { label: 'Swimming', hint: 'Pool, beach or boat', icon: SwimmingPoolIcon },
  city: { label: 'City walk', hint: 'Streets, food, sights', icon: BuildingsIcon },
  hike: { label: 'Hike', hint: 'Long walk, every gram counts', icon: PersonSimpleHikeIcon },
  landscape: { label: 'Landscapes', hint: 'Views, sunrise, sunset', icon: MountainsIcon },
  party: { label: 'Party', hint: 'Indoors, moving people', icon: ConfettiIcon },
  portrait: { label: 'Portraits', hint: 'One person or a small group', icon: UserFocusIcon },
  night: { label: 'Night', hint: 'City lights, stars, concerts', icon: MoonStarsIcon },
  vlog: { label: 'Vlog', hint: 'Talking to the camera', icon: MicrophoneIcon },
  aerial: { label: 'Drone flight', hint: 'Where it is allowed', icon: DroneIcon },
};

const SHOOTING: Record<TripInput['shooting'], string> = {
  photo: 'Photos',
  video: 'Video',
  both: 'Both',
};
const LOAD: Record<TripInput['load'], { label: string; hint: string }> = {
  light: { label: 'Light', hint: 'One camera and the bare minimum' },
  balanced: { label: 'One bag', hint: 'The kit you need, with spares' },
  full: { label: 'Everything useful', hint: 'Second camera, supports, lights' },
};

const STEPS = [
  'What are you doing?',
  'When and where?',
  'What will the weather be like?',
  'How do you want to pack?',
];
const MONTH = new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' });

export function NewTrip() {
  const navigate = useNavigate();
  const gear = useGear();
  const owned = gear.data?.filter(isOwned);
  const model = useModel();
  const create = useCreateTrip();
  const heading = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState(0);
  const [missing, setMissing] = useState(false);
  const [region, setRegion] = useState(() => {
    const saved = localStorage.getItem('region');
    return saved && saved in REGIONS ? saved : 'ph-lowland';
  });
  const [ownWeather, setOwnWeather] = useState<TripInput['weather'] | null>(null);
  const [trip, setTrip] = useState({
    name: '',
    startDate: today(),
    days: 1,
    activities: [] as Activity[],
    shooting: 'both' as TripInput['shooting'],
    load: 'balanced' as TripInput['load'],
    notes: '',
  });
  const change = (part: Partial<typeof trip>) => setTrip((now) => ({ ...now, ...part }));
  const [first, second] = trip.activities.map((a) => ACTIVITIES[a].label);
  const usualName = second ? `${first} and ${second.toLowerCase()}` : first;
  const usual = usualWeather(region, trip.startDate || today());
  const weather = ownWeather ?? usual;

  const firstStep = useRef(true);
  useEffect(() => {
    if (!firstStep.current) heading.current?.focus();
    firstStep.current = false;
  }, [step]);

  const next = (event: FormEvent) => {
    event.preventDefault();
    if (step === 0 && !trip.activities.length) return setMissing(true);
    if (step === 1) {
      localStorage.setItem('region', region);
      if (!trip.name.trim()) change({ name: usualName });
    }
    if (step < 3) return setStep(step + 1);
    create.mutate(
      { ...trip, weather },
      { onSuccess: ({ id }) => navigate(`/trips/${id}`, { replace: true }) },
    );
  };

  if (owned?.length === 0)
    return (
      <>
        <PageHead title="Plan a trip" />
        <div className="sheet empty-state">
          <h2>Add your gear first</h2>
          <p>Packing lists only use gear you own, and there is none here yet.</p>
          <Link className="button primary" to="/">
            Import or add gear
          </Link>
        </div>
      </>
    );

  if (create.isPending)
    return (
      <>
        <PageHead title={trip.name} />
        <section className="tag choosing" role="status">
          <header>
            <h2>Choosing from {count(owned?.length ?? 0, 'item')}</h2>
            <p>
              Matching cameras, lenses and batteries to your plans. This can take half a minute.
            </p>
          </header>
          <div className="skeleton">
            <i />
            <i />
            <i />
            <i />
          </div>
        </section>
      </>
    );

  return (
    <>
      <PageHead title="Plan a trip" />
      <form className="sheet wizard" onSubmit={next}>
        <div className="steps" aria-hidden="true">
          {STEPS.map((label, i) => (
            <i
              key={label}
              data-current={i === step || undefined}
              data-done={i < step || undefined}
            />
          ))}
        </div>
        <h2 ref={heading} tabIndex={-1}>
          <span className="sr">
            Step {step + 1} of {STEPS.length}:{' '}
          </span>
          {STEPS[step]}
        </h2>

        {step === 0 && (
          <fieldset>
            <legend>Pick everything that applies</legend>
            <div className="options">
              {(Object.keys(ACTIVITIES) as Activity[]).map((key) => {
                const { label, hint, icon: Icon } = ACTIVITIES[key];
                return (
                  <label key={key} className="option">
                    <input
                      type="checkbox"
                      checked={trip.activities.includes(key)}
                      onChange={(e) => {
                        setMissing(false);
                        change({
                          activities: e.target.checked
                            ? [...trip.activities, key]
                            : trip.activities.filter((a) => a !== key),
                        });
                      }}
                    />
                    <Icon aria-hidden />
                    <Words label={label} hint={hint} />
                  </label>
                );
              })}
            </div>
            {missing && (
              <p className="field-error" role="alert">
                Pick at least one activity.
              </p>
            )}
          </fieldset>
        )}

        {step === 1 && (
          <div className="fields">
            <label className="full">
              <span>Trip name (optional)</span>
              <input
                value={trip.name}
                maxLength={120}
                placeholder={usualName}
                onChange={(e) => change({ name: e.target.value })}
              />
            </label>
            <label>
              <span>First day</span>
              <input
                type="date"
                required
                value={trip.startDate}
                onChange={(e) => change({ startDate: e.target.value })}
              />
            </label>
            <label>
              <span>Days</span>
              <input
                type="number"
                required
                min={1}
                max={60}
                value={trip.days || ''}
                onChange={(e) => change({ days: Number(e.target.value) })}
              />
            </label>
            <label className="full">
              <span>Where</span>
              <select
                value={region}
                onChange={(e) => {
                  setRegion(e.target.value);
                  setOwnWeather(null);
                }}
              >
                {Object.entries(REGIONS).map(([key, { label }]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
              <small>Used to guess the weather. You can correct it next.</small>
            </label>
          </div>
        )}

        {step === 2 && (
          <>
            <p className="assumption">
              In {MONTH.format(new Date(`${trip.startDate}T00:00:00Z`))} it is usually{' '}
              <strong>
                {TEMPERATURE[usual.temperature].toLowerCase()}, {RAIN[usual.rain].toLowerCase()}
              </strong>
              . This is a general assumption, not a forecast. Change it if you know better.
            </p>
            <Choice
              legend="Temperature"
              name="temperature"
              options={TEMPERATURE}
              value={weather.temperature}
              onChange={(temperature) => setOwnWeather({ ...weather, temperature })}
            />
            <Choice
              legend="Rain"
              name="rain"
              options={RAIN}
              value={weather.rain}
              onChange={(rain) => setOwnWeather({ ...weather, rain })}
            />
          </>
        )}

        {step === 3 && (
          <>
            <Choice
              legend="Shooting"
              name="shooting"
              options={SHOOTING}
              value={trip.shooting}
              onChange={(shooting) => change({ shooting })}
            />
            <fieldset>
              <legend>How much to carry</legend>
              <div className="options three">
                {(Object.keys(LOAD) as TripInput['load'][]).map((key) => (
                  <label key={key} className="option">
                    <input
                      type="radio"
                      name="load"
                      checked={trip.load === key}
                      onChange={() => change({ load: key })}
                    />
                    <Words {...LOAD[key]} />
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="field">
              <span>Anything else? (optional)</span>
              <textarea
                rows={2}
                maxLength={500}
                value={trip.notes}
                placeholder="Night safari after dinner, carrying a toddler"
                onChange={(e) => change({ notes: e.target.value })}
              />
            </label>
            <p className="quiet small">
              {model.data?.model
                ? `Your answers, gear names and gear notes go to ${model.data.model.model} at ${model.data.model.host}. Prices, dates, serial numbers and places are not sent.`
                : 'No language model is set up, so the built-in rules make this list.'}
            </p>
            <Problem error={create.error} />
          </>
        )}

        <footer>
          {step > 0 && (
            <button type="button" className="button" onClick={() => setStep(step - 1)}>
              Back
            </button>
          )}
          <button className="button primary">{step < 3 ? 'Next' : 'Make packing list'}</button>
        </footer>
      </form>
    </>
  );
}

const Words = ({ label, hint }: { label: ReactNode; hint?: string }) => (
  <span className="words">
    <strong>{label}</strong>
    {hint && <small>{hint}</small>}
  </span>
);

function Choice<T extends string>(props: {
  legend: string;
  name: string;
  options: Record<T, string>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend>{props.legend}</legend>
      <div className="options three">
        {(Object.keys(props.options) as T[]).map((key) => (
          <label key={key} className="option">
            <input
              type="radio"
              name={props.name}
              checked={props.value === key}
              onChange={() => props.onChange(key)}
            />
            <Words label={props.options[key]} />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
