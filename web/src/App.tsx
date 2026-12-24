import {
  CameraIcon,
  GaugeIcon,
  MapPinIcon,
  MoonIcon,
  SuitcaseRollingIcon,
  SunIcon,
} from '@phosphor-icons/react';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router';
import { useGear, usePlaces, useTrips } from './api.ts';
import { isOver } from './format.ts';
import { GearPage } from './GearPage.tsx';
import { NewTrip } from './NewTrip.tsx';
import { Overview } from './Overview.tsx';
import { PlacesPage } from './PlacesPage.tsx';
import { TripPage } from './TripPage.tsx';
import { TripsPage } from './TripsPage.tsx';
import { Notice, PageHead, SharedContext } from './ui.tsx';

export function App() {
  const [hidden, setHidden] = useState(() => localStorage.getItem('hideAmounts') === 'yes');
  const [{ notice, brief }, show] = useState<{ notice: ReactNode; brief: boolean }>({
    notice: null,
    brief: false,
  });
  const setNotice = useCallback((notice: ReactNode, brief = false) => show({ notice, brief }), []);
  const { pathname } = useLocation();
  const gear = useGear();
  const places = usePlaces();
  const trips = useTrips();

  useEffect(() => localStorage.setItem('hideAmounts', hidden ? 'yes' : 'no'), [hidden]);
  useEffect(() => {
    // Braces matter: scrollTo returns a promise in current Chrome, and React would call it as a cleanup.
    scrollTo(0, 0);
    setNotice(null);
  }, [pathname, setNotice]);
  const shared = useMemo(
    () => ({ hidden, setHidden, notice, setNotice, brief }),
    [hidden, notice, setNotice, brief],
  );

  const sections = [
    { to: '/', label: 'Overview', icon: GaugeIcon },
    { to: '/gear', label: 'Gear', icon: CameraIcon, total: gear.data?.length },
    { to: '/places', label: 'Places', icon: MapPinIcon, total: places.data?.length },
    {
      to: '/trips',
      label: 'Trips',
      icon: SuitcaseRollingIcon,
      total: trips.data?.filter((t) => !isOver(t)).length,
    },
  ];

  return (
    <SharedContext value={shared}>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <div className="rail">
        <Link to="/" className="wordmark">
          gearcheck
        </Link>
        <nav aria-label="Main">
          {sections.map(({ to, label, icon: Icon, total }) => (
            <NavLink key={to} to={to} end={to === '/'}>
              <Icon aria-hidden weight="bold" />
              <span>{label}</span>
              {total ? <span className="total">{total}</span> : null}
            </NavLink>
          ))}
        </nav>
        <ThemeButton />
      </div>
      <main id="main" tabIndex={-1}>
        <Notice />
        <Routes>
          <Route path="/" element={<Overview />} />
          <Route path="/gear" element={<GearPage />} />
          <Route path="/places" element={<PlacesPage />} />
          <Route path="/trips" element={<TripsPage />} />
          <Route path="/trips/new" element={<NewTrip />} />
          <Route path="/trips/:id" element={<TripPage />} />
          <Route
            path="*"
            element={
              <>
                <PageHead title="Page not found" />
                <p>
                  Nothing lives at this address. <Link to="/">Go to the overview</Link>.
                </p>
              </>
            }
          />
        </Routes>
      </main>
    </SharedContext>
  );
}

function ThemeButton() {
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
    <button type="button" className="theme" onClick={change}>
      {dark ? <SunIcon aria-hidden weight="bold" /> : <MoonIcon aria-hidden weight="bold" />}
      <span>
        {dark ? 'Light' : 'Dark'}
        <span className="sr"> theme</span>
      </span>
    </button>
  );
}
