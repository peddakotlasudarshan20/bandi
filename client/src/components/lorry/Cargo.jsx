import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Color, Object3D } from 'three';
import { CRATES, GRID } from '../../lib/crates.js';
import { crateSide } from './paint.js';

const CROP_COLORS = {
  Tomato: '#e0301e',
  'Green chilli': '#3f9b35',
  Onion: '#b0496f',
  Potato: '#b98a4e',
  Beans: '#5fae3a',
  Brinjal: '#5b2a78',
  Cabbage: '#a9cf8a',
  Cauliflower: '#f3eeda',
  Carrot: '#ee7a22',
  Capsicum: '#2f8f3a',
  Okra: '#6b9b37',
  Cucumber: '#4f8a34',
  Garlic: '#efe6ee',
  Ginger: '#cda766',
  Banana: '#f2cf3b',
  Mango: '#f5a623',
  Watermelon: '#1f5c38',
};
const PER_CRATE = 6;
const STEP = { x: 0.59, y: 0.35, z: 0.53 };
const DROP_FROM = 2.6;

const spot = (i) => {
  const layer = GRID.up * GRID.across;
  const along = Math.floor(i / layer);
  const up = Math.floor((i % layer) / GRID.across);
  const across = i % GRID.across;
  return [1.42 - along * STEP.x, 1.31 + up * STEP.y, (across - (GRID.across - 1) / 2) * STEP.z];
};

// Fixed small offsets, so the produce looks tipped in by hand but never jumps between renders.
const jitter = (n) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s) - 0.5;
};

const helper = new Object3D();
const color = new Color();

export default function Cargo({ crates, still }) {
  const boxes = useRef();
  const produce = useRef();
  const invalidate = useThree((state) => state.invalidate);
  const texture = useMemo(crateSide, []);
  // How far each crate is above its place. Infinity means it is not on the lorry.
  const lift = useRef(new Float32Array(CRATES).fill(Infinity));

  const place = (i) => {
    const up = lift.current[i];
    const [x, y, z] = spot(i);
    const shown = up !== Infinity;
    helper.position.set(x, y + (shown ? up : 0), z);
    helper.scale.setScalar(shown ? 1 : 0);
    helper.updateMatrix();
    boxes.current.setMatrixAt(i, helper.matrix);
    for (let p = 0; p < PER_CRATE; p += 1) {
      const n = i * PER_CRATE + p;
      helper.position.set(
        x + ((p % 3) - 1) * 0.165 + jitter(n) * 0.05,
        y + (shown ? up : 0) + 0.15 + jitter(n + 900) * 0.03,
        z + (p < 3 ? -0.11 : 0.11) + jitter(n + 500) * 0.05,
      );
      helper.scale.setScalar(shown ? 1 + jitter(n + 300) * 0.2 : 0);
      helper.updateMatrix();
      produce.current.setMatrixAt(n, helper.matrix);
    }
  };

  useLayoutEffect(() => {
    let added = 0;
    for (let i = 0; i < CRATES; i += 1) {
      const crate = crates[i];
      if (!crate) lift.current[i] = Infinity;
      else if (lift.current[i] === Infinity) {
        lift.current[i] = still ? 0 : DROP_FROM + added * 0.12;
        added += 1;
      }
      if (crate) {
        boxes.current.setColorAt(i, color.set(crate.color));
        color.set(CROP_COLORS[crate.crop] ?? CROP_COLORS.Tomato);
        for (let p = 0; p < PER_CRATE; p += 1) produce.current.setColorAt(i * PER_CRATE + p, color);
      }
      place(i);
    }
    for (const mesh of [boxes.current, produce.current]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    invalidate();
  }, [crates, still, invalidate]);

  useFrame((_, delta) => {
    let moving = false;
    const fall = Math.min(delta, 0.05) * 9;
    for (let i = 0; i < CRATES; i += 1) {
      if (lift.current[i] > 0 && lift.current[i] !== Infinity) {
        lift.current[i] = Math.max(0, lift.current[i] - fall);
        place(i);
        moving = true;
      }
    }
    if (moving) {
      boxes.current.instanceMatrix.needsUpdate = true;
      produce.current.instanceMatrix.needsUpdate = true;
      invalidate();
    }
  });

  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <>
      <instancedMesh ref={boxes} args={[null, null, CRATES]} castShadow receiveShadow frustumCulled={false}>
        <boxGeometry args={[0.55, 0.32, 0.49]} />
        <meshStandardMaterial map={texture} roughness={0.6} />
      </instancedMesh>
      <instancedMesh ref={produce} args={[null, null, CRATES * PER_CRATE]} frustumCulled={false}>
        <sphereGeometry args={[0.1, 10, 8]} />
        <meshStandardMaterial roughness={0.35} />
      </instancedMesh>
    </>
  );
}
