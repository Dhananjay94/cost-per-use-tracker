import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth'
import { collection, deleteDoc, doc, getDocs, setDoc } from 'firebase/firestore'
import { auth, db } from './firebase'
import type { InboxItem, Item, RoutineBundle, UsageLog } from '../types/models'

export function observeUser(onUser: (user: User | null) => void): () => void {
  if (!auth) { onUser(null); return () => undefined }
  return onAuthStateChanged(auth, onUser)
}

export async function googleSignIn(): Promise<void> {
  if (!auth) throw new Error('Firebase is not configured.')
  await signInWithPopup(auth, new GoogleAuthProvider())
}

export async function googleSignOut(): Promise<void> {
  if (!auth) return
  await signOut(auth)
}

export async function getCloudItems(): Promise<Item[] | null> {
  if (!db || !auth?.currentUser) return null
  const snapshot = await getDocs(collection(db, 'users', auth.currentUser.uid, 'items'))
  return snapshot.docs.map((itemDoc) => itemDoc.data() as Item)
}

export async function getCloudBundles(): Promise<RoutineBundle[] | null> {
  if (!db || !auth?.currentUser) return null
  const snapshot = await getDocs(collection(db, 'users', auth.currentUser.uid, 'bundles'))
  return snapshot.docs.map((bundleDoc) => bundleDoc.data() as RoutineBundle)
}

export async function syncCloudBundles(bundles: readonly RoutineBundle[]): Promise<void> {
  if (!db || !auth?.currentUser) return
  const target = collection(db, 'users', auth.currentUser.uid, 'bundles')
  const snapshot = await getDocs(target)
  const nextIds = new Set(bundles.map((bundle) => bundle.id))
  await Promise.all(snapshot.docs.filter((bundleDoc) => !nextIds.has(bundleDoc.id)).map((bundleDoc) => deleteDoc(bundleDoc.ref)))
  await Promise.all(bundles.map((bundle) => setDoc(doc(target, bundle.id), bundle)))
}

export async function putCloudItem(item: Item): Promise<void> {
  if (db && auth?.currentUser) await setDoc(doc(db, 'users', auth.currentUser.uid, 'items', item.id), item)
}

export async function putCloudLog(log: UsageLog): Promise<void> {
  if (db && auth?.currentUser) await setDoc(doc(db, 'users', auth.currentUser.uid, 'usage_logs', log.id), log)
}

export async function deleteCloudLog(logId: string): Promise<void> {
  if (db && auth?.currentUser) await deleteDoc(doc(db, 'users', auth.currentUser.uid, 'usage_logs', logId))
}

export async function getCloudInbox(): Promise<InboxItem[] | null> {
  if (!db || !auth?.currentUser) return null
  const snapshot = await getDocs(collection(db, 'users', auth.currentUser.uid, 'inbox'))
  return snapshot.docs.map((inboxDoc) => inboxDoc.data() as InboxItem)
}

export async function putCloudInboxItem(item: InboxItem): Promise<void> {
  if (db && auth?.currentUser) await setDoc(doc(db, 'users', auth.currentUser.uid, 'inbox', item.id), item)
}
