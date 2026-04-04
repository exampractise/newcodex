'use client'

import { useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { syncUserSnapshotAcrossClientCaches } from '@/lib/user-client-sync'

export function useRealtimeUserSync() {
  useEffect(() => {
    const channel = supabase
      .channel('users:realtime-sync')
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'users',
      }, (payload) => {
        const next = payload.new as any
        if (!next?.id) return

        syncUserSnapshotAcrossClientCaches({
          id: next.id,
          full_name: next.full_name ?? null,
          username: next.username ?? null,
          display_name: next.display_name ?? null,
          bio: next.bio ?? null,
          avatar_url: next.avatar_url ?? null,
          cover_url: next.cover_url ?? null,
          city: next.city ?? null,
          current_city: next.current_city ?? null,
          hometown: next.hometown ?? null,
          pronouns: next.pronouns ?? null,
          relationship_status: next.relationship_status ?? null,
          languages: Array.isArray(next.languages) ? next.languages : null,
          pinned_info: next.pinned_info ?? null,
          is_verified: !!next.is_verified,
          is_private: !!next.is_private,
          privacy_settings: next.privacy_settings ?? undefined,
        })
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])
}
