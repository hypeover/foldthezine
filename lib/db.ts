import { createStore, get, set, del, keys, clear, UseStore } from "idb-keyval";

// store tworzony leniwie, bo createStore od razu otwiera IndexedDB (nie istnieje na serwerze)
let store: UseStore | null = null;

function getStore(): UseStore {
  if (!store) store = createStore("foldthezine", "images");
  return store;
}

export const saveBlob = (id: string, blob: Blob) => set(id, blob, getStore());

export const loadBlob = (id: string) => get<Blob>(id, getStore());

export const deleteBlob = (id: string) => del(id, getStore());

export const clearBlobs = () => clear(getStore());

export async function listBlobIds(): Promise<string[]> {
  return (await keys(getStore())).map(String);
}
