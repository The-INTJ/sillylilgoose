'use client';
import Image from 'next/image';
import { useState } from 'react';
import { Flower2, Sprout, ShoppingBasket } from 'lucide-react';
import { regionOpen } from '../regions.mjs';
import { catalog, decorSlots, displayed, equipLabel } from '../world.mjs';

export default function Keepsakes({ world, busy, act, onShop }) {
  const [slot, setSlot] = useState('');
  const [query, setQuery] = useState('');
  const collection = catalog.filter((item) => world.owned.includes(item.id));
  const matches = collection.filter(
    (item) =>
      (!slot || item.slot === slot) && item.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <h3>little keepsakes</h3>
      {regionOpen(world, 'hollow') && (
        <label>Eddy’s skin
          <select aria-label="Eddy’s skin" disabled={busy} value={world.regionStyles?.skin ?? ''}
            onChange={(e) => act({ type: 'style', slot: 'skin', value: e.target.value || null })}>
            <option value="">original mint</option><option value="ember">ember</option>
          </select>
        </label>
      )}
      {collection.length > 0 && (
        <>
          <label>
            find a keepsake
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <label>
            where it belongs
            <select value={slot} onChange={(e) => setSlot(e.target.value)}>
              <option value="">everywhere</option>
              {Object.entries(decorSlots).map(([id, title]) => (
                <option key={id} value={id}>
                  {title}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      {matches.map((item) => (
        <div key={item.id} className="shopItem">
          {item.thumbnail ? (
            <Image
              unoptimized
              width={48}
              height={48}
              className="swatch"
              src={item.thumbnail}
              alt=""
            />
          ) : (
            <Flower2 />
          )}
          <div>
            <strong>{item.name}</strong>
            <p>{decorSlots[item.slot]}</p>
          </div>
          <button
            disabled={busy}
            aria-label={equipLabel(world, item) + ' ' + item.name}
            onClick={() =>
              act({ type: 'decorate', item: item.id, show: !displayed(world, item.id) })
            }
          >
            {equipLabel(world, item)}
          </button>
        </div>
      ))}
      {!matches.length && (
        <p>
          {collection.length
            ? 'no keepsakes here just yet.'
            : 'a little room for treasures from pond provisions.'}
        </p>
      )}
      <h3>gathered things</h3>
      {Object.entries(world.inventory).map(([id, n]) => (
        <div className="row" key={id}>
          <Sprout size={17} />
          <strong>{id === 'beds' ? 'woven lily beds' : id}</strong>
          <b>{n}</b>
        </div>
      ))}
      <button className="primary" onClick={onShop}>
        <ShoppingBasket size={16} /> pond provisions
      </button>
    </>
  );
}
