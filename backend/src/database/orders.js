export async function readOrders(database, userId, limit = null) {
  return database.$queryRaw`
    SELECT os.id, os.numero_os AS number, c.nome AS client, os.cliente_id AS "clientId", e.tipo AS "deviceType",
           concat_ws(' ', e.marca, e.modelo) AS device, os.status,
           os.descricao_problema AS description, os.data_abertura AS opened
    FROM techfix.ordens_servico os
    JOIN techfix.clientes c ON c.id = os.cliente_id
    JOIN techfix.equipamentos e ON (e.id, e.cliente_id) = (os.equipamento_id, os.cliente_id)
    WHERE ${userId ?? null}::integer IS NULL OR c.usuario_id = ${userId ?? null}::integer
    ORDER BY os.data_abertura DESC, os.id DESC
    LIMIT ${limit}::integer
  `
}

export async function openOrder(database, userId, equipmentId, description) {
  const [order] = await database.$queryRaw`
    WITH selected_equipment AS (
      SELECT e.id, e.cliente_id
      FROM techfix.equipamentos e
      JOIN techfix.clientes c ON c.id = e.cliente_id
      WHERE e.id = ${equipmentId}::integer AND c.usuario_id = ${userId}::integer
    ), numbered AS (
      SELECT *, nextval(pg_get_serial_sequence('techfix.ordens_servico', 'id')) AS order_id
      FROM selected_equipment
    ), created AS (
      INSERT INTO techfix.ordens_servico (id, cliente_id, equipamento_id, numero_os, status, descricao_problema)
      SELECT order_id, cliente_id, id, 'OS-' || order_id, 'RECEBIDA', ${description}
      FROM numbered
      RETURNING id, numero_os AS number, status, data_abertura AS opened
    ), recorded AS (
      INSERT INTO techfix.historico_os (ordem_servico_id, usuario_id, status_novo, descricao)
      SELECT id, ${userId}::integer, status, 'Ordem recebida' FROM created
      RETURNING ordem_servico_id
    )
    SELECT created.* FROM created JOIN recorded ON recorded.ordem_servico_id = created.id
  `
  return order ?? null
}

export async function changeOrderStatus(database, userId, orderId, { previous, status, description }) {
  const [result] = await database.$queryRaw`
    WITH updated AS (
      UPDATE techfix.ordens_servico
      SET status = ${status},
          usuario_responsavel_id = CASE WHEN ${status} = 'DIAGNOSTICO'
            THEN COALESCE(usuario_responsavel_id, ${userId}::integer) ELSE usuario_responsavel_id END,
          data_conclusao = CASE WHEN ${status} = 'CONCLUIDA'
            THEN GREATEST(clock_timestamp(), data_abertura) ELSE data_conclusao END
      WHERE id = ${orderId}::integer AND status = ${previous}
      RETURNING id, status
    ), recorded AS (
      INSERT INTO techfix.historico_os
        (ordem_servico_id, usuario_id, status_anterior, status_novo, descricao)
      SELECT id, ${userId}::integer, ${previous}, status, ${description}
      FROM updated
      RETURNING ordem_servico_id
    )
    SELECT CASE
      WHEN EXISTS (SELECT FROM recorded) THEN 'updated'
      WHEN EXISTS (SELECT FROM techfix.ordens_servico WHERE id = ${orderId}::integer) THEN 'conflict'
      ELSE 'missing'
    END AS kind
  `
  return result.kind
}

export async function readOrderDiagnostics(database, orderId) {
  const [order] = await database.$queryRaw`
    SELECT id FROM techfix.ordens_servico WHERE id = ${orderId}::integer
  `
  if (!order) return null
  return database.$queryRaw`
    SELECT d.id, d.descricao AS description, d.procedimentos AS procedures,
           u.nome AS technician, d.data_registro AS date
    FROM techfix.diagnosticos d
    JOIN techfix.usuarios u ON u.id = d.tecnico_id
    WHERE d.ordem_servico_id = ${orderId}::integer
    ORDER BY d.data_registro DESC, d.id DESC
  `
}

export async function recordOrderDiagnostic(database, orderId, technicianId, description, procedures) {
  const [result] = await database.$queryRaw`
    WITH selected AS (
      SELECT id FROM techfix.ordens_servico
      WHERE id = ${orderId}::integer AND status = 'DIAGNOSTICO'
      FOR UPDATE
    ), created AS (
      INSERT INTO techfix.diagnosticos (ordem_servico_id, tecnico_id, descricao, procedimentos)
      SELECT id, ${technicianId}::integer, ${description}, ${procedures} FROM selected
      RETURNING id, ordem_servico_id
    ), recorded AS (
      INSERT INTO techfix.historico_os (ordem_servico_id, usuario_id, descricao)
      SELECT ordem_servico_id, ${technicianId}::integer, 'Diagnóstico técnico registrado' FROM created
      RETURNING ordem_servico_id
    )
    SELECT (SELECT created.id FROM created JOIN recorded USING (ordem_servico_id)) AS id,
           EXISTS (SELECT FROM techfix.ordens_servico WHERE id = ${orderId}::integer) AS found
  `
  return result
}

export async function readOrderHistory(database, orderId, userId) {
  const [order] = await database.$queryRaw`
    SELECT os.id
    FROM techfix.ordens_servico os
    JOIN techfix.clientes c ON c.id = os.cliente_id
    WHERE os.id = ${orderId}::integer
      AND (${userId ?? null}::integer IS NULL OR c.usuario_id = ${userId ?? null}::integer)
  `
  if (!order) return null
  return database.$queryRaw`
    SELECT h.id, h.descricao AS description, h.status_novo AS status,
           h.data_evento AS date
    FROM techfix.historico_os h
    WHERE h.ordem_servico_id = ${order.id}::integer
    ORDER BY h.data_evento DESC, h.id DESC
  `
}
