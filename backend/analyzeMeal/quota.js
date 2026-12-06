const crypto = require("crypto");

const LIFETIME_FREE_PHOTO_LIMIT = 1;
const COLLECTION = "freePhotoAnalyses";

function photoDocId(userId) {
  return crypto.createHash("sha256").update(String(userId)).digest("hex");
}

function createMemoryQuota() {
  const counts = new Map();
  return {
    async reserve(userId) {
      const count = counts.get(userId) || 0;
      if (count >= LIFETIME_FREE_PHOTO_LIMIT) return false;
      counts.set(userId, count + 1);
      return true;
    },
    async release(userId) {
      const count = counts.get(userId) || 0;
      if (count < 1) return;
      counts.set(userId, count - 1);
    },
    clear() {
      counts.clear();
    },
  };
}

let firestoreDb = null;

function firestore() {
  if (!firestoreDb) {
    const { Firestore } = require("@google-cloud/firestore");
    firestoreDb = new Firestore();
  }
  return firestoreDb;
}

function createFirestoreQuota() {
  return {
    async reserve(userId) {
      const ref = firestore().collection(COLLECTION).doc(photoDocId(userId));
      return firestore().runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        const count = snap.exists ? Number(snap.get("count")) || 0 : 0;
        if (count >= LIFETIME_FREE_PHOTO_LIMIT) return false;
        tx.set(ref, { count: count + 1, updatedAt: new Date().toISOString() }, { merge: true });
        return true;
      });
    },
    async release(userId) {
      const ref = firestore().collection(COLLECTION).doc(photoDocId(userId));
      await firestore().runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists) return;
        const count = Number(snap.get("count")) || 0;
        if (count < 1) return;
        tx.set(ref, { count: count - 1, updatedAt: new Date().toISOString() }, { merge: true });
      });
    },
    clear() {},
  };
}

function createQuotaGate(options = {}) {
  const useFirestore = options.useFirestore != null
    ? options.useFirestore
    : Boolean(process.env.K_SERVICE);
  const store = useFirestore ? createFirestoreQuota() : createMemoryQuota();

  return {
    async claim(userId) {
      try {
        const reserved = await store.reserve(userId);
        return reserved ? "claimed" : "used";
      } catch (error) {
        console.error("Free photo quota check failed");
        return "unavailable";
      }
    },
    async release(userId) {
      await store.release(userId);
    },
    clear() {
      store.clear();
    },
  };
}

module.exports = {
  LIFETIME_FREE_PHOTO_LIMIT,
  photoDocId,
  createMemoryQuota,
  createQuotaGate,
};
