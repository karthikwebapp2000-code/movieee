/**
 * lib/firebase.ts
 * ---------------
 * Firebase Admin SDK singleton.
 * Reads credentials from environment variables — never from committed files.
 *
 * Required env vars:
 *   FIREBASE_PROJECT_ID
 *   FIREBASE_PRIVATE_KEY   (the full PEM string, with literal \n)
 *   FIREBASE_CLIENT_EMAIL
 */

import { initializeApp, getApps, cert, App } from "firebase-admin/app";
import { getFirestore, Firestore } from "firebase-admin/firestore";

let app: App;
let _db: Firestore;

function getApp(): App {
  if (!app) {
    if (getApps().length > 0) {
      app = getApps()[0];
    } else {
      const projectId   = process.env.FIREBASE_PROJECT_ID;
      const privateKey  = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
      const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;

      if (!projectId || !privateKey || !clientEmail) {
        throw new Error(
          "Missing Firebase env vars: FIREBASE_PROJECT_ID, FIREBASE_PRIVATE_KEY, FIREBASE_CLIENT_EMAIL"
        );
      }

      app = initializeApp({
        credential: cert({ projectId, privateKey, clientEmail }),
      });
    }
  }
  return app;
}

export function getDb(): Firestore {
  if (!_db) {
    getApp();
    _db = getFirestore();
    // Use ISO strings for dates (not Timestamp objects)
    _db.settings({ ignoreUndefinedProperties: true });
  }
  return _db;
}

export const db = new Proxy({} as Firestore, {
  get(_target, prop) {
    return (getDb() as any)[prop];
  },
});
