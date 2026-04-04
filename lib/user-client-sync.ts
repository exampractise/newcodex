'use client'

import { mutate } from 'swr'
import { useFeedStore } from '@/store/feedStore'
import { useUserStore } from '@/store/userStore'
import type { User } from '@/types'

type UserSnapshot = Partial<Pick<
  User,
  | 'id'
  | 'full_name'
  | 'username'
  | 'display_name'
  | 'bio'
  | 'avatar_url'
  | 'cover_url'
  | 'city'
  | 'current_city'
  | 'hometown'
  | 'pronouns'
  | 'relationship_status'
  | 'languages'
  | 'pinned_info'
  | 'is_verified'
  | 'is_private'
  | 'privacy_settings'
>> & { id: string }

const USERISH_KEYS = new Set([
  'avatar_url',
  'username',
  'display_name',
  'full_name',
  'bio',
  'cover_url',
  'is_verified',
  'is_private',
])

function isPlainObject(value: unknown): value is Record<string, any> {
  return Object.prototype.toString.call(value) === '[object Object]'
}

function looksLikeUserRecord(value: Record<string, any>) {
  return typeof value.id === 'string' && Array.from(USERISH_KEYS).some((key) => key in value)
}

function mergeSnapshot(target: Record<string, any>, snapshot: UserSnapshot) {
  const next = { ...target }
  for (const [key, value] of Object.entries(snapshot)) {
    if (value !== undefined) {
      next[key] = value
    }
  }
  return next
}

export function patchUserSnapshotInValue<T>(value: T, snapshot: UserSnapshot): T {
  if (Array.isArray(value)) {
    let changed = false
    const next = value.map((item) => {
      const patched = patchUserSnapshotInValue(item, snapshot)
      if (patched !== item) changed = true
      return patched
    })
    return (changed ? next : value) as T
  }

  if (!isPlainObject(value)) return value

  const shouldMerge = looksLikeUserRecord(value) && value['id'] === snapshot.id
  let next: Record<string, any> = shouldMerge ? mergeSnapshot(value, snapshot) : value
  let changed = shouldMerge

  for (const [key, child] of Object.entries(next)) {
    const patched = patchUserSnapshotInValue(child, snapshot)
    if (patched !== child) {
      if (!changed) {
        next = { ...next }
        changed = true
      }
      next[key] = patched
    }
  }

  return (changed ? next : value) as T
}

export function syncUserSnapshotAcrossClientCaches(snapshot: UserSnapshot | null | undefined) {
  if (!snapshot?.id) return

  const userStore = useUserStore.getState()
  const currentProfile = userStore.profile
  if (currentProfile?.id === snapshot.id) {
    const nextProfile = mergeSnapshot(currentProfile as any, snapshot)
    userStore.setProfile(nextProfile as any)
    try {
      localStorage.setItem('tryhushly-profile-v1', JSON.stringify(nextProfile))
    } catch {}
  }

  const feedState = useFeedStore.getState()
  let feedChanged = false
  const nextPostCache: Record<string, any> = {}
  for (const [postId, post] of Object.entries(feedState.postCache)) {
    const patched = patchUserSnapshotInValue(post, snapshot)
    nextPostCache[postId] = patched
    if (patched !== post) feedChanged = true
  }
  if (feedChanged) {
    useFeedStore.setState({ postCache: nextPostCache })
  }

  mutate(
    (key: unknown) => typeof key === 'string' && key.startsWith('/api/'),
    (current: any) => patchUserSnapshotInValue(current, snapshot),
    false
  )
}
