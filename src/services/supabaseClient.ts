import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://nvyitftuxfmrwqpebtdj.supabase.co';

const SUPABASE_PUBLISHABLE_KEY = 'اپنی_اصل_Publishable_Key_یہاں_لکھیں';

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);
