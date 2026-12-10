export async function readOrderParts(database, orderId) {
  const [order] = await database.$queryRaw`
    SELECT id FROM techfix.ordens_servico WHERE id = ${orderId}::integer
  `
  if (!order) return null
  return database.$queryRaw`
    SELECT item.id, p.nome AS name, p.codigo AS sku, item.quantidade AS quantity,
           item.data_utilizacao AS date, u.nome AS technician
    FROM techfix.itens_os item
    JOIN techfix.pecas p ON p.id = item.peca_id
    LEFT JOIN techfix.movimentacoes_estoque m ON m.item_os_id = item.id
    LEFT JOIN techfix.usuarios u ON u.id = m.usuario_id
    WHERE item.ordem_servico_id = ${orderId}::integer
    ORDER BY item.data_utilizacao DESC, item.id DESC
  `
}

export async function registerOrderPart(database, orderId, technicianId, { pieceId, quantity, note }) {
  return database.$transaction(async transaction => {
    const [order] = await transaction.$queryRaw`
      SELECT status FROM techfix.ordens_servico WHERE id = ${orderId}::integer FOR UPDATE
    `
    if (!order) return { kind: "missing-order" }
    if (order.status !== "EM_MANUTENCAO") return { kind: "wrong-status" }

    const [piece] = await transaction.$queryRaw`
      UPDATE techfix.pecas
      SET quantidade = quantidade - ${quantity}::integer
      WHERE id = ${pieceId}::integer AND quantidade >= ${quantity}::integer
      RETURNING nome, quantidade AS balance
    `
    if (!piece) {
      const [existing] = await transaction.$queryRaw`
        SELECT id FROM techfix.pecas WHERE id = ${pieceId}::integer
      `
      return { kind: existing ? "balance" : "missing-piece" }
    }

    const [item] = await transaction.$queryRaw`
      INSERT INTO techfix.itens_os (ordem_servico_id, peca_id, quantidade)
      VALUES (${orderId}::integer, ${pieceId}::integer, ${quantity}::integer)
      RETURNING id
    `
    await transaction.$executeRaw`
      INSERT INTO techfix.movimentacoes_estoque (peca_id, usuario_id, item_os_id, tipo, quantidade, observacao)
      VALUES (${pieceId}::integer, ${technicianId}::integer, ${item.id}::integer, 'SAIDA', ${quantity}::integer, ${note})
    `
    const description = `Peça utilizada: ${piece.nome} · quantidade: ${quantity}`
    await transaction.$executeRaw`
      INSERT INTO techfix.historico_os (ordem_servico_id, usuario_id, descricao)
      VALUES (${orderId}::integer, ${technicianId}::integer, ${description})
    `
    return { kind: "recorded", id: item.id, balance: piece.balance }
  })
}
