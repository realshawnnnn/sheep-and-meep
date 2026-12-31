import { useState } from 'react';
import type { Pose } from '../canvas/pages';

export type Sticker = Pose & { id: string; uri: string };

const placements = new Map<string, Sticker[]>();
let nextId = 0;

export function useStickers(bookId: string) {
  const [layers, setLayers] = useState(() => new Map(placements));
  function key(pageId?: string) {
    return JSON.stringify([bookId, pageId]);
  }
  function items(pageId?: string) {
    return layers.get(key(pageId)) ?? [];
  }
  function update(next: Sticker[], pageId?: string) {
    placements.set(key(pageId), next);
    setLayers(new Map(placements));
  }
  function add(uri: string, pageId?: string) {
    const id = `sticker-${++nextId}`;
    update([...items(pageId), { id, uri, x_pct: 50, y_pct: 50, rotation: 0, scale: 1 }], pageId);
    return id;
  }
  function move(id: string, pose: Pose, pageId?: string) {
    const layer = items(pageId);
    const item = layer.find(sticker => sticker.id === id);
    if (item) update([...layer.filter(sticker => sticker.id !== id), { ...item, ...pose }], pageId);
  }
  function remove(id: string, pageId?: string) {
    update(items(pageId).filter(item => item.id !== id), pageId);
  }
  return { items, add, move, remove };
}
