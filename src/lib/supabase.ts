// Cliente do Supabase. URL e chave pública vêm do ambiente (VITE_*), nunca do código.
// Sem as duas, o app roda como demonstração, sem login e sem banco.
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const chave = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabase = url && chave ? createClient(url, chave, { auth: { persistSession: true, autoRefreshToken: true } }) : null;
/** Com banco: pede login. Sem banco: demonstração com dados fictícios. */
export const comBanco = supabase !== null;
