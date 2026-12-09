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
