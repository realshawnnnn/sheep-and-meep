import { useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { retryUpload } from '../media/uploads';
import { disconnected, insertPage, keepSessionPages, readPages, removeItem, sessionPages, updateItem,
  type Item, type LayoutPatch, type Page } from './pages';

export function useBookPages(bookId: string, local: boolean) {
  const [pages, setPages] = useState<Page[]>(() => local ? sessionPages(bookId) : []);
  const [loading, setLoading] = useState(!local);
  const [sessionOnly, setSessionOnly] = useState(local);
  const [unavailable, setUnavailable] = useState(false);
  const [saving, setSaving] = useState(false);
  const locked = useRef(false);

  useEffect(() => {
    if (local) return;
    let active = true;
    readPages(bookId).then(rows => {
      if (active) setPages(rows);
    }).catch(error => {
      if (!active) return;
      if (disconnected(error)) setSessionOnly(true);
      else setUnavailable(true);
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [bookId, local]);

  function publish(next: Page[]) {
    setPages(next);
    if (local) keepSessionPages(bookId, next);
  }

  function begin() {
    if (locked.current || loading || unavailable) return false;
    locked.current = true;
    setSaving(true);
    return true;
  }
  function end() {
    locked.current = false;
    setSaving(false);
  }

  async function addPage() {
    if (!begin()) return;
    const index = (pages.at(-1)?.page_index ?? -1) + 1;
    let page: Page = { id: `session-${index}`, page_index: index, items: [] };
    try {
      if (!sessionOnly) page = await insertPage(bookId, index);
    } catch (error) {
      if (!disconnected(error)) {
        Alert.alert('Could not add this page');
        end();
        return;
      }
      setSessionOnly(true);
    }
    publish([...pages, page]);
    end();
    return pages.length;
  }

  function addLocalItem(item: Item) {
    if (!local || locked.current) return;
    publish(pages.map(page => page.id === item.page_id
      ? { ...page, items: [...page.items, { ...item, z_index: page.items.length }] }
      : page));
  }

  function changeItem(item: Item, patch: LayoutPatch) {
    if (!begin()) return false;
    publish(pages.map(page => page.id !== item.page_id ? page : { ...page,
      items: page.items.map(row => row.id === item.id ? { ...row, ...patch } : row) }));
    if (sessionOnly) end();
    else void updateItem(item, patch).catch(error => {
      if (disconnected(error)) setSessionOnly(true);
      else {
        publish(pages);
        Alert.alert('Could not save this change');
      }
    }).finally(end);
    return true;
  }

  async function deleteItem(item: Item) {
    if (!begin()) return false;
    const next = pages.map(page => page.id !== item.page_id ? page : {
      ...page, items: page.items.filter(row => row.id !== item.id),
    });
    publish(next);
    if (sessionOnly) {
      end();
      return true;
    }
    try {
      await removeItem(item);
    } catch (error) {
      if (disconnected(error)) setSessionOnly(true);
      else {
        publish(pages);
        Alert.alert('Could not delete this photo');
        end();
        return false;
      }
    }
    end();
    return true;
  }

  async function retry(item: Item) {
    if (!begin()) return;
    try {
      const updated = await retryUpload(item);
      publish(pages.map(page => page.id !== item.page_id ? page : { ...page,
        items: page.items.map(row => row.id === item.id ? updated : row) }));
      if (updated.upload_status === 'failed') {
        Alert.alert('Upload failed');
      }
    } catch {
      Alert.alert('Retry unavailable', 'The original files, upload authorization or item record could not be reopened.');
    } finally {
      end();
    }
  }
  return { pages, loading, sessionOnly, unavailable, saving, addPage, addLocalItem, changeItem, deleteItem, retry };
}
