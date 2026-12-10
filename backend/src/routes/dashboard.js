export function dashboardRoute(readDashboard) {
  return async function dashboard(_request, response) {
    if (!["administrator", "technician"].includes(response.locals.profile.role)) {
      return response.status(403).json({ error: "Seu perfil não tem acesso ao painel." })
    }

    try {
      return response.json(await readDashboard())
    } catch {
      return response.status(503).json({ error: "O dashboard está temporariamente indisponível." })
    }
  }
}
