const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

function authEndpoint(url, path) {
  const endpoint = new URL(path, url)
  if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password) {
    throw new Error("SUPABASE_URL deve ser uma URL HTTPS do projeto.")
  }
  return endpoint
}

export function createTokenVerifier({ url, key, fetchUser = fetch }) {
  return async function verifyToken(token) {
    if (!url || !key) throw new Error("Configuração do Supabase Auth ausente.")

    const result = await fetchUser(authEndpoint(url, "/auth/v1/user"), {
      headers: { apikey: key, Authorization: `Bearer ${token}` },
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    })

    if ([401, 403].includes(result.status)) return null
    if (!result.ok) throw new Error("Falha na consulta ao Supabase Auth.")

    const user = await result.json()
    if (typeof user?.id !== "string" || !uuid.test(user.id)) {
      throw new Error("Resposta inválida do Supabase Auth.")
    }
    return user.is_anonymous === true ? null : user.id
  }
}

export function createAuthInviter({ url, secretKey, redirectTo, send = fetch }) {
  return async function invite({ email, name }) {
    if (!url || !secretKey?.startsWith("sb_secret_")) return { kind: "unavailable" }

    const endpoint = authEndpoint(url, "/auth/v1/invite")
    endpoint.searchParams.set("redirect_to", redirectTo)

    try {
      const result = await send(endpoint, {
        method: "POST",
        headers: {
          apikey: secretKey,
          Authorization: `Bearer ${secretKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, data: { name } }),
        redirect: "error",
        signal: AbortSignal.timeout(6000),
      })
      if (result.status === 429) return { kind: "rate-limited" }
      if (!result.ok) {
        const error = await result.json().catch(() => null)
        const code = error?.error_code ?? error?.code
        if (["email_exists", "user_already_exists"].includes(code) || result.status === 409) {
          return { kind: "duplicate" }
        }
        return { kind: result.status >= 500 ? "uncertain" : "unavailable" }
      }

      const body = await result.json()
      const user = body?.user ?? body
      return typeof user?.id === "string" && uuid.test(user.id) && user.email?.toLowerCase() === email
        ? { kind: "sent", authUserId: user.id }
        : { kind: "uncertain" }
    } catch {
      return { kind: "uncertain" }
    }
  }
}
