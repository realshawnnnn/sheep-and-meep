import { useState } from 'react';
import type { Pose } from './pages';

export type TextContent = { text: string; color: string; fontFamily?: string };
export type TextLayer = Pose & TextContent & { id: string };
export const newText: TextContent = { text: '', color: '#243c35' };

const session = new Map<string, TextLayer[]>();
let nextId = 0;

export function usePageText(bookId: string) {
  const [layers, setLayers] = useState(() => new Map(session));

  function items(pageId: string) {
    return layers.get(JSON.stringify([bookId, pageId])) ?? [];
  }

  function update(pageId: string, next: TextLayer[]) {
    session.set(JSON.stringify([bookId, pageId]), next);
    setLayers(new Map(session));
  }

  function save(pageId: string, content: TextContent, existing?: TextLayer) {
    const current = items(pageId);
    // Stagger new boxes so successive additions don't cover the first one.
    const row = current.length % 5;
    const layer = existing ? { ...existing, ...content } : {
      ...content, id: `text-${++nextId}`, x_pct: 50, y_pct: 50 + row * 12, rotation: 0, scale: 1,
    };
    update(pageId, [...current.filter(item => item.id !== layer.id), layer]);
    return layer.id;
  }

  function move(pageId: string, layer: TextLayer, pose: Pose) {
    update(pageId, [...items(pageId).filter(item => item.id !== layer.id), { ...layer, ...pose }]);
  }

  function remove(pageId: string, id: string) {
    update(pageId, items(pageId).filter(item => item.id !== id));
  }

  return { items, save, move, remove };
}
