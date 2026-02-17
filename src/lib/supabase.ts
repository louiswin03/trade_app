// =============================================================
// Client Supabase — Remplace Docker (PostgreSQL + MinIO)
// =============================================================
// Supabase fournit PostgreSQL managé + Storage (S3) + Auth
// Les credentials sont dans .env : VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('⚠ Supabase credentials missing in .env — database features disabled');
}

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder'
);

// Vérifie si Supabase est configuré (pas les placeholders)
export const isSupabaseConfigured = () => {
  return !!supabaseUrl && !!supabaseAnonKey && !supabaseUrl.includes('placeholder');
};
