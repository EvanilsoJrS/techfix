import { authClient, supabase } from "../config/supabase.js"
import { state } from "../state/store.js"

const pendingPasswordKey = userId => "techfix:initial-password:" + import.meta.env?.VITE_SUPABASE_URL + ":" + userId

function applySession(session) {
  const user = session.user
  state.authEmail = user.email || ""
  state.needsPassword = Boolean(localStorage.getItem(pendingPasswordKey(user.id)))
  state.authenticated = true
}

async function restoreSession(onSignedOut) {
  const url = new URL(window.location.href)
  const fragment = new URLSearchParams(url.hash.slice(1))
  const type = url.searchParams.get("type") ?? fragment.get("type")
  const tokenHash = url.searchParams.get("token_hash")
  const accessToken = fragment.get("access_token")
  const refreshToken = fragment.get("refresh_token")
  const callbackError = url.searchParams.has("error") || url.searchParams.has("error_code")
    || fragment.has("error") || fragment.has("error_code")
  const isCallback = callbackError || type === "invite" || tokenHash || accessToken || refreshToken

  if (isCallback) {
    for (const key of ["type", "token_hash", "error", "error_code", "error_description"]) {
      url.searchParams.delete(key)
    }
    url.hash = ""
    window.history.replaceState(window.history.state, "", url)
  }

  if (!supabase && !isCallback) return
  const auth = authClient()
  auth.onAuthStateChange(event => {
    if (event === "SIGNED_OUT") {
      clearSession()
      onSignedOut()
    }
  })

  if (isCallback) {
    const invalidInvite = "Convite inválido, expirado ou já usado. Solicite um novo convite."
    if (callbackError || type !== "invite") throw new Error(invalidInvite)

    let result
    if (tokenHash) {
      result = await auth.verifyOtp({ token_hash: tokenHash, type: "invite" })
    } else if (accessToken && refreshToken) {
      result = await auth.setSession({ access_token: accessToken, refresh_token: refreshToken })
    }
    const session = result?.data?.session
    if (result?.error || !session) throw new Error(invalidInvite)
    localStorage.setItem(pendingPasswordKey(session.user.id), "1")
    applySession(session)
    return
  }

  const { data, error } = await auth.getSession()
  if (error) throw new Error("Não foi possível restaurar a sessão. Entre novamente.")
  if (data.session) applySession(data.session)
}

async function signIn(email, password) {
  const { data, error } = await authClient().signInWithPassword({ email: email.trim(), password })
  if (error || !data.session) throw new Error(
    error?.code === "invalid_credentials"
      ? "E-mail ou senha inválidos."
      : "Não foi possível entrar. Tente novamente.",
  )
  applySession(data.session)
}

async function defineInitialPassword(password, confirmation) {
  if (password.length < 8) throw new Error("A senha deve ter pelo menos 8 caracteres.")
  if (password !== confirmation) throw new Error("As senhas não coincidem.")
  const auth = authClient()
  const { data: { session }, error: sessionError } = await auth.getSession()
  if (sessionError || !session || !state.needsPassword
    || !localStorage.getItem(pendingPasswordKey(session.user.id))) {
    throw new Error("A sessão do convite expirou. Solicite um novo convite.")
  }
  const { data, error } = await auth.updateUser({ password })
  if (error || !data.user) {
    throw new Error(error?.code === "weak_password"
      ? "Escolha uma senha mais forte que atenda às regras do Supabase."
      : "Não foi possível definir a senha. Tente novamente.")
  }
  localStorage.removeItem(pendingPasswordKey(session.user.id))
  applySession({ user: data.user })
}

async function getAccessToken() {
  const { data: { session }, error } = await authClient().getSession()
  if (!error && session && !localStorage.getItem(pendingPasswordKey(session.user.id))) {
    return session.access_token
  }
  const failure = new Error("Sua sessão expirou. Entre novamente.")
  failure.status = 401
  throw failure
}

function clearSession() {
  Object.assign(state, {
    loggedIn: false, role: null, user: null, records: {}, selectedId: null,
    authEmail: "", needsPassword: false, authenticated: false, budget: null, editId: null, ticket: null,
    menuOpen: false, toast: "", error: "", loading: false,
  })
}

async function signOut() {
  const { error } = await authClient().signOut({ scope: "local" })
  if (error) throw new Error("Não foi possível encerrar a sessão. Tente novamente.")
  clearSession()
}

export { restoreSession, signIn, signOut, defineInitialPassword, getAccessToken }

