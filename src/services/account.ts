import type { User } from 'firebase/auth'
import { isFirebaseConfigured } from './firebaseSettings'

export function observeAccount(onUser: (user: User | null) => void): () => void {
  if (!isFirebaseConfigured) { onUser(null); return () => undefined }
  let stopped = false
  let unsubscribe: () => void = () => {}
  void import('./firebaseCloud').then((cloud) => {
    if (stopped) return
    unsubscribe = cloud.observeUser(onUser)
  }).catch(() => onUser(null))
  return () => { stopped = true; unsubscribe() }
}

export async function connectGoogle(): Promise<void> {
  const cloud = await import('./firebaseCloud')
  await cloud.googleSignIn()
}

export async function disconnectGoogle(): Promise<void> {
  const cloud = await import('./firebaseCloud')
  await cloud.googleSignOut()
}
