export async function readOrderBudget(database, orderId, userId) {
  const [row] = await database.$queryRaw`
    SELECT b.id, b.status, b.valor_total::text AS total,
           COALESCE((
             SELECT jsonb_agg(jsonb_build_object(
               'id', i.id, 'type', CASE i.tipo_item WHEN 'PECA' THEN 'piece' ELSE 'service' END,
               'description', i.descricao, 'quantity', i.quantidade,
               'unitPrice', i.valor_unitario::text, 'subtotal', i.subtotal::text
             ) ORDER BY i.id)
             FROM techfix.itens_orcamento i WHERE i.orcamento_id = b.id
           ), '[]'::jsonb) AS items
    FROM techfix.ordens_servico o
    JOIN techfix.clientes c ON c.id = o.cliente_id
    LEFT JOIN techfix.orcamentos b ON b.ordem_servico_id = o.id
    WHERE o.id = ${orderId}::integer
      AND (${userId ?? null}::integer IS NULL OR c.usuario_id = ${userId ?? null}::integer)
  `
  return row?.id ? row : row ? { status: "none", items: [] } : null
}

export async function publishOrderBudget(database, orderId, technicianId, items, total) {
  return database.$transaction(async transaction => {
    const [order] = await transaction.$queryRaw`
      SELECT status FROM techfix.ordens_servico
      WHERE id = ${orderId}::integer FOR UPDATE
    `
    if (!order) return { kind: "missing" }
    if (order.status !== "DIAGNOSTICO") return { kind: "conflict" }

    const [existing] = await transaction.$queryRaw`
      SELECT id FROM techfix.orcamentos WHERE ordem_servico_id = ${orderId}::integer
    `
    if (existing) return { kind: "conflict" }

    const pieceIds = [...new Set(items.filter(item => item.pieceId !== null).map(item => item.pieceId))]
    const pieces = await transaction.$queryRaw`
      SELECT id, nome FROM techfix.pecas WHERE id = ANY(${pieceIds}::integer[])
    `
    const namesById = new Map(pieces.map(piece => [piece.id, piece.nome]))
    if (namesById.size !== pieceIds.length) return { kind: "invalid-piece" }
    const rows = items.map(item => ({
      tipo: item.pieceId === null ? "SERVICO" : "PECA",
      peca_id: item.pieceId,
      descricao: item.pieceId === null ? item.description : namesById.get(item.pieceId),
      quantidade: item.quantity,
      valor_unitario: item.unitPrice,
    }))

    const [budget] = await transaction.$queryRaw`
      INSERT INTO techfix.orcamentos (ordem_servico_id, valor_total)
      VALUES (${orderId}::integer, ${total}::numeric)
      RETURNING id, status, valor_total::text AS total
    `
    await transaction.$executeRaw`
      INSERT INTO techfix.itens_orcamento (orcamento_id, tipo_item, peca_id, descricao, quantidade, valor_unitario)
      SELECT ${budget.id}::integer, tipo, peca_id, descricao, quantidade, valor_unitario
      FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb)
        AS item(tipo text, peca_id integer, descricao text, quantidade integer, valor_unitario numeric)
    `
    await transaction.$executeRaw`
      UPDATE techfix.ordens_servico SET status = 'AGUARDANDO_APROVACAO' WHERE id = ${orderId}::integer
    `
    await transaction.$executeRaw`
      INSERT INTO techfix.historico_os (ordem_servico_id, usuario_id, status_anterior, status_novo, descricao)
      VALUES (${orderId}::integer, ${technicianId}::integer, 'DIAGNOSTICO', 'AGUARDANDO_APROVACAO', 'Orçamento enviado para aprovação')
    `
    return { kind: "published", budget }
  })
}

export async function decideOrderBudget(database, orderId, userId, approved) {
  const budgetStatus = approved ? "APROVADO" : "REJEITADO"
  const orderStatus = approved ? "EM_MANUTENCAO" : "ENCERRADA_SEM_REPARO"
  const event = approved ? "Orçamento aprovado pelo cliente" : "Orçamento rejeitado pelo cliente. Ordem encerrada sem reparo."

  return database.$transaction(async transaction => {
    const [order] = await transaction.$queryRaw`
      SELECT o.status
      FROM techfix.ordens_servico o
      JOIN techfix.clientes c ON c.id = o.cliente_id
      WHERE o.id = ${orderId}::integer AND c.usuario_id = ${userId}::integer
      FOR UPDATE OF o
    `
    if (!order) return { kind: "missing" }
    if (order.status !== "AGUARDANDO_APROVACAO") return { kind: "conflict" }

    const [updated] = await transaction.$queryRaw`
      WITH decided AS (
        UPDATE techfix.orcamentos
        SET status = ${budgetStatus}, data_resposta = GREATEST(clock_timestamp(), data_criacao)
        WHERE ordem_servico_id = ${orderId}::integer AND status = 'PENDENTE'
        RETURNING id, data_resposta
      ), changed AS (
        UPDATE techfix.ordens_servico o
        SET status = ${orderStatus},
            data_conclusao = CASE WHEN ${approved}::boolean THEN NULL
                              ELSE GREATEST(decided.data_resposta, o.data_abertura) END
        FROM decided
        WHERE o.id = ${orderId}::integer
        RETURNING o.id
      )
      INSERT INTO techfix.historico_os (ordem_servico_id, usuario_id, status_anterior, status_novo, descricao)
      SELECT id, ${userId}::integer, 'AGUARDANDO_APROVACAO', ${orderStatus}, ${event}
      FROM changed
      RETURNING ordem_servico_id
    `
    return updated ? { kind: "decided", budgetStatus, orderStatus } : { kind: "conflict" }
  })
}
