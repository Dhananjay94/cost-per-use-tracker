import { getApp, getApps, initializeApp } from 'firebase/app'
import { getAuth, type Auth } from 'firebase/auth'
import { initializeFirestore, persistentLocalCache, type Firestore } from 'firebase/firestore'
import { firebaseConfig, isFirebaseConfigured } from './firebaseSettings'

let auth: Auth | null = null
let db: Firestore | null = null

if (isFirebaseConfigured) {
  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig)
  auth = getAuth(app)
  db = initializeFirestore(app, { localCache: persistentLocalCache() })
}

export { auth, db, isFirebaseConfigured }
