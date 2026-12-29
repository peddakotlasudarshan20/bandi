import { OrbitControls } from '@react-three/drei';
import { Canvas, useThree } from '@react-three/fiber';
import { useLayoutEffect } from 'react';
import Cargo from './Cargo.jsx';
import Truck from './Truck.jsx';

// Zooms in when the space is wide and out when it is narrow, so the lorry always fits.
function FitLorry() {
  const { camera, size, invalidate } = useThree();
  useLayoutEffect(() => {
    camera.fov = Math.min(38, Math.max(24, 38 / (size.width / size.height)));
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size, invalidate]);
  return null;
}

// Drawn only when something changes (frameloop="demand"), which saves battery on phones.
export default function Scene({ crates, still }) {
  return (
    <Canvas
      shadows="percentage"
      frameloop="demand"
      dpr={[1, 2]}
      camera={{ position: [7.6, 5.4, 9.4], fov: 32 }}
      onCreated={({ gl }) => {
        // Sideways drags turn the lorry; up and down still scrolls the page on a phone.
        requestAnimationFrame(() => {
          gl.domElement.style.touchAction = 'pan-y';
        });
      }}
    >
      <hemisphereLight args={['#ffffff', '#c9b48a', 1.7]} />
      <directionalLight
        position={[6, 9, 5]}
        intensity={2.5}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
        shadow-normalBias={0.03}
      >
        <orthographicCamera attach="shadow-camera" args={[-7, 7, 7, -7, 1, 25]} />
      </directionalLight>
      <directionalLight position={[-6, 4, -4]} intensity={0.8} />
      <Truck />
      <Cargo crates={crates} still={still} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <shadowMaterial color="#5a3d00" opacity={0.32} />
      </mesh>
      <FitLorry />
      <OrbitControls
        target={[0, 1.45, 0]}
        enableZoom={false}
        enablePan={false}
        enableDamping={!still}
        minPolarAngle={0.7}
        maxPolarAngle={1.42}
      />
    </Canvas>
  );
}
