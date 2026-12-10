export function readInventory(database) {
  return database.$queryRaw`
    SELECT id, nome AS name, codigo AS sku, quantidade AS quantity,
           estoque_minimo AS minimum, valor_unitario::text AS "unitPrice",
           CASE WHEN quantidade = 0 THEN 'Esgotado'
                WHEN quantidade <= estoque_minimo THEN 'Baixo' ELSE 'Normal' END AS status
    FROM techfix.pecas ORDER BY nome, id
  `
}

export async function createPiece(database, piece) {
  const [row] = await database.$queryRaw`
    INSERT INTO techfix.pecas (nome, codigo, estoque_minimo, valor_unitario)
    VALUES (${piece.name}, ${piece.sku}, ${piece.minimum ?? 0}::integer, ${piece.unitPrice ?? null}::numeric)
    ON CONFLICT (codigo) DO NOTHING
    RETURNING id, quantidade AS quantity
  `
  return row ?? null
}

export async function updatePiece(database, id, piece) {
  const [row] = await database.$queryRaw`
    UPDATE techfix.pecas
    SET nome = COALESCE(${piece.name ?? null}, nome),
        codigo = COALESCE(${piece.sku ?? null}, codigo),
        estoque_minimo = COALESCE(${piece.minimum ?? null}::integer, estoque_minimo),
        valor_unitario = CASE WHEN ${Object.hasOwn(piece, "unitPrice")}::boolean
                              THEN ${piece.unitPrice ?? null}::numeric ELSE valor_unitario END
    WHERE id = ${id}::integer
    RETURNING id, quantidade AS quantity
  `
  return row ?? null
}

export async function recordStockMovement(database, userId, movement) {
  return database.$transaction(async transaction => {
    const [piece] = await transaction.$queryRaw`
      SELECT quantidade FROM techfix.pecas WHERE id = ${movement.pieceId}::integer FOR UPDATE
    `
    if (!piece) return { kind: "missing" }
    const quantity = piece.quantidade + (movement.type === "ENTRADA" ? movement.quantity : -movement.quantity)
    if (quantity < 0 || quantity > 2147483647) return { kind: "balance" }

    await transaction.$executeRaw`
      UPDATE techfix.pecas SET quantidade = ${quantity}::integer WHERE id = ${movement.pieceId}::integer
    `
    const [entry] = await transaction.$queryRaw`
      INSERT INTO techfix.movimentacoes_estoque (peca_id, usuario_id, tipo, quantidade, observacao)
      VALUES (${movement.pieceId}::integer, ${userId}::integer, ${movement.type}, ${movement.quantity}::integer, ${movement.note})
      RETURNING id
    `
    return { kind: "recorded", id: entry.id, quantity }
  })
}
