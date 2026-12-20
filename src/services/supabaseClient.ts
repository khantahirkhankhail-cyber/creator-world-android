import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://nvyitftuxfmrwqpebtdj.supabase.co';

const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_sASgU7rzAxYDIIxf0GEetg_I-KRNAUk';

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);
