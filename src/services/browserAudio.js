const databaseName = "soundsphere-demo-audio";
const metadataStore = "metadata";
const audioStore = "audio";

let databasePromise;

function openDatabase() {
  databasePromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);

    request.onupgradeneeded = () => {
      const database = request.result;
      const metadata = database.createObjectStore(metadataStore, { keyPath: "id" });
      metadata.createIndex("projectId", "projectId");
      database.createObjectStore(audioStore);
    };

    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => {
        database.close();
        databasePromise = undefined;
      };
      database.onclose = () => {
        databasePromise = undefined;
      };
      resolve(database);
    };
  }).catch(() => {
    databasePromise = undefined;
    throw new Error("This browser cannot open audio storage.");
  });

  return databasePromise;
}

async function transact(stores, mode, operation) {
  const database = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(stores, mode);
    transaction.onabort = () => reject(transaction.error);

    let request;
    transaction.oncomplete = () => resolve(request?.result);
    try {
      request = operation(transaction);
    } catch (error) {
      reject(error);
      transaction.abort();
    }
  }).catch((error) => {
    const message = error?.name === "QuotaExceededError"
      ? "This browser has run out of space for audio files."
      : "This browser could not access audio storage.";
    throw new Error(message);
  });
}

export function listProjectAudio(projectId) {
  return transact(metadataStore, "readonly", (transaction) =>
    transaction.objectStore(metadataStore).index("projectId").getAll(projectId)
  );
}

export function getAudioBlob(fileId) {
  return transact(audioStore, "readonly", (transaction) =>
    transaction.objectStore(audioStore).get(fileId)
  );
}

export function saveAudio(metadata, file) {
  return transact([metadataStore, audioStore], "readwrite", (transaction) => {
    transaction.objectStore(metadataStore).add(metadata);
    transaction.objectStore(audioStore).add(file, metadata.id);
  });
}

export async function deleteAudio(projectId, fileId) {
  const record = await transact([metadataStore, audioStore], "readwrite", (transaction) => {
    const metadata = transaction.objectStore(metadataStore);
    const request = metadata.get(fileId);
    request.onsuccess = () => {
      if (request.result?.projectId === projectId) {
        metadata.delete(fileId);
        transaction.objectStore(audioStore).delete(fileId);
      }
    };
    return request;
  });

  return record?.projectId === projectId;
}

export function deleteProjectAudio(projectId) {
  return transact([metadataStore, audioStore], "readwrite", (transaction) => {
    const metadata = transaction.objectStore(metadataStore);
    const audio = transaction.objectStore(audioStore);
    const request = metadata.index("projectId").openKeyCursor(projectId);
    request.onsuccess = () => {
      const cursor = request.result;
      if (cursor) {
        metadata.delete(cursor.primaryKey);
        audio.delete(cursor.primaryKey);
        cursor.continue();
      }
    };
  });
}
