import { RoundedBox } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { nameBoard, PAINT, sidePanel, tailgate } from './paint.js';

const Paint = ({ color, ...props }) => <meshStandardMaterial color={color} roughness={0.42} metalness={0.08} {...props} />;

function Box({ size, color, children, ...props }) {
  return (
    <mesh castShadow receiveShadow {...props}>
      <boxGeometry args={size} />
      {children ?? <Paint color={color} />}
    </mesh>
  );
}

function Wheel({ x, z }) {
  return (
    <group position={[x, 0.55, z]} rotation={[Math.PI / 2, 0, 0]}>
      <mesh castShadow>
        <cylinderGeometry args={[0.55, 0.55, 0.34, 32]} />
        <meshStandardMaterial color="#20232b" roughness={0.9} />
      </mesh>
      <mesh>
        <cylinderGeometry args={[0.32, 0.32, 0.36, 24]} />
        <Paint color={PAINT.yellow} />
      </mesh>
      <mesh>
        <cylinderGeometry args={[0.13, 0.13, 0.42, 16]} />
        <Paint color={PAINT.red} />
      </mesh>
    </group>
  );
}

function Cab({ board }) {
  const glass = <meshStandardMaterial color="#1d3247" roughness={0.12} metalness={0.4} />;
  return (
    <group position={[2.85, 0, 0]}>
      <RoundedBox args={[1.75, 1.2, 2.2]} radius={0.1} position={[0, 1.4, 0]} castShadow receiveShadow>
        <Paint color={PAINT.red} />
      </RoundedBox>
      <RoundedBox args={[1.6, 1.15, 2.1]} radius={0.12} position={[-0.06, 2.35, 0]} castShadow>
        <Paint color={PAINT.red} />
      </RoundedBox>
      {/* windscreen and its centre bar */}
      <Box size={[0.06, 0.72, 1.8]} position={[0.74, 2.4, 0]}>{glass}</Box>
      <Box size={[0.08, 0.76, 0.06]} position={[0.75, 2.4, 0]} color={PAINT.white} />
      {[1, -1].map((side) => (
        <group key={side}>
          <Box size={[0.8, 0.62, 0.05]} position={[0.08, 2.4, side * 1.04]}>{glass}</Box>
          <Box size={[1.76, 0.12, 0.04]} position={[0, 1.76, side * 1.1]} color={PAINT.yellow} />
          <Box size={[0.2, 0.06, 0.05]} position={[-0.42, 1.55, side * 1.12]} color="#d5dade" />
          <mesh position={[0.9, 1.22, side * 0.78]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.17, 0.17, 0.08, 24]} />
            <meshStandardMaterial color="#fff7d6" emissive="#ffe9a3" emissiveIntensity={0.35} />
          </mesh>
          {/* mirror */}
          <Box size={[0.06, 0.34, 0.18]} position={[0.8, 2.36, side * 1.24]} color={PAINT.white} />
          <Box size={[0.04, 0.04, 0.24]} position={[0.8, 2.5, side * 1.12]} color={PAINT.white} />
        </group>
      ))}
      {/* grille */}
      {[1.12, 1.26, 1.4, 1.54].map((y) => (
        <Box key={y} size={[0.05, 0.07, 1.1]} position={[0.89, y, 0]} color={PAINT.yellow} />
      ))}
      <Box size={[0.24, 0.26, 2.3]} position={[0.92, 0.82, 0]} color={PAINT.white} />
      {/* painted name board over the cab */}
      <group position={[0.42, 3.13, 0]} rotation={[0, 0, 0.1]}>
        <Box size={[0.14, 0.56, 2.3]} color={PAINT.yellow} />
        <mesh position={[0.076, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[2.2, 0.48]} />
          <meshStandardMaterial map={board} roughness={0.5} />
        </mesh>
      </group>
    </group>
  );
}

function Body({ side, tail }) {
  return (
    <group>
      <Box size={[5.5, 0.14, 2.3]} position={[-0.95, 1.06, 0]} color="#8a5a33" />
      {[1, -1].map((z) => (
        <group key={z}>
          <Box size={[5.5, 0.66, 0.08]} position={[-0.95, 1.42, z * 1.15]} color={PAINT.blue} />
          <mesh position={[-0.95, 1.42, z * 1.195]} rotation={[0, z > 0 ? 0 : Math.PI, 0]}>
            <planeGeometry args={[5.5, 0.66]} />
            <meshStandardMaterial map={side} roughness={0.5} />
          </mesh>
          <Box size={[5.6, 0.07, 0.14]} position={[-0.95, 1.78, z * 1.15]} color={PAINT.yellow} />
        </group>
      ))}
      <Box size={[0.08, 0.72, 2.3]} position={[-3.72, 1.42, 0]} color={PAINT.green} />
      <mesh position={[-3.77, 1.42, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[2.3, 0.72]} />
        <meshStandardMaterial map={tail} roughness={0.5} />
      </mesh>
      {/* board between the load and the cab */}
      <Box size={[0.1, 1.5, 2.3]} position={[1.82, 1.85, 0]} color={PAINT.blue} />
    </group>
  );
}

export default function Truck() {
  const invalidate = useThree((state) => state.invalidate);
  const art = useMemo(() => ({ side: sidePanel(), tail: tailgate(), board: nameBoard() }), []);

  useEffect(() => {
    art.board.ready.then(() => invalidate());
    return () => [art.side, art.tail, art.board.texture].forEach((texture) => texture.dispose());
  }, [art, invalidate]);

  return (
    <group>
      <Box size={[7.2, 0.22, 0.9]} position={[-0.05, 0.86, 0]} color={PAINT.ink} />
      <Cab board={art.board.texture} />
      <Body side={art.side} tail={art.tail} />
      {[2.75, -1.7, -2.9].flatMap((x) => [1, -1].map((z) => <Wheel key={`${x}${z}`} x={x} z={z * 0.95} />))}
    </group>
  );
}
