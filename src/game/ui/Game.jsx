'use client';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import { Component, useCallback, useEffect, useRef, useState } from 'react';
import {
  browserLocalPersistence,
  onAuthStateChanged,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { auth } from '@lib/firebase';
import {
  ChevronRight,
  CircleHelp,
  PaintRoller,
  Coins,
  Flower2,
  Leaf,
  House,
  Mail,
  MapPin,
  MoonStar,
  PackageOpen,
  Settings2,
  Sprout,
  Wrench,
  X,
} from 'lucide-react';
import { catalog, catalogFor, roadmapFor, spots, labels, near, objective, verb } from '../world.mjs';
import { regions, regionOpen, regionFor } from '../regions.mjs';
import Workbench from './Workbench';
import { useTravel } from './useTravel';
import { experienceFor, PLAYER_NAME, pondConnected } from '../experience.mjs';
import Keepsakes from './Keepsakes';
import HouseStudio from './HouseStudio';
import { furnishing, roomForArea, roomSelection } from '../house.mjs';
import PondLetter from './PondLetter';
import { useGameAudio } from './useGameAudio';
import './game.css';
const WorldScene = dynamic(() => import('./WorldScene'), {
  ssr: false,
  loading: () => <div className="sceneLoading">opening the cottage…</div>,
});
const locationName = { cottage: 'hearthside cottage', pond: 'little lantern pond' };
const tabs = {
  connect: 'a little help from Claude',
  journal: 'field journal',
  pockets: 'my pockets',
  house: 'decorate the room',
  shop: 'pond provisions',
  places: 'nearby places',
  settings: 'settings',
  mail: 'letters',
  dev: 'testing workbench',
};
class SceneBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className="sceneLoading">use nearby places to explore the world</div>
    ) : (
      this.props.children
    );
  }
}
async function api(path, body) {
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;
  const response = await fetch('/api/v1/' + path, {
    method: body === undefined ? 'GET' : 'POST',
    cache: 'no-store',
    headers: {
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = await response.json();
  if (!response.ok) {
    const e = new Error(data.error || 'could not open the world');
    e.status = response.status;
    e.data = data;
    throw e;
  }
  return data;
}
function UnsetPrice({ item }) {
  const [open, setOpen] = useState(false);
  const hint = 'price-tip-' + item.id;
  return (
    <span
      className="priceTag"
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') setOpen(true);
      }}
      onPointerLeave={() => setOpen(false)}
    >
      <button
        aria-label={'N/A, price information for ' + item.name}
        aria-describedby={open ? hint : undefined}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen(true)}
        onKeyDown={(e) => {
          if (open && e.key === 'Escape') {
            e.stopPropagation();
            setOpen(false);
          }
        }}
      >
        N/A <CircleHelp size={13} />
      </button>
      {open && (
        <span id={hint} role="tooltip">
          connect with Claude to price this keepsake in your task points.
        </span>
      )}
    </span>
  );
}
function Letters({ latest, onShop, player }) {
  const [items, setItems] = useState(latest ? [latest] : []),
    [more, setMore] = useState(false),
    [error, setError] = useState('');
  useEffect(() => {
    let mounted = true;
    if (player)
      api('earnings')
        .then((r) => {
          if (mounted) {
            setItems(r.items);
            setMore(r.hasMore);
          }
        })
        .catch((e) => {
          if (mounted) setError(e.message);
        });
    return () => {
      mounted = false;
    };
  }, [player]);
  async function older() {
    try {
      const r = await api('earnings?before=' + items.at(-1).number);
      setItems([...items, ...r.items]);
      setMore(r.hasMore);
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <>
      {items.map((receipt) => (
        <article key={receipt.id} className="letter">
          <Mail size={18} />
          <h3>{receipt.label || 'a task well done'}</h3>
          <p>
            +{receipt.points} points · {new Date(receipt.at).toLocaleDateString()}
          </p>
          {receipt.newlyUnlocked?.length > 0 && (
            <p>
              unlocked for your house ·{' '}
              {receipt.newlyUnlocked.map((id) => furnishing(id)?.name ?? id).join(', ')}
            </p>
          )}
          {receipt.newlyAffordable.length > 0 && (
            <p>
              within reach:{' '}
              {receipt.newlyAffordable
                .map((id) => catalog.find((i) => i.id === id)?.name)
                .join(', ')}
            </p>
          )}
        </article>
      ))}
      {!items.length && <p>the next time a task earns points, a letter will be here.</p>}
      {more && <button onClick={older}>older letters</button>}
      {error && <p role="alert">{error}</p>}
      <button onClick={onShop}>visit pond provisions</button>
    </>
  );
}
function Login({ preview, onEnter, error, setError }) {
  const [dev, setDev] = useState(false),
    [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (preview) {
        await api('preview', { role: dev ? 'tester' : 'player', password });
        await onEnter();
      } else {
        await setPersistence(auth, browserLocalPersistence);
        await signInWithEmailAndPassword(
          auth,
          dev ? email : process.env.NEXT_PUBLIC_GOOSE_PLAYER_EMAIL || 'adeline@email.com',
          password,
        );
      }
    } catch (err) {
      setError(err.code?.startsWith('auth/') ? 'check your email and password' : err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="goose loginScene">
      <div
        className="loginArt"
        role="img"
        aria-label="Eddy asleep on his berry quilt beside a pond window"
      />
      <form className="loginCard" onSubmit={submit}>
        <div className="imprint">
          <Leaf size={16} /> silly lil goose
        </div>
        <h1>
          little lantern
          <br />
          pond
        </h1>
        <p>{dev ? 'open your testing cottage' : `${PLAYER_NAME} is home. He saved you a spot.`}</p>
        {dev && !preview && (
          <label>
            email
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
            />
          </label>
        )}
        {(!preview || dev) && (
          <label>
            password
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
        )}
        <button className="primary" disabled={busy}>
          {busy ? 'opening…' : dev ? 'enter sandbox' : 'come inside'} <ChevronRight size={16} />
        </button>
        <button
          type="button"
          className="quiet"
          onClick={() => {
            setDev((v) => !v);
            setError('');
          }}
        >
          {dev ? 'player login' : 'developer login'}
        </button>
        {error && <p role="alert">{error}</p>}
      </form>
    </main>
  );
}

export default function Game() {
  const [world, setWorld] = useState(null),
    [role, setRole] = useState(null),
    [preview, setPreview] = useState(false),
    [ready, setReady] = useState(false);
  const [error, setError] = useState(''),
    [speech, setSpeech] = useState(''),
    [panel, setPanelState] = useState(''),
    [selected, setSelected] = useState(null),
    [now, setNow] = useState(Date.now);
  const [reduced, setReduced] = useState(false),
    [busy, setBusy] = useState(false);
  const { audio, prefs, adjust } = useGameAudio(world?.area);
  const experience = experienceFor(role);
  const setPanel = useCallback(
    (id) => setPanelState(experience.panels.includes(id) ? id : ''),
    [experience],
  );
  const [lastStudioSelection, selectStudio] = useState({ section: 'floor', spot: 'entry' });
  const room = roomForArea(world?.area);
  const studioSelection = roomSelection(room, lastStudioSelection);
  const studioOpen = panel === 'house' && Boolean(room);
  const lock = useRef(false),
    writes = useRef(Promise.resolve()),
    interacting = useRef(false),
    current = useRef(null),
    generation = useRef(0),
    drawerRef = useRef(null),
    lastFocus = useRef(null);
  const update = useCallback(
    (w) => {
      if (!current.current || w.revision >= current.current.revision) {
        if (
          current.current &&
          w.latestAward?.id &&
          current.current.latestAward?.id !== w.latestAward.id
        )
          audio.current?.play('letter');
        current.current = w;
        setWorld(w);
      }
    },
    [audio],
  );
  const enter = useCallback(async () => {
    const serial = ++generation.current;
    current.current = null;
    setWorld(null);
    setPanelState('');
    setError('');
    try {
      const data = await api('world');
      if (serial !== generation.current) return;
      if (
        experienceFor(data.role).recoverPet &&
        data.world.legacy?.stage !== 'hatched'
      ) {
        let local = null;
        try {
          local = JSON.parse(localStorage.getItem('pet-state:current') || 'null');
        } catch {}
        try {
          const migration = await api('migration', { local });
          if (migration.imported) data.world = (await api('world')).world;
        } catch {
          setError('pet history is waiting to sync. reopen settings to retry.');
        }
      }
      if (experienceFor(data.role).startAtHome && !sessionStorage.getItem('goose-awake')) {
        if (data.world.area !== 'cottage' || data.world.pose !== 'sleep') {
          try {
            data.world = (await api('play', { type: 'home', revision: data.world.revision })).world;
          } catch (e) {
            if (e.status !== 409) throw e;
            data.world = (await api('world')).world;
          }
        }
        sessionStorage.setItem('goose-awake', '1');
      }
      if (serial === generation.current) {
        setRole(data.role);
        update(data.world);
      }
    } catch (err) {
      if (err.status !== 401 && serial === generation.current) setError(err.message);
    } finally {
      if (serial === generation.current) setReady(true);
    }
  }, [update]);
  useEffect(() => {
    let disposed = false,
      unsubscribe;
    api('help')
      .then(async (data) => {
        if (disposed) return;
        setPreview(data.preview);
        if (data.preview) {
          await enter();
          return;
        }
        unsubscribe = onAuthStateChanged(auth, () => {
          if (!disposed) enter();
        });
      })
      .catch((e) => {
        if (!disposed) {
          setReady(true);
          setError(e.message);
        }
      });
    return () => {
      disposed = true;
      unsubscribe?.();
    };
  }, [enter]);
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => setReduced(media.matches);
    change();
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);
  const active = Boolean(world);
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    const poll = async () => {
      if (lock.current || document.hidden) return;
      const serial = generation.current;
      try {
        const d = await api('world');
        if (!cancelled && serial === generation.current && !lock.current) update(d.world);
      } catch (e) {
        if (!cancelled) {
          if (e.status === 401 || e.status === 403) enter();
          else setError(e.message);
        }
      }
    };
    const timer = setInterval(poll, experience.pollMs),
      clock = setInterval(() => setNow(Date.now()), 1000);
    window.addEventListener('focus', poll);
    return () => {
      cancelled = true;
      clearInterval(timer);
      clearInterval(clock);
      window.removeEventListener('focus', poll);
    };
  }, [active, experience, update, enter]);
  useEffect(() => {
    if (!speech) return;
    const timer = setTimeout(() => setSpeech(''), Math.max(3300, speech.length * 65));
    return () => clearTimeout(timer);
  }, [speech]);
  useEffect(() => {
    if (!panel) return;
    lastFocus.current = document.activeElement;
    drawerRef.current?.focus();
    return () => lastFocus.current?.focus?.();
  }, [panel]);
  const act = useCallback(
    (cmd) => {
      const session = generation.current;
      const execute = async () => {
        if (session !== generation.current || !current.current) return;
        lock.current = true;
        if (!['move', 'greet'].includes(cmd.type)) setBusy(true);
        setError('');
        try {
          const send = () => api('play', { ...cmd, revision: current.current.revision });
          let r;
          try {
            r = await send();
          } catch (e) {
            if (cmd.type !== 'move' || e.status !== 409) throw e;
            update((await api('world')).world);
            r = await send();
          }
          if (session !== generation.current) return;
          update(r.world);
          if (!['walk', 'move', 'greet'].includes(cmd.type)) setSpeech(r.message);
          if (cmd.target === 'door' && cmd.type === 'interact') setSelected(null);
          if (cmd.target === 'mail' && cmd.type === 'interact') setPanel('mail');
          return r;
        } catch (e) {
          if (session !== generation.current) return;
          setError(e.message);
          if (e.status === 409) {
            try {
              update((await api('world')).world);
            } catch {}
          }
        } finally {
          lock.current = false;
          if (!['move', 'greet'].includes(cmd.type)) setBusy(false);
        }
      };
      const result = writes.current.then(execute);
      writes.current = result.catch(() => {});
      return result;
    },
    [update, setPanel],
  );
  const travel = useTravel({ world, current, act, panel });
  const walk = (pos) => {
    setSelected(null);
    travel.travelTo(pos);
  };
  const choose = (target) => {
    setPanel('');
    setSelected(target);
    travel.travelTo(spots[current.current.area][target]);
  };
  const visit = async (area) => {
    travel.stop();
    await travel.flush();
    if (await act(area === 'cottage' ? { type: 'home' } : { type: 'visit', area })) {
      setSelected(null);
      setPanel('');
    }
  };
  const pos = travel.nearPos ?? world?.pos;
  const closest =
    world &&
    Object.entries(spots[world.area])
      .filter(([, p]) => near(pos, p))
      .sort(
        (a, b) =>
          Math.hypot(a[1][0] - pos[0], a[1][1] - pos[1]) -
          Math.hypot(b[1][0] - pos[0], b[1][1] - pos[1]),
      )[0]?.[0];
  const target =
    world && selected && spots[world.area][selected] && near(pos, spots[world.area][selected])
      ? selected
      : closest;
  const interact = async (option) => {
    if (!target || interacting.current) return;
    interacting.current = true;
    try {
      travel.stop();
      await travel.flush();
      if (
        target === 'door' &&
        current.current.area === 'cottage' &&
        !pondConnected(current.current)
      ) {
        setPanel('connect');
        return;
      }
      await act({ type: 'interact', target, option });
    } finally {
      interacting.current = false;
    }
  };
  useEffect(() => {
    const key = (e) => {
      if (e.key === 'Escape') {
        setPanel('');
        return;
      }
      if (
        !world ||
        panel ||
        e.repeat ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)
      )
        return;
      if (e.key.toLowerCase() === 'e') {
        e.preventDefault();
        void interact();
      }
      if (e.key.toLowerCase() === 'j' && experience.panels.includes('journal')) setPanel('journal');
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  const run = async (steps) => {
    const r = await api('dev', { steps });
    update(r.world);
    return r;
  };
  const logout = async () => {
    try {
      sessionStorage.removeItem('goose-awake');
      if (preview) await api('preview', { logout: true });
      else await signOut(auth);
      await enter();
    } catch (e) {
      setError(e.message);
    }
  };
  if (!ready)
    return (
      <main className="goose loadingPage">
        <Leaf /> opening the cottage…
      </main>
    );
  if (!world) return <Login {...{ preview, error, setError }} onEnter={enter} />;
  const unread = Boolean(world.latestAward && world.latestAward.id !== world.seenAward);
  const title = locationName[world.area] ?? regionFor(world.area)?.name;
  return (
    <main
      className={
        'goose game ' +
        world.area +
        (experience.showDetails ? ' detailed' : ' discovery') +
        (studioOpen ? ' studioOpen' : '')
      }
    >
      <div className="canvasWrap">
        <SceneBoundary>
          <WorldScene
            world={world}
            driver={travel.driver}
            audio={audio}
            selected={selected}
            onSpot={choose}
            studio={studioOpen ? studioSelection : null}
            onStudioSpot={(spot) => selectStudio({ ...studioSelection, spot })}
            onWalk={walk}
            steer={travel.steer}
            jump={travel.jump}
            onGreet={(frog) => act({ type: 'greet', frog })}
            now={now}
            reduced={reduced}
          />
        </SceneBoundary>
      </div>
      <header className="gameHeader">
        {experience.showBrand && (
          <div className="brand">
            <span className="brandMark">
              <Leaf size={21} />
            </span>
            <span>little lantern pond</span>
          </div>
        )}
        <div className="headerTools">
          {regionFor(world.area) && (
            <button aria-label="return home" title="return home" onClick={() => visit('cottage')} disabled={busy}>
              <House size={18} />
            </button>
          )}
          {room && (
            <button
              aria-label="decorate the room"
              title="decorate the room"
              onClick={() => setPanel('house')}
            >
              <PaintRoller size={18} />
            </button>
          )}
          <button
            className="wallet"
            aria-label={'pond provisions, ' + world.balance + ' points'}
            onClick={() => setPanel('shop')}
          >
            <Coins size={17} />
            {experience.showDetails && world.balance}
          </button>
          <button aria-label="settings" title="settings" onClick={() => setPanel('settings')}>
            <Settings2 size={18} />
          </button>
          {experience.panels.includes('dev') && (
            <button
              aria-label="testing workbench"
              title="testing workbench"
              onClick={() => setPanel('dev')}
            >
              <Wrench size={18} />
            </button>
          )}
        </div>
      </header>
      <div className="placeHeading">
        <div className="imprint">
          <span className="rule" />
          {world.area === 'cottage' ? 'at home' : regionFor(world.area) ? 'out exploring' : 'in the garden'}
        </div>
        {experience.showDetails && <h1>{title}</h1>}
        <div className="frogName">
          <span className="levelDot" />
          {PLAYER_NAME}{experience.showDetails && <> <span>·</span> lv. {world.level}</>}
        </div>
      </div>
      {unread && experience.showDetails && world.area === 'cottage' && (
        <button className="mailNotice" onClick={() => choose('mail')}>
          <Mail size={17} /> a letter by the door
        </button>
      )}
      <div className="statusArea" aria-live="polite">
        {error ? (
          <button className="speech" onClick={() => setError('')}>
            {error} <X size={14} />
          </button>
        ) : speech ? (
          <p className="speech">{speech}</p>
        ) : null}
      </div>
      <footer className="playFooter">
        {experience.panels.includes('journal') && (
          <button className="questCard" onClick={() => setPanel('journal')}>
            <span className="questIcon">
              <Sprout size={21} />
            </span>
            <span>
              <small>field journal</small>
              <strong>{world.roadmapPreview && world.level >= 3 ? 'places & designs' : world.level >= 2 ? 'a frog at home' : 'the first lily'}</strong>
            </span>
            <ChevronRight size={15} />
          </button>
        )}
        <div className="actionBar">
          {target && (
            <button disabled={busy} className="primary interact" onClick={() => interact()}>
              {verb(world, target, now)} <kbd>E</kbd>
            </button>
          )}
          {target === 'hearth' && world.hearthLit !== false && (
            <button disabled={busy} className="interact" onClick={() => interact('extinguish')}>
              put out fire
            </button>
          )}
          <div className="toolShelf">
            <button aria-label="inventory" title="inventory" onClick={() => setPanel('pockets')}>
              <PackageOpen size={19} />
            </button>
          </div>
        </div>
      </footer>
      {panel && (
        <div className="backdrop" onClick={() => setPanel('')}>
          <section
            ref={drawerRef}
            tabIndex={-1}
            className="drawer"
            role="dialog"
            aria-modal={!studioOpen}
            aria-label={tabs[panel]}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (studioOpen || e.key !== 'Tab') return;
              const items = [
                ...e.currentTarget.querySelectorAll(
                  'button:not(:disabled), input, select, textarea, summary',
                ),
              ];
              if (!items.length) return;
              if (
                e.shiftKey &&
                (document.activeElement === items[0] || document.activeElement === e.currentTarget)
              ) {
                e.preventDefault();
                items.at(-1).focus();
              } else if (!e.shiftKey && document.activeElement === items.at(-1)) {
                e.preventDefault();
                items[0].focus();
              }
            }}
          >
            <header>
              <h2>{tabs[panel]}</h2>
              <button aria-label="close panel" onClick={() => setPanel('')}>
                <X size={20} />
              </button>
            </header>
            {panel === 'connect' && (
              <>
                {pondConnected(world) ? (
                  <>
                    <p>Claude found the pond. the door is open!</p>
                    <button onClick={() => setPanel('')}>back to the door</button>
                  </>
                ) : (
                  <PondLetter />
                )}
              </>
            )}
            {panel === 'journal' && (
              <>
                <div
                  className="journalArt"
                  role="img"
                  aria-label="Eddy resting in his cottage"
                />
                <h3>the first lily</h3>
                <p>{objective(world, now)}</p>
                <ol className="milestones">
                  {roadmapFor(world).map((r) => (
                    <li key={r.level}>
                      <small>
                        {r.status} · level {r.level}{r.tasks && ' · ' + r.tasks + ' tasks'}
                      </small>
                      <strong>{r.name}</strong>
                      <p>
                        {r.goal}. {r.reward}.
                      </p>
                      {r.status === 'open' && world.area !== r.area && (
                        <button disabled={busy} onClick={() => visit(r.area)}>visit {r.name}</button>
                      )}
                    </li>
                  ))}
                </ol>
              </>
            )}
            {panel === 'places' && (
              <>
                {world.roadmapPreview && regions.filter((r) => regionOpen(world, r.id) && world.area !== r.id).map((r) => (
                  <button className="row" key={r.id} disabled={busy} onClick={() => visit(r.id)}><MapPin size={17} /><strong>visit {r.name}</strong><ChevronRight size={16} /></button>
                ))}
                <p>choose a place to walk there, then use its action.</p>
                {Object.keys(spots[world.area]).map((id) => (
                  <button className="row" key={id} onClick={() => choose(id)}>
                    <MapPin size={17} />
                    <strong>{labels[id]}</strong>
                    <ChevronRight size={16} />
                  </button>
                ))}
              </>
            )}
            {panel === 'house' && (
              <HouseStudio
                {...{ world, room, act, busy, error }}
                selection={studioSelection}
                select={selectStudio}
              />
            )}
            {panel === 'pockets' && (
              <Keepsakes world={world} busy={busy} act={act} onShop={() => setPanel('shop')} />
            )}
            {panel === 'shop' && (
              <>
                <p>
                  <Coins size={16} /> {world.balance} task points
                </p>
                {catalogFor(world).map((i) => (
                  <div className="shopItem" key={i.id}>
                    {i.thumbnail ? (
                      <Image
                        unoptimized
                        className="swatch"
                        src={i.thumbnail}
                        width={48}
                        height={48}
                        alt=""
                      />
                    ) : (
                      <Flower2 />
                    )}
                    <div>
                      <strong>{i.name}</strong>
                      <p>{i.description}</p>
                    </div>
                    {!i.owned && i.price === null ? (
                      <UnsetPrice item={i} />
                    ) : (
                      <button
                        disabled={busy || i.owned || !i.affordable}
                        onClick={() => act({ type: 'buy', item: i.id, price: i.price })}
                      >
                        {i.owned ? 'owned' : i.price + ' pts'}
                      </button>
                    )}
                  </div>
                ))}
              </>
            )}
            {panel === 'mail' && (
              <Letters
                player={experience.readReceipts}
                latest={world.latestAward}
                onShop={() => setPanel('shop')}
              />
            )}
            {panel === 'settings' && (
              <>
                <fieldset className="soundSettings">
                  <legend>sound</legend>
                  <label>
                    <input
                      type="checkbox"
                      checked={prefs.muted}
                      onChange={(e) => adjust('muted', e.target.checked)}
                    />{' '}
                    mute all sound
                  </label>
                  {['music', 'effects'].map((key) => (
                    <label key={key}>
                      {key === 'music' ? 'music volume' : 'sound effects volume'}
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={prefs[key]}
                        onChange={(e) => adjust(key, Number(e.target.value))}
                      />
                      <output>{prefs[key]}%</output>
                    </label>
                  ))}
                </fieldset>
                <p>
                  <CircleHelp size={17} /> tap the floor or hold WASD / arrows to walk. on
                  touchscreens, hold Eddy and drag to steer. flick up and back to your
                  steering finger’s previous spot to jump. on a keyboard, press space. choose a map
                  pin to approach it, then press E or tap the action.
                </p>
                <p>
                  <MoonStar size={17} /> motion follows your device preference.
                </p>
                <button className="row" onClick={() => setPanel('pockets')}>
                  <PackageOpen size={17} /> inventory
                </button>
                <button className="row" onClick={() => setPanel('places')}>
                  <MapPin size={17} /> nearby places
                </button>
                <button className="row" onClick={enter}>
                  reload save & pet history
                </button>
                <button className="row" onClick={logout}>
                  sign out / switch login
                </button>
              </>
            )}
            {panel === 'dev' && experience.panels.includes('dev') && (
              <Workbench world={world} run={run} reportTask={async (completionId) => {
                const result = await api('earnings', { completionId, points: 0, task: { tags: ['preview'] } });
                update((await api('world')).world);
                return result.receipt;
              }} />
            )}
          </section>
        </div>
      )}
    </main>
  );
}
