import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import './styles.css';
import { storage } from './api';
import { ToastHost } from './ui';
import { Home } from './screens/Home';
import { Ships } from './screens/Ships';
import { CreateGame } from './screens/CreateGame';
import { Join } from './screens/Join';
import { Game } from './screens/Game';
import { MinigameTester } from './screens/MinigameTester';

export type Route =
  | { name: 'home' }
  | { name: 'ships' }
  | { name: 'create' }
  | { name: 'join'; code?: string }
  | { name: 'game'; code: string; name_: string }
  | { name: 'tester' };

export type Nav = (r: Route) => void;

function initialRoute(): Route {
  const p = new URLSearchParams(location.search);
  const join = p.get('join');
  if (join) {
    history.replaceState(null, '', location.pathname);
    return { name: 'join', code: join.toUpperCase() };
  }
  return { name: 'home' };
}

function App() {
  const [route, setRoute] = useState<Route>(initialRoute);

  // Android-Zurück-Taste / Browser-Zurück führt zur Startseite.
  useEffect(() => {
    const onPop = () => setRoute((r) => (r.name === 'game' ? r : { name: 'home' }));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const nav: Nav = (r) => {
    if (r.name !== 'home') history.pushState(null, '');
    if (r.name === 'game') storage.setLastGame(r.code);
    setRoute(r);
    window.scrollTo(0, 0);
  };

  let screen;
  switch (route.name) {
    case 'home':
      screen = <Home nav={nav} />;
      break;
    case 'ships':
      screen = <Ships nav={nav} />;
      break;
    case 'create':
      screen = <CreateGame nav={nav} />;
      break;
    case 'join':
      screen = <Join nav={nav} code={route.code} />;
      break;
    case 'game':
      screen = <Game nav={nav} code={route.code} name={route.name_} />;
      break;
    case 'tester':
      screen = <MinigameTester nav={nav} />;
      break;
  }
  return (
    <>
      {screen}
      <ToastHost />
    </>
  );
}

render(<App />, document.getElementById('app')!);

if ('serviceWorker' in navigator && location.protocol === 'https:' && !location.hostname.includes('localhost')) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}
