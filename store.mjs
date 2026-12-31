let db;
export async function open() {
  db = await new Promise((resolve, reject) => {
    const req = indexedDB.open("dry-days-v1", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("local");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return read();
}
export const read = () => transaction();
export const save = (revision, change) => transaction(revision, change);
function transaction(revision, change) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction("local", change ? "readwrite" : "readonly");
    const table = tx.objectStore("local"),
      req = table.get("state");
    let state;
    req.onsuccess = () => {
      state = req.result ?? { entries: {}, theme: "dark", revision: 0 };
      if (change) {
        if (state.revision !== revision) {
          tx.abort();
          return;
        }
        try {
          change(state);
          state.revision++;
          table.put(state, "state");
        } catch {
          tx.abort();
        }
      }
    };
    tx.oncomplete = () => resolve(state);
    tx.onabort = () => reject(Error("Save failed"));
  });
}
