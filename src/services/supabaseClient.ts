import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL =
  'https://nvyitftuxfmrwqpebtdj.supabase.co';

const SUPABASE_PUBLISHABLE_KEY =
  'sb_publishable_sASgU7rzAxYDIIxf0GEetg_I-KRNAUk';

export const isSupabaseConfigured =
  SUPABASE_URL.startsWith('https://') &&
  SUPABASE_PUBLISHABLE_KEY.startsWith('sb_publishable_') &&
  !SUPABASE_PUBLISHABLE_KEY.includes('یہاں');

export const supabase = isSupabaseConfigured
  ? createClient(
      SUPABASE_URL,
      SUPABASE_PUBLISHABLE_KEY,
      {
        auth: {
          flowType: 'pkce',
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false
        }
      }
    )
  : null;
