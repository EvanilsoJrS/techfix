export async function readDashboardMetrics(database) {
  const [counts] = await database.$queryRaw`
    WITH month_bounds AS (
      SELECT date_trunc('month', now() AT TIME ZONE 'America/Sao_Paulo') AS local_start
    )
    SELECT count(*) FILTER (
             WHERE status IN ('RECEBIDA', 'DIAGNOSTICO', 'AGUARDANDO_APROVACAO',
                              'AGUARDANDO_PECA', 'EM_MANUTENCAO')
           ) AS abertas,
           count(*) FILTER (WHERE status = 'DIAGNOSTICO') AS diagnostico,
           count(*) FILTER (WHERE status = 'AGUARDANDO_PECA') AS aguardando_peca,
           count(*) FILTER (
             WHERE status IN ('CONCLUIDA', 'ENTREGUE')
               AND data_conclusao >= (local_start AT TIME ZONE 'America/Sao_Paulo')
               AND data_conclusao < ((local_start + interval '1 month') AT TIME ZONE 'America/Sao_Paulo')
           ) AS concluidas
    FROM techfix.ordens_servico
    CROSS JOIN month_bounds
  `

  return [
    { title: "OS abertas", value: Number(counts.abertas) },
    { title: "Em diagnóstico", value: Number(counts.diagnostico) },
    { title: "Aguardando peça", value: Number(counts.aguardando_peca) },
    { title: "Concluídas no mês", value: Number(counts.concluidas) },
  ]
}
import { readOrders } from "./orders.js"


export function readDashboard(database) {
  return database.$transaction(async transaction => {
    const items = await readDashboardMetrics(transaction)
    const orders = await readOrders(transaction, undefined, 4)
    const inventorySummary = await transaction.$queryRaw`
      SELECT id, nome AS name, quantidade AS quantity,
             CASE WHEN quantidade = 0 THEN 'Esgotado'
                  WHEN quantidade <= estoque_minimo THEN 'Baixo' ELSE 'Normal' END AS status
      FROM techfix.pecas
      ORDER BY CASE WHEN quantidade = 0 THEN 0
                    WHEN quantidade <= estoque_minimo THEN 1 ELSE 2 END,
               quantidade, nome, id
      LIMIT 3
    `
    const recentOrders = orders.map(({ id, number, client, device, status, opened }) => ({
      id, number, client, device, status, opened,
    }))
    return { items, recentOrders, inventorySummary }
  }, { isolationLevel: "RepeatableRead" })
}
