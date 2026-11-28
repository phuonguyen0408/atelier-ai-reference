function database() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('atelier-gallery', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('snapshots', {keyPath: 'id'});
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withGallery(mode, action) {
  const db = await database();
  try {
    return await new Promise((resolve, reject) => {
      let result;
      const tx = db.transaction('snapshots', mode);
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(tx.error || new Error('Không lưu được vào thư viện.'));
      const store = tx.objectStore('snapshots');
      action(store, value => { result = value; });
    });
  } finally {
    db.close();
  }
}

export function galleryPhotos() {
  return withGallery('readonly', (store, done) => {
    const request = store.getAll();
    request.onsuccess = () => done(request.result.sort((a, b) => b.created - a.created));
  });
}

export function saveGalleryPhoto(record) {
  return withGallery('readwrite', (store, done) => {
    const request = store.count();
    request.onsuccess = () => {
      if (request.result >= 12) {
        done(false);
        return;
      }
      store.add(record);
      done(true);
    };
  });
}

export function deleteGalleryPhoto(id) {
  return withGallery('readwrite', store => store.delete(id));
}
