const fields = {
  id: true, clienteId: true, tipo: true, marca: true, modelo: true, numeroSerie: true,
  cliente: { select: { nome: true } },
}

function equipmentRecord(row) {
  return {
    id: row.id,
    clientId: row.clienteId,
    client: row.cliente.nome,
    type: row.tipo,
    brand: row.marca,
    model: row.modelo,
    serialNumber: row.numeroSerie,
  }
}

export async function readEquipment(database, userId) {
  const rows = await database.equipamento.findMany({
    where: userId === undefined ? undefined : { cliente: { usuarioId: userId } },
    orderBy: [{ marca: "asc" }, { modelo: "asc" }, { id: "asc" }],
    select: fields,
  })
  return rows.map(equipmentRecord)
}

export async function createEquipment(database, data) {
  return equipmentRecord(await database.equipamento.create({ data, select: fields }))
}

export async function updateEquipment(database, id, data) {
  return equipmentRecord(await database.equipamento.update({ where: { id }, data, select: fields }))
}
