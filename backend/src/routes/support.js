import { positiveId } from "./clients.js"

export function createSupportTicketRoute(support) {
  return async (request, response) => {
    if (response.locals.profile.role !== "technician") {
      return response.status(403).json({ error: "Apenas técnicos podem enviar chamados ao suporte externo." })
    }
    const orderId = positiveId(request.body?.orderId)
    const summary = typeof request.body?.summary === "string" ? request.body.summary.trim() : ""
    const description = typeof request.body?.description === "string" ? request.body.description.trim() : ""
    if (!orderId || !summary || summary.length > 200 || !description || description.length > 2000) {
      return response.status(400).json({ error: "Selecione uma OS e preencha o resumo e a descrição." })
    }
    if (!support) {
      return response.status(503).json({ error: "Configure a integração Jira no back-end." })
    }
    try {
      const order = await support.findOrder(orderId)
      if (!order) return response.status(404).json({ error: "Ordem de serviço não encontrada." })
      const ticket = await support.send({
        summary: `[TechFix OS ${order.number}] ${summary}`,
        description,
      })
      return response.status(201).json(ticket)
    } catch {
      return response.status(503).json({ error: "Não foi possível confirmar o envio. Confira a fila do Jira antes de tentar novamente." })
    }
  }
}
