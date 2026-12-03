'use client';
import { useEffect, useMemo } from 'react';
import { useTexture, RoundedBox } from '@react-three/drei';
import { RepeatWrapping, SRGBColorSpace } from 'three';
import { glazes, hearthTiles, regionOpen } from '../regions.mjs';
import { furnishing, furnishings, roomLayout } from '../house.mjs';

const textureFiles = Object.fromEntries(
  furnishings.filter((item) => item.texture).map((item) => [item.id, item.texture]),
);

const wood = '#b07854';
const honey = '#d39d67';
const cream = '#f5deb2';

function Board({ at, size, color = wood, radius = 0.025, rotation }) {
  return (
    <RoundedBox
      position={at}
      args={size}
      radius={radius}
      smoothness={2}
      rotation={rotation}
      castShadow
      receiveShadow
    >
      <meshStandardMaterial color={color} roughness={0.92} />
    </RoundedBox>
  );
}
function Round({ at, size, color, rotation }) {
  return (
    <mesh position={at} scale={size} rotation={rotation} castShadow>
      <sphereGeometry args={[1, 16, 12]} />
      <meshStandardMaterial color={color} roughness={0.92} />
    </mesh>
  );
}
function Spool({ at, top, bottom, height, color }) {
  return (
    <mesh position={at} castShadow receiveShadow>
      <cylinderGeometry args={[top, bottom, height, 16]} />
      <meshStandardMaterial color={color} roughness={0.88} />
    </mesh>
  );
}
function Chair({ finish }) {
  const [linen, piping] = finish?.colors ?? ['#b1c69e', '#748e68'];
  return (
    <group>
      {[-0.26, 0.26].map((x) => (
        <group key={x}>
          <Board at={[x, 0.22, 0.24]} size={[0.095, 0.44, 0.095]} />
          <Board at={[x, 0.56, -0.24]} size={[0.1, 1.12, 0.1]} />
          <Round at={[x, 1.12, -0.24]} size={[0.068, 0.068, 0.068]} color={honey} />
        </group>
      ))}
      <Board at={[0, 0.45, 0]} size={[0.71, 0.12, 0.69]} color={honey} />
      <Board at={[0, 0.525, 0.018]} size={[0.65, 0.08, 0.62]} color={piping} />
      <Board at={[0, 0.565, 0.018]} size={[0.65, 0.095, 0.62]} radius={0.045} color={linen} />
      <Board at={[0, 0.97, -0.25]} size={[0.59, 0.21, 0.1]} color={honey} />
      <Round at={[0, 0.97, -0.19]} size={[0.055, 0.055, 0.018]} color={cream} />
    </group>
  );
}
function Painting({ texture }) {
  return (
    <group>
      <Board at={[0, 0, 0.05]} size={[0.98, 0.74, 0.1]} />
      <Board at={[0, 0, 0.1]} size={[0.91, 0.67, 0.055]} color={cream} />
      <mesh position={[0, 0, 0.135]}>
        <planeGeometry args={[0.81, 0.54]} />
        <meshStandardMaterial map={texture} roughness={1} />
      </mesh>
    </group>
  );
}
function Shelf() {
  return (
    <group>
      {[-0.33, 0.33].map((x) => (
        <Board key={x} at={[x, -0.12, 0.105]} size={[0.11, 0.24, 0.18]} />
      ))}
      <Board at={[0, 0, 0.18]} size={[0.98, 0.1, 0.39]} color={honey} />
      {['#849884', '#da9a89', '#a89bb9'].map((color, i) => (
        <group key={color} position={[-0.28 + i * 0.14, 0.05, 0.17]}>
          <Board at={[0, 0.17, 0]} size={[0.13, 0.34, 0.24]} radius={0.011} color={color} />
          <Board at={[0, 0.24, 0.12]} size={[0.1, 0.027, 0.015]} radius={0.005} color={cream} />
        </group>
      ))}
      <Spool at={[0.26, 0.17, 0.17]} top={0.095} bottom={0.12} height={0.24} color="#7ea8a0" />
    </group>
  );
}
function Plant() {
  return (
    <group>
      <Spool at={[0, 0.22, 0]} top={0.28} bottom={0.19} height={0.44} color="#c87c62" />
      <Spool at={[0, 0.43, 0]} top={0.3} bottom={0.3} height={0.1} color="#e19a7c" />
      <Spool at={[0, 0.48, 0]} top={0.255} bottom={0.255} height={0.025} color="#614a40" />
      {Array.from({ length: 7 }, (_, i) => (
        <group key={i} rotation={[0, i * 2.4, 0]}>
          <Round
            at={[0.12, 0.64 + (i % 3) * 0.035, 0]}
            size={[0.12, 0.25, 0.067]}
            rotation={[0, 0, -0.55]}
            color={i % 2 ? '#709578' : '#93ac84'}
          />
        </group>
      ))}
    </group>
  );
}
function Lamp() {
  return (
    <group>
      <Spool at={[0, 0.09, 0]} top={0.26} bottom={0.31} height={0.18} color={wood} />
      <Spool at={[0, 0.47, 0]} top={0.055} bottom={0.08} height={0.65} color={honey} />
      <Round at={[0, 0.82, 0]} size={[0.29, 0.26, 0.29]} color="#fbd899" />
      <Spool at={[0, 1.0, 0]} top={0.17} bottom={0.29} height={0.14} color="#a97870" />
      <Round at={[0, 1.11, 0]} size={[0.06, 0.06, 0.06]} color={honey} />
    </group>
  );
}
export function Vase({ glaze }) {
  const body = glazes[glaze] ?? '#dfc3a2';
  return <group>
    <Round at={[0, 0.28, 0]} size={[0.31, 0.28, 0.31]} color={body} />
    <Spool at={[0, 0.48, 0]} top={0.11} bottom={0.22} height={0.22} color={body} />
    <Spool at={[0, 0.61, 0]} top={0.15} bottom={0.1} height={0.12} color={body} />
    <Spool at={[0, 0.672, 0]} top={0.1} bottom={0.1} height={0.008} color="#73594f" />
    <Spool at={[0, 0.12, 0]} top={0.23} bottom={0.21} height={0.04} color="#b67e58" />
  </group>;
}
const models = { vase: Vase, chair: Chair, painting: Painting, shelf: Shelf, plant: Plant, lamp: Lamp };

function Wallpaper({ surface, source }) {
  const map = useMemo(() => {
    const texture = source.clone();
    texture.colorSpace = SRGBColorSpace;
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.repeat.set(surface.size[0] / 0.9, surface.size[1] / 0.9);
    texture.needsUpdate = true;
    return texture;
  }, [source, surface]);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <mesh position={surface.position} receiveShadow>
      <planeGeometry args={surface.size} />
      <meshStandardMaterial map={map} roughness={1} />
    </mesh>
  );
}
export default function Furnishings({ world, room }) {
  const layout = roomLayout(world, room);
  const sources = useMemo(() => world.roadmapPreview ? textureFiles :
    Object.fromEntries(Object.entries(textureFiles).filter(([id]) => !furnishing(id).region)), [world.roadmapPreview]);
  const textures = useTexture(sources);
  const paper = textures[layout.wallpaper];
  return (
    <group>
      {regionOpen(world, 'hollow') && hearthTiles[world.regionStyles?.hearth] &&
        [-2, -1, 0, 1, 2].map((i) => <Board key={i} at={[i * 0.36, 0.19, -2.18]}
          size={[0.35, 0.05, 0.26]} color={hearthTiles[world.regionStyles.hearth]} radius={0.012} />)}
      {paper && room.wallpaper && <Wallpaper surface={room.wallpaper} source={paper} />}
      {room.spots.map((spot) => {
        const piece = layout.pieces[spot.id];
        const Model = models[furnishing(piece?.item)?.model];
        return (
          Model && (
            <group
              key={spot.id}
              position={spot.position}
              rotation={[0, (piece.turn * Math.PI) / 2, 0]}
            >
              <Model glaze={piece.finish} finish={furnishing(piece.finish)} texture={textures[piece.item]} />
            </group>
          )
        );
      })}
    </group>
  );
}
