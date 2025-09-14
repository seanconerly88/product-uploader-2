// lib/supabase/browser.ts - Client-side only
import { createClient } from '@supabase/supabase-js'
import { Database } from './types'

let _supabase: ReturnType<typeof createClient<Database>> | null = null

export function getBrowserSupabase() {
  if (typeof window === 'undefined') {
    throw new Error('getBrowserSupabase() can only be called in browser environment')
  }
  
  if (!_supabase) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    
    _supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    })
  }
  
  return _supabase
}