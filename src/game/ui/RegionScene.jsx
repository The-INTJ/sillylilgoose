'use client';
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox, useTexture } from '@react-three/drei';
import { Vase } from './Furnishings';

const palettes = {
  meadow: { turf: '#879677', soil: '#8d7080', foliage: '#768778', blossom: '#edc9dd' },
  brook: { turf: '#a2b795', soil: '#a18876', foliage: '#73998c', blossom: '#fff1be' },
  hollow: { turf: '#aa847a', soil: '#816772', foliage: '#8f737b', blossom: '#ffc49b' },
};
function Pebble({ at, size, color, tilt = 0, glow = false }) {
  return (
    <mesh position={at} rotation={[0, 0, tilt]} scale={size} castShadow receiveShadow>
      <sphereGeometry args={[1, 14, 10]} />
      <meshStandardMaterial
        color={color}
        emissive={glow ? color : '#000000'}
        emissiveIntensity={0.45}
        roughness={0.84}
      />
    </mesh>
  );
}
function Block({ at, size, color, radius = 0.065 }) {
  return (
    <RoundedBox position={at} args={size} radius={radius} smoothness={2} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.86} />
    </RoundedBox>
  );
}
function Post({ at, height, radius, color }) {
  return (
    <mesh position={at} receiveShadow castShadow>
      <cylinderGeometry args={[radius * 0.93, radius, height, 12]} />
      <meshStandardMaterial color={color} roughness={0.8} />
    </mesh>
  );
}
function FlowerPatch({ x, z, color }) {
  return (
    <group position={[x, 0, z]}>
      {[0, 1, 2].map((i) => (
        <group key={i} position={[i * 0.24, (i % 2) * 0.08, Math.sin(i * 2) * 0.14]}>
          <Post at={[0, 0.16, 0]} height={0.31} radius={0.025} color="#658367" />
          <Pebble at={[0.06, 0.16, 0]} size={[0.12, 0.05, 0.065]} tilt={0.6} color="#8da379" />
          {[0, 1, 2, 3, 4].map((k) => (
            <Pebble
              key={k}
              at={[Math.cos(k * 1.257) * 0.07, 0.34, Math.sin(k * 1.257) * 0.07]}
              size={[0.078, 0.061, 0.078]}
              color={color}
            />
          ))}
          <Pebble at={[0, 0.385, 0]} size={[0.05, 0.035, 0.05]} color="#f8c56b" />
        </group>
      ))}
    </group>
  );
}
function Tree({ at, height, colors }) {
  return (
    <group position={at} scale={height}>
      <Post at={[0, 0.57, 0]} height={1.14} radius={0.13} color="#967565" />
      <group position={[0.15, 1.03, 0]} rotation={[0, 0, -0.63]}>
        <Post at={[0, 0.16, 0]} height={0.55} radius={0.065} color="#967565" />
      </group>
      <Pebble at={[-0.23, 1.55, 0]} size={[0.7, 0.82, 0.55]} color={colors[0]} tilt={0.15} />
      <Pebble at={[0.3, 1.33, 0.08]} size={[0.53, 0.56, 0.45]} color={colors[1]} />
      <Pebble at={[-0.4, 1.8, 0.3]} size={[0.33, 0.41, 0.28]} color={colors[1]} tilt={-0.25} />
    </group>
  );
}
function Mushroom({ x, z, scale = 1 }) {
  return (
    <group position={[x, 0, z]} scale={scale}>
      <Post at={[0, 0.13, 0]} height={0.24} radius={0.075} color="#f2dbb8" />
      <Pebble at={[0.01, 0.28, 0]} size={[0.24, 0.14, 0.23]} color="#be7d7b" />
      <Pebble at={[0.06, 0.385, 0.07]} size={[0.055, 0.025, 0.05]} color="#f6ddb6" />
    </group>
  );
}
function LanternString({ x, y, width, rise }) {
  return (
    <group position={[x, y, -2.56]}>
      {Array.from({ length: 14 }, (_, i) => {
        const point = (n) => (rise * n) / 14 - 0.36 * Math.sin((Math.PI * n) / 14);
        const dy = point(i + 1) - point(i);
        const dx = width / 14;
        return (
          <group key={i} position={[(i + 0.5) * dx, (point(i) + point(i + 1)) / 2, 0]}>
            <mesh rotation={[0, 0, Math.atan2(dy, dx)]}>
              <boxGeometry args={[Math.hypot(dx, dy) + 0.012, 0.028, 0.028]} />
              <meshStandardMaterial color="#8d7263" />
            </mesh>
            {i % 3 === 1 && (
              <Pebble at={[0, -0.065, 0]} size={[0.065, 0.085, 0.062]} color="#ffdc93" glow />
            )}
          </group>
        );
      })}
    </group>
  );
}
function HollowHearth() {
  return (
    <group position={[-1.25, 0, -2.58]}>
      <Block at={[0, 0.21, 0.18]} size={[2.4, 0.36, 1.12]} color="#877789" radius={0.12} />
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.83, 0, 0]}>
          {[0, 1, 2].map((i) => (
            <Block
              key={i}
              at={[0, 0.5 + i * 0.28, 0]}
              size={[0.46 + (i % 2) * 0.12, 0.29, 0.67]}
              color={i % 2 ? '#a38b94' : '#b59aa0'}
            />
          ))}
        </group>
      ))}
      <Block at={[0, 1.28, 0]} size={[2.25, 0.3, 0.79]} color="#978396" />
      <Block at={[0, 1.49, 0]} size={[2.45, 0.15, 0.88]} color="#d1b19e" />
      <Block at={[0, 0.65, -0.24]} size={[1.42, 0.94, 0.19]} color="#694f60" />
      {[-1, 0, 1].map((d) => (
        <group key={d} position={[d * 0.32, 0.42, 0.18]}>
          <Pebble at={[0, 0, 0]} size={[0.28, 0.11, 0.16]} color="#865f54" />
          <Pebble
            at={[0, 0.27, 0]}
            size={[0.18, 0.36 - Math.abs(d) * 0.09, 0.12]}
            glow
            color={d ? '#ffaf68' : '#ffce7c'}
            tilt={d * 0.21}
          />
        </group>
      ))}
      <Mushroom x={-0.9} z={0.83} scale={0.85} />
    </group>
  );
}
function Lantern({ x, height }) {
  return (
    <group position={[x, 0, -2.55]}>
      <Post at={[0, height / 2, 0]} height={height} radius={0.076} color="#715b66" />
      <Block at={[0.19, height, 0]} size={[0.48, 0.1, 0.11]} color="#886f73" />
      <Post at={[0.39, height - 0.16, 0]} height={0.24} radius={0.022} color="#986d53" />
      <Pebble at={[0.39, height - 0.52, 0]} size={[0.31, 0.36, 0.26]} color="#ffcb7c" glow />
      {[-0.58, -0.46].map((y) => (
        <mesh
          key={y}
          position={[0.39, height + y, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[1, 0.86, 1]}
        >
          <torusGeometry args={[0.3, 0.014, 6, 20]} />
          <meshStandardMaterial color="#d59763" />
        </mesh>
      ))}
      {[-0.26, -0.78].map((y) => (
        <Block key={y} at={[0.39, height + y, 0]} size={[0.38, 0.085, 0.34]} color="#966b57" />
      ))}
    </group>
  );
}
function Moth({ index, reduced }) {
  const body = useRef();
  const wings = useRef();
  useFrame(({ clock }) => {
    const t = reduced ? index : clock.elapsedTime * 0.8 + index * 2.1;
    body.current.position.set(
      -2.6 + index * 1.45 + Math.sin(t) * 0.46,
      1.4 + Math.cos(t * 1.3) * 0.32,
      -2.1 + Math.sin(t * 0.8) * 0.28,
    );
    wings.current.scale.x = reduced ? 1 : 0.72 + Math.cos(t * 7) * 0.28;
  });
  return (
    <group ref={body}>
      <group ref={wings}>
        {[-1, 1].map((side) => (
          <group key={side}>
            <Pebble
              at={[side * 0.115, 0.085, 0]}
              size={[0.105, 0.17, 0.04]}
              tilt={-side * 0.7}
              color="#ffe9bc"
            />
            <Pebble at={[side * 0.09, -0.045, 0]} size={[0.09, 0.09, 0.04]} color="#d7b0c3" />
            <Pebble at={[side * 0.13, 0.1, 0.035]} size={[0.035, 0.045, 0.015]} color="#b17885" />
          </group>
        ))}
      </group>
      <Pebble at={[0, 0.02, 0]} size={[0.03, 0.13, 0.04]} color="#936e5c" />
    </group>
  );
}
function Kiln({ x, color }) {
  return (
    <group position={[x, 0, -2.55]}>
      <Post at={[0.32, 1.35, -0.12]} height={1} radius={0.2} color={color} />
      <Pebble at={[0, 0.65, 0]} size={[1.02, 1, 0.72]} color={color} />
      <Pebble at={[0, 0.48, 0.57]} size={[0.55, 0.55, 0.18]} color="#56434c" />
      <Pebble at={[0, 0.32, 0.71]} size={[0.33, 0.24, 0.065]} color="#ffa766" glow />
      <Block at={[0, 0.08, 0.59]} size={[1.38, 0.15, 0.52]} color="#c59776" />
    </group>
  );
}
function Potter({ reduced }) {
  const lifted = useRef();
  useFrame(({ clock }) => {
    const t = reduced ? 0.5 : (1 - Math.cos(clock.elapsedTime * 0.7)) / 2;
    lifted.current.position.set(-0.35 + t * 0.45, 0.52 + Math.sin(t * Math.PI) * 0.25, 0.4);
  });
  return (
    <group position={[2.75, 0, -2.1]}>
      <Pebble at={[0, 0.43, 0]} size={[0.39, 0.46, 0.3]} color="#8ca4a8" />
      <Pebble at={[0, 0.89, 0]} size={[0.43, 0.32, 0.33]} color="#95aaa0" />
      {[-1, 1].map((d) => (
        <group key={d}>
          <Pebble at={[d * 0.22, 1.12, 0.05]} size={[0.13, 0.14, 0.13]} color="#95aaa0" />
          <Pebble at={[d * 0.22, 1.14, 0.17]} size={[0.046, 0.052, 0.026]} color="#4e4143" />
        </group>
      ))}
      {[-0.42, 0.5].map((x) => (
        <Post key={x} at={[x, 0.21, 0.42]} height={0.42} radius={0.065} color="#976d57" />
      ))}
      <Block at={[0.05, 0.43, 0.42]} size={[1.18, 0.15, 0.45]} color="#bb855e" />
      <group ref={lifted} scale={0.65}>
        <Vase glaze="celadon" />
      </group>
    </group>
  );
}
function LilyPads({ reduced }) {
  const pads = useRef();
  useFrame(({ clock }) => {
    for (const [i, pad] of pads.current.children.entries()) {
      const t = reduced ? 0 : clock.elapsedTime * 1.1 + i;
      pad.position.y = 0.11 + Math.sin(t) * 0.025;
      pad.rotation.z = Math.sin(t) * 0.06;
    }
  });
  return (
    <group>
      <Pebble at={[-2.7, 0.025, -2.15]} size={[2.55, 0.07, 1.19]} color="#77bfc2" />
      {[-4.45, -3.64, -2.79, -2.1, -1.25].map((x, i) => (
        <group key={x} position={[x, 0.094, -2.1 + Math.cos(i) * 0.56]}>
          <Pebble at={[0, 0, 0]} size={[0.25, 0.008, 0.025]} color="#c8e1d7" />
          <Pebble at={[0.18, 0, 0.08]} size={[0.11, 0.009, 0.017]} color="#d6e6d6" />
        </group>
      ))}
      <group ref={pads}>
        {[-4.1, -3.4, -2.55, -1.7].map((x, i) => (
          <mesh key={x} position={[x, 0.11, -2.0 + Math.cos(i * 2) * 0.37]}>
            <cylinderGeometry args={[0.35, 0.34, 0.045, 22, 1, false, i, 5.84]} />
            <meshStandardMaterial color={i % 2 ? '#86ab83' : '#abc187'} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
function Emberling({ reduced }) {
  const tuft = useRef();
  useFrame(({ clock }) => {
    tuft.current.rotation.z = reduced ? 0 : Math.sin(clock.elapsedTime * 1.2) * 0.12;
  });
  return (
    <group position={[2.05, 0, -1.95]} scale={1.2}>
      <Pebble at={[0, 0.42, 0]} size={[0.53, 0.47, 0.41]} color="#df835e" />
      <Pebble at={[0, 0.34, 0.3]} size={[0.34, 0.29, 0.14]} color="#ffd394" />
      <group ref={tuft} position={[0.02, 0.78, 0]}>
        <Pebble at={[0, 0.19, 0]} size={[0.21, 0.36, 0.18]} tilt={-0.3} color="#ffb563" glow />
        <Pebble at={[-0.19, 0.07, 0]} size={[0.11, 0.22, 0.12]} tilt={0.4} color="#ef9260" />
      </group>
      {[-1, 1].map((d) => (
        <group key={d}>
          <Pebble at={[d * 0.21, 0.56, 0.36]} size={[0.052, 0.068, 0.043]} color="#513e49" />
          <Pebble at={[d * 0.27, 0.1, 0.23]} size={[0.18, 0.1, 0.2]} color="#b56b56" />
        </group>
      ))}
    </group>
  );
}
export default function RegionScene({ area, reduced }) {
  const p = palettes[area];
  const ground = useTexture('/game/ground-' + area + '.webp');
  return (
    <group>
      <Block at={[0, -0.38, 0]} size={[11.2, 0.65, 7.5]} color={p.soil} radius={0.3} />
      <Block at={[0, -0.11, 0]} size={[11.16, 0.23, 7.46]} color={p.turf} radius={0.11} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.009, 0]} receiveShadow>
        <planeGeometry args={[10.96, 7.22]} />
        <meshStandardMaterial map={ground} />
      </mesh>
      {[-4.8, -2.3, 0.4, 2.65, 4.7].map((x, i) => (
        <group key={x}>
          <Pebble
            at={[x, 0.15, -3.31]}
            size={[0.9, 0.48 + (i % 3) * 0.15, 0.45]}
            color={p.foliage}
          />
          <FlowerPatch x={x - 0.3} z={i % 2 ? 3.12 : -3.1} color={p.blossom} />
        </group>
      ))}
      {[-3.9, -2.6, -1.25, 0.1, 1.45, 2.8].map((x, i) => (
        <Pebble
          key={x}
          at={[x, 0.014, 0.65 - Math.sin(i * 0.73) * 0.57]}
          size={[0.55, 0.024, 0.28]}
          color={area === 'hollow' ? '#c69f89' : '#cdbe9a'}
        />
      ))}
      {area === 'meadow' && (
        <>
          <Tree at={[-4.68, 0, -2.8]} height={1.19} colors={['#657f79', '#809587']} />
          <Tree at={[4.58, 0, -3]} height={1.42} colors={['#7d778d', '#a396ac']} />
          <LanternString x={-3.2} y={2.5} width={3.2} rise={0.3} />
          <LanternString x={0} y={2.8} width={2.9} rise={-0.6} />
          {[-4.6, -3.8, 0.2, 1.3, 3.6].map((x, i) => (
            <FlowerPatch
              key={x}
              x={x}
              z={i % 2 ? 2.78 : -1.85}
              color={i % 2 ? '#cbb2d5' : '#efd398'}
            />
          ))}
          <Lantern x={-3.2} height={2.5} />
          <Lantern x={0} height={2.8} />
          <Lantern x={2.9} height={2.2} />
          {[0, 1, 2, 3, 4].map((i) => (
            <Moth key={i} index={i} reduced={reduced} />
          ))}
        </>
      )}
      {area === 'brook' && (
        <>
          <Tree at={[-4.7, 0, -3.14]} height={1.26} colors={['#7e9a85', '#9ab697']} />
          <group position={[3.15, 0, -2.85]}>
            {[-1, 1].map((d) => (
              <Post key={d} at={[d * 0.92, 0.92, 0]} height={1.84} radius={0.07} color="#a67b61" />
            ))}
            {[-2, -1, 0, 1, 2].map((i) => (
              <group key={i} position={[i * 0.44, 1.82, 0]} rotation={[0.15, 0, 0]}>
                <Block
                  at={[0, 0, 0]}
                  size={[0.45, 0.12, 0.91]}
                  color={i % 2 ? '#a9c3ad' : '#e9d8b2'}
                />
                <Pebble
                  at={[0, -0.08, 0.43]}
                  size={[0.22, 0.14, 0.06]}
                  color={i % 2 ? '#a9c3ad' : '#e9d8b2'}
                />
              </group>
            ))}
          </group>
          <LilyPads reduced={reduced} />
          <Kiln x={1.1} color="#c98a6e" />
          <Potter reduced={reduced} />
        </>
      )}
      {area === 'hollow' && (
        <>
          <Tree at={[-4.68, 0, -2.89]} height={1.33} colors={['#9f8192', '#ba99a3']} />
          <Tree at={[4.62, 0, -2.97]} height={1.05} colors={['#ae8e82', '#c4a58a']} />
          {[-4.2, -3.7, 3.4, 4.05].map((x, i) => (
            <Mushroom key={x} x={x} z={2.83 + (i % 2) * 0.18} scale={i % 2 ? 0.78 : 1.18} />
          ))}
          <HollowHearth />
          <Emberling reduced={reduced} />
          {[-3.8, -2.8, 2.7, 3.8].map((x, i) => (
            <group key={x} position={[x, 0, -2.65]}>
              <Pebble at={[0, 0.35, 0]} size={[0.72, 0.53, 0.55]} color="#8d778a" />
              <Pebble
                at={[0.12, 0.76, 0]}
                size={[0.17, 0.29 + (i % 2) * 0.12, 0.16]}
                tilt={0.2}
                color="#ffc18f"
                glow
              />
            </group>
          ))}
        </>
      )}
    </group>
  );
}
