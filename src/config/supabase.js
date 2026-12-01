import { createClient } from "@supabase/supabase-js"

const url = import.meta.env?.VITE_SUPABASE_URL?.trim()
const key = import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

const supabase = /^https?:\/\//i.test(url || "") && key ? createClient(url, key, {
  auth: { detectSessionInUrl: false, flowType: "implicit", persistSession: true, autoRefreshToken: true },
}) : null

function authClient() {
  if (!supabase) throw new Error("Configure a URL e a chave publicável do Supabase no arquivo .env.")
  return supabase.auth
}

export { supabase, authClient }

