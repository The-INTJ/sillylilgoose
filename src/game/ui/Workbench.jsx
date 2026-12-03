'use client';
import { useState } from 'react';
import { taskCount } from '../regions.mjs';
import { ambientActors } from '../ambient.mjs';
import { houseCatalog } from '../house.mjs';
import { pondConnected } from '../experience.mjs';
import {
  catalog,
  displayed,
  equipLabel,
  devCommands,
  presets,
  questScript,
  spots,
  labels,
  frogPoses,
} from '../world.mjs';
export default function Workbench({ world, run, reportTask }) {
  const [target, setTarget] = useState('door'),
    [value, setValue] = useState(10),
    [item, setItem] = useState('seeds'),
    [priceItem, setPriceItem] = useState(catalog[0].id),
    [priceDraft, setPriceDraft] = useState('');
  const [steps, setSteps] = useState(JSON.stringify([{ type: 'inspect' }], null, 2)),
    [report, setReport] = useState('');
  async function execute(commands) {
    try {
      const r = await run(commands);
      setReport(JSON.stringify(r.results, null, 2));
    } catch (e) {
      setReport(JSON.stringify(e.data || { error: e.message }, null, 2));
    }
  }
  const [simulating, setSimulating] = useState(false);
  const [completionId, setCompletionId] = useState('');
  async function simulate() {
    setSimulating(true);
    const id = completionId || crypto.randomUUID();
    setCompletionId(id);
    try {
      const receipt = await reportTask(id);
      setReport(JSON.stringify(receipt, null, 2));
      setCompletionId('');
    } catch (e) {
      setReport(e.message);
    } finally {
      setSimulating(false);
    }
  }
  const one = (type, props = {}) => execute([{ type, ...props }]);
  return (
    <div className="workbench">
      <p className="muted">
        sandbox save · level {world.level} · {world.area} [{world.pos.join(', ')}]
      </p>
      {world.roadmapPreview && <fieldset>
        <legend>task milestones</legend>
        <span>{taskCount(world)} recorded tasks</span>
        <button disabled={simulating} onClick={simulate}>simulate one task</button>
      </fieldset>}
      <fieldset>
        <legend>character</legend>
        <select
          aria-label="destination"
          value={Object.hasOwn(spots[world.area], target) ? target : 'door'}
          onChange={(e) => setTarget(e.target.value)}
        >
          {Object.keys(spots[world.area]).map((id) => (
            <option key={id} value={id}>
              {labels[id]}
            </option>
          ))}
        </select>
        <button
          onClick={() =>
            one('walk', { target: Object.hasOwn(spots[world.area], target) ? target : 'door' })
          }
        >
          walk there
        </button>
        <button
          onClick={() =>
            one('interact', { target: Object.hasOwn(spots[world.area], target) ? target : 'door' })
          }
        >
          interact
        </button>
        <label>
          pose{' '}
          <select value={world.pose} onChange={(e) => one('pose', { value: e.target.value })}>
            {frogPoses.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <button onClick={() => one('jump')}>jump</button>
        {['collisions', 'showGrid', 'hearthLit', 'agentConnected'].map((key) => (
          <label key={key}>
            <input
              type="checkbox"
              checked={
                key === 'agentConnected' ? pondConnected(world) : world[key] ?? key === 'hearthLit'
              }
              onChange={(e) => one('toggle', { key, value: e.target.checked })}
            />
            {
              {
                showGrid: 'show grid',
                hearthLit: 'hearth lit',
                collisions: 'collisions',
                agentConnected: 'Claude connected',
              }[key]
            }
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>idle moments</legend>
        {ambientActors.map((actor) => (
          <button
            key={actor}
            onClick={() => one('ambience', { target: actor })}
            disabled={
              ((actor === 'book' || actor === 'fire') && world.area !== 'cottage') ||
              (actor === 'fire' && world.hearthLit === false) ||
              (actor === 'frog' &&
                (world.area !== 'pond' || (!world.bedsPlaced && !displayed(world, 'frog'))))
            }
          >
            {
              {
                player: 'player frog idle',
                frog: 'pond frog idle',
                fire: 'ember pop',
                book: 'spin the book',
              }[actor]
            }
          </button>
        ))}
      </fieldset>
      <fieldset>
        <legend>time & supplies</legend>
        <button onClick={() => one('advance', { seconds: 30 })}>advance 30 seconds</button>
        <input
          type="number"
          aria-label="amount"
          min={0}
          max={99999}
          value={value}
          onChange={(e) => setValue(Number(e.target.value))}
        />
        <button onClick={() => one('points', { value })}>set points</button>
        <select aria-label="inventory item" value={item} onChange={(e) => setItem(e.target.value)}>
          {Object.keys(world.inventory).map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <button onClick={() => one('inventory', { item, value })}>set quantity</button>
      </fieldset>
      <fieldset>
        <legend>upgrades</legend>
        <label>
          price tag
          <select
            value={priceItem}
            onChange={(e) => {
              setPriceItem(e.target.value);
              setPriceDraft('');
            }}
          >
            {catalog.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} · {world.prices?.[item.id] ?? 'N/A'}
              </option>
            ))}
          </select>
        </label>
        <input
          type="number"
          aria-label="sandbox price"
          min="0"
          step="1"
          placeholder="N/A"
          value={priceDraft}
          onChange={(e) => setPriceDraft(e.target.value)}
        />
        <button
          disabled={
            priceDraft !== '' &&
            (!Number.isSafeInteger(Number(priceDraft)) || Number(priceDraft) < 0)
          }
          onClick={() =>
            one('prices', {
              prices: { [priceItem]: priceDraft === '' ? null : Number(priceDraft) },
            })
          }
        >
          {priceDraft === '' ? 'clear sandbox price' : 'set sandbox price'}
        </button>
        {catalog.map((i) => (
          <button
            key={i.id}
            onClick={() =>
              world.owned.includes(i.id)
                ? one('decorate', { item: i.id, show: !displayed(world, i.id) })
                : one('unlock', { item: i.id })
            }
          >
            {world.owned.includes(i.id)
              ? equipLabel(world, i) + ' '
              : 'unlock '}
            {i.name}
          </button>
        ))}
      </fieldset>
      <fieldset>
        <legend>house furnishings</legend>
        {houseCatalog(world).map((item) => (
          <button
            key={item.id}
            disabled={item.unlocked || Boolean(item.region)}
            onClick={() => one('unlock', { item: item.id })}
          >
            {item.unlocked ? 'available' : 'unlock'} · {item.name}
          </button>
        ))}
      </fieldset>
      <fieldset>
        <legend>quest presets & snapshots</legend>
        {presets.map((name) => (
          <button key={name} onClick={() => one('preset', { name })}>
            {name}
          </button>
        ))}
        <button onClick={() => one('snapshot')}>save snapshot</button>
        <button onClick={() => one('restore')}>restore snapshot</button>
      </fieldset>
      <fieldset>
        <legend>script runner</legend>
        <button onClick={() => setSteps(JSON.stringify(questScript, null, 2))}>
          load the first lily
        </button>
        <textarea
          aria-label="JSON script"
          rows={6}
          value={steps}
          onChange={(e) => setSteps(e.target.value)}
        />
        <button
          onClick={() => {
            try {
              execute(JSON.parse(steps));
            } catch {
              setReport('invalid JSON');
            }
          }}
        >
          run script
        </button>
        <details>
          <summary>command reference</summary>
          <pre>{JSON.stringify(devCommands, null, 2)}</pre>
        </details>
      </fieldset>
      {report && <pre aria-live="polite">{report}</pre>}
    </div>
  );
}
