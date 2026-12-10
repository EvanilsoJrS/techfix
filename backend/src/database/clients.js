const fields = { id: true, usuarioId: true, nome: true, email: true, cpf: true, telefone: true, endereco: true }

function clientRecord(row, administrator = true) {
  return {
    id: row.id,
    userId: row.usuarioId,
    name: row.nome,
    email: row.email,
    phone: row.telefone,
    address: row.endereco,
    ...(administrator ? { cpf: row.cpf } : {}),
  }
}

export async function readClients(database, administrator) {
  const rows = await database.cliente.findMany({
    select: fields,
    orderBy: [{ nome: "asc" }, { id: "asc" }],
  })
  return rows.map(row => clientRecord(row, administrator))
}

export async function readEligibleClientUsers(database) {
  const rows = await database.usuario.findMany({
    where: { perfil: "CLIENTE", authUserId: { not: null }, cliente: null },
    select: { id: true, nome: true, email: true },
    orderBy: [{ nome: "asc" }, { id: "asc" }],
  })
  return rows.map(({ id, nome, email }) => ({ id, name: nome, email }))
}

export async function createClient(database, data) {
  return database.$transaction(async transaction => {
    // The same lock is used for edits to user roles.
    await transaction.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(19051, 1)`
    const user = await transaction.usuario.findUnique({
      where: { id: data.usuarioId },
      select: { perfil: true, authUserId: true },
    })
    if (user?.perfil !== "CLIENTE" || !user.authUserId) return null
    return clientRecord(await transaction.cliente.create({ data, select: fields }))
  })
}

export async function updateClient(database, id, data) {
  return clientRecord(await database.cliente.update({ where: { id }, data, select: fields }))
}
