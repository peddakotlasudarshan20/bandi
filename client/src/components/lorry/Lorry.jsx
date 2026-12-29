import { Component, lazy, Suspense, useMemo } from 'react';
import { cratesFor } from '../../lib/crates.js';
import { kg } from '../../lib/format.js';

const Scene = lazy(() => import('./Scene.jsx'));

const MINE = '#e2381f';
const OTHERS = ['#2b63c4', '#f2f4ee', '#1b8d5c', '#f39a1d', '#6fb6de', '#7a4fa3'];

// Gives each load a colour. The list beside the lorry uses the same ones.
export function colorLoads(loads) {
  let next = 0;
  return loads.map((load) => ({ ...load, color: load.isMine ? MINE : OTHERS[next++ % OTHERS.length] }));
}

const hasWebGL = (() => {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'));
  } catch {
    return false;
  }
})();

function FlatLorry({ loads, capacityKg }) {
  return (
    <div className="flat-lorry">
      {loads.map((load, i) => (
        <span key={load.id ?? i} style={{ width: `${(load.kg / capacityKg) * 100}%`, background: load.color }} />
      ))}
    </div>
  );
}

// If the 3D view fails on a phone, the page keeps working with a flat drawing.
class Fallback extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.flat : this.props.children;
  }
}

export default function Lorry({ loads, capacityKg }) {
  const crates = useMemo(() => cratesFor(loads, capacityKg), [loads, capacityKg]);
  const still = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const booked = loads.reduce((sum, load) => sum + load.kg, 0);
  const flat = <FlatLorry loads={loads} capacityKg={capacityKg} />;

  return (
    <div className="lorry" role="img" aria-label={`Lorry carrying ${kg(booked)} of ${kg(capacityKg)}`}>
      {hasWebGL ? (
        <Fallback flat={flat}>
          <Suspense fallback={<p className="lorry-wait">Loading the lorry</p>}>
            <Scene crates={crates} still={still} />
          </Suspense>
        </Fallback>
      ) : (
        flat
      )}
    </div>
  );
}
