import {
  CameraIcon,
  GaugeIcon,
  HeartIcon,
  MapPinIcon,
  SuitcaseRollingIcon,
  ToolboxIcon,
} from '@phosphor-icons/react';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router';
import { inUse, isOwned } from '../../server/src/lists.ts';
import { useGear, usePlaces, useTrips, useWishes } from './api.ts';
import { CamerasPage } from './CamerasPage.tsx';
import { isOver } from './format.ts';
import { GearPage } from './GearPage.tsx';
import { NewTrip } from './NewTrip.tsx';
import { Overview } from './Overview.tsx';
import { PlacesPage } from './PlacesPage.tsx';
import { TripPage } from './TripPage.tsx';
import { TripsPage } from './TripsPage.tsx';
import { Notice, PageHead, SharedContext, ThemeButton } from './ui.tsx';
import { WishlistPage } from './WishlistPage.tsx';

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
  const wishes = useWishes();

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
    { to: '/gear', label: 'Gear', icon: ToolboxIcon, total: gear.data?.filter(inUse).length },
    {
      to: '/cameras',
      label: 'Cameras',
      icon: CameraIcon,
      total: gear.data?.filter((g) => g.category === 'camera' && isOwned(g)).length,
    },
    { to: '/places', label: 'Places', icon: MapPinIcon, total: places.data?.length },
    {
      to: '/trips',
      label: 'Trips',
      icon: SuitcaseRollingIcon,
      total: trips.data?.filter((t) => !isOver(t)).length,
    },
    { to: '/wishlist', label: 'Wishlist', icon: HeartIcon, total: wishes.data?.length },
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
        <ThemeButton className="theme" />
      </div>
      <main id="main" tabIndex={-1}>
        {import.meta.env.MODE === 'demo' && (
          <p className="demo small">
            Demo with made-up gear. Your changes stay in this browser tab and are gone when you
            close it.
          </p>
        )}
        <Notice />
        <Routes>
          <Route path="/" element={<Overview />} />
          <Route path="/gear" element={<GearPage />} />
          <Route path="/cameras" element={<CamerasPage />} />
          <Route path="/places" element={<PlacesPage />} />
          <Route path="/trips" element={<TripsPage />} />
          <Route path="/trips/new" element={<NewTrip />} />
          <Route path="/trips/:id" element={<TripPage />} />
          <Route path="/wishlist" element={<WishlistPage />} />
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
        <footer className="source quiet small">
          gearcheck is free software under AGPL-3.0.{' '}
          <a href="https://github.com/artamus-dev/gearcheck">Source code</a>
        </footer>
      </main>
    </SharedContext>
  );
}
