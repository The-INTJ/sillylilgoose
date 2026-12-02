'use client';
import { useState } from 'react';
import { Check, LockKeyhole, RotateCw } from 'lucide-react';
import { available, furnishing, furnishings, roomLayout, roomSections } from '../house.mjs';
import './house-studio.css';

const tabs = { floor: 'furniture', wall: 'wall art', wallpaper: 'wallpaper' };
function Tile({ item, locked, selected, disabled, onClick }) {
  const sample = item.sample ?? item.texture;
  return (
    <button
      className="furnishingTile"
      disabled={disabled || locked}
      onClick={onClick}
      aria-pressed={selected}
    >
      <span
        className={'sample ' + (item.kind === 'wallpaper' ? 'samplePaper' : '')}
        style={sample ? { backgroundImage: 'url(' + sample + ')' } : undefined}
      >
        {selected && <Check className="sampleMark" size={17} />}
      </span>
      <strong>{item.name}</strong>
      {locked && (
        <span className="unlockHint">
          <LockKeyhole size={12} /> {item.hint}
        </span>
      )}
    </button>
  );
}

export default function HouseStudio({ world, room, selection, select, busy, act, error }) {
  const [status, setStatus] = useState('');
  const [destination, setDestination] = useState('');
  if (!room) return <p>visit a room to decorate it.</p>;
  const { section, spot: selectedId } = selection;
  const layout = roomLayout(world, room);
  const spots = room.spots.filter((s) => s.kind === section);
  const spot = spots.find((s) => s.id === selectedId) ?? spots[0];
  const piece = layout.pieces[spot?.id];
  const item = furnishing(piece?.item);
  const empty = spots.filter((s) => !layout.pieces[s.id]);
  const to = empty.find((s) => s.id === destination)?.id ?? empty[0]?.id;
  async function change(action, fields) {
    setStatus('');
    const result = await act({ type: 'arrange', action, room: room.id, spot: spot?.id, ...fields });
    if (result) {
      setStatus(result.message);
      if (action === 'move') select({ section, spot: to });
    }
  }
  const choose = (next) => {
    setStatus('');
    select(next);
  };
  const choices = furnishings.filter((i) => i.kind === section);
  return (
    <div className="houseStudio">
      <p className="roomAddress">
        {room.name} <span>·</span> {room.floor}
      </p>
      <div className="studioTabs" role="group" aria-label="decoration category">
        {roomSections(room).map((key) => (
          <button
            key={key}
            aria-pressed={section === key}
            onClick={() =>
              choose({ section: key, spot: room.spots.find((s) => s.kind === key)?.id })
            }
          >
            {tabs[key]}
          </button>
        ))}
      </div>
      {spot && (
        <label className="studioField">
          placement
          <select
            aria-label="placement"
            value={spot.id}
            onChange={(e) => choose({ section, spot: e.target.value })}
          >
            {spots.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} · {furnishing(layout.pieces[s.id]?.item)?.name ?? 'empty'}
              </option>
            ))}
          </select>
        </label>
      )}
      {piece && (
        <section className="pieceControls" aria-label={'edit ' + item.name}>
          <h3>{item.name}</h3>
          <div className="pieceActions">
            {spot.kind === 'floor' && (
              <button disabled={busy} onClick={() => change('rotate')}>
                <RotateCw size={15} /> rotate
              </button>
            )}
            <button disabled={busy} onClick={() => change('remove')}>
              put away
            </button>
          </div>
          {empty.length > 0 && (
            <div className="movePiece">
              <label className="studioField">
                move to
                <select
                  aria-label="move to"
                  value={to}
                  onChange={(e) => setDestination(e.target.value)}
                >
                  {empty.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              <button disabled={busy} onClick={() => change('move', { to })}>
                move
              </button>
            </div>
          )}
          {item.model === 'chair' && (
            <label className="studioField">
              seat fabric
              <select
                aria-label="seat fabric"
                value={piece.finish ?? ''}
                disabled={busy}
                onChange={(e) => change('finish', { item: e.target.value || null })}
              >
                <option value="">sage linen</option>
                {furnishings
                  .filter((i) => i.kind === 'upholstery' && i.model === item.model)
                  .map((i) => (
                    <option key={i.id} value={i.id} disabled={!available(world, i)}>
                      {i.name}
                      {available(world, i) ? '' : ' · ' + i.hint}
                    </option>
                  ))}
              </select>
            </label>
          )}
        </section>
      )}
      {!piece && (
        <>
          <h3>{section === 'wallpaper' ? 'wall finishes' : 'place a piece'}</h3>
          <div className="furnishingGrid">
            {section === 'wallpaper' && (
              <Tile
                item={{ id: 'original', name: 'cottage cream' }}
                disabled={busy || !layout.wallpaper}
                selected={!layout.wallpaper}
                onClick={() => change('paper', { item: null })}
              />
            )}
            {choices.map((i) => (
              <Tile
                key={i.id}
                item={i}
                locked={!available(world, i)}
                disabled={busy}
                selected={layout.wallpaper === i.id}
                onClick={() => change(section === 'wallpaper' ? 'paper' : 'place', { item: i.id })}
              />
            ))}
          </div>
        </>
      )}
      <p className="studioStatus" role="status">
        {error || status}
      </p>
    </div>
  );
}
