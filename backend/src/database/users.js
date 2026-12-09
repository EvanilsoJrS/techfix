import { profileRole } from "../auth/profile.js"

const userFields = { id: true, nome: true, email: true, perfil: true, ativo: true }

function userRecord({ id, nome, email, perfil, ativo }) {
  return { id, name: nome, email, role: profileRole(perfil), active: ativo }
}

export async function readUsers(database) {
  const users = await database.usuario.findMany({
    orderBy: [{ nome: "asc" }, { id: "asc" }],
    select: userFields,
  })

  return users.map(userRecord)
}

export async function updateUser(database, actorId, targetId, changes) {
  return database.$transaction(async transaction => {
    // Serialize profile changes and recheck the acting administrator after acquiring the lock.
    await transaction.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(19051, 1)`
    const actor = await transaction.usuario.findUnique({
      where: { id: actorId },
      select: { ativo: true, perfil: true, authUserId: true },
    })
    if (!actor?.ativo || actor.perfil !== "ADMINISTRADOR" || !actor.authUserId) {
      return { kind: "forbidden" }
    }

    const target = await transaction.usuario.findUnique({
      where: { id: targetId },
      select: { authUserId: true, perfil: true },
    })
    if (!target) return { kind: "missing" }
    if (actorId === targetId && (changes.ativo === false || (changes.perfil && changes.perfil !== target.perfil))) {
      return { kind: "self-lockout" }
    }
    if (changes.ativo === true && !target.authUserId) return { kind: "unlinked" }
    if (target.perfil === "CLIENTE" && changes.perfil && changes.perfil !== "CLIENTE") {
      const client = await transaction.cliente.findUnique({ where: { usuarioId: targetId }, select: { id: true } })
      if (client) return { kind: "linked-client" }
    }

    const user = await transaction.usuario.update({ where: { id: targetId }, data: changes, select: userFields })
    return { kind: "updated", user: userRecord(user) }
  })
}

class InviteRejected extends Error {
  constructor(kind) {
    super("O convite não foi emitido.")
    this.kind = kind
  }
}

export async function createInvitedUser(database, invite, { name, email, perfil }) {
  try {
    return await database.$transaction(async transaction => {
      let reserved
      try {
        reserved = await transaction.usuario.create({
          data: { nome: name, email, perfil, ativo: false },
          select: { id: true },
        })
      } catch (error) {
        if (error.code === "P2002") throw new InviteRejected("duplicate")
        throw error
      }

      const result = await invite({ name, email })
      if (result.kind === "uncertain") return result
      if (result.kind !== "sent") throw new InviteRejected(result.kind)

      await transaction.usuario.update({
        where: { id: reserved.id },
        data: { authUserId: result.authUserId, ativo: true },
        select: { id: true },
      })
      return { kind: "sent", id: reserved.id }
    }, { timeout: 15000 })
  } catch (error) {
    if (error instanceof InviteRejected) return { kind: error.kind }
    throw error
  }
}
