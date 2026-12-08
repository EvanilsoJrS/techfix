import { state } from "./store.js"

function orderListScreen() {
  return state.role === "client" ? "my-orders" : "orders"
}

function selectedOrder() {
  return state.records[orderListScreen()]?.find(order => String(order.id) === state.selectedId)
}

function orderStatusLabel(status) {
  const labels = {
    RECEBIDA: "Recebida", DIAGNOSTICO: "Diagnóstico", AGUARDANDO_APROVACAO: "Aguardando aprovação",
    AGUARDANDO_PECA: "Aguardando peça", EM_MANUTENCAO: "Em manutenção", CONCLUIDA: "Concluída",
    ENTREGUE: "Entregue", ENCERRADA_SEM_REPARO: "Encerrada sem reparo",
  }
  return labels[status] || status
}

function canEditSelectedOrder() {
  const order = selectedOrder()
  return Boolean(order) && orderStatusLabel(order.status) !== "Encerrada sem reparo"
}

function canCreateOrderBudget() {
  return state.role === "technician" && orderStatusLabel(selectedOrder()?.status) === "Diagnóstico" &&
    state.budget?.status === "none"
}

const nextTechnicianStatus = new Map([
  ["Recebida", ["DIAGNOSTICO"]],
  ["Em manutenção", ["AGUARDANDO_PECA", "CONCLUIDA"]],
  ["Aguardando peça", ["EM_MANUTENCAO"]],
  ["Concluída", ["ENTREGUE"]],
])

function nextOrderStatuses() {
  return nextTechnicianStatus.get(orderStatusLabel(selectedOrder()?.status)) ?? []
}

function canRegisterOrderPart() {
  return state.role === "technician" && orderStatusLabel(selectedOrder()?.status) === "Em manutenção"
}

export { canCreateOrderBudget, orderListScreen, selectedOrder, orderStatusLabel, canEditSelectedOrder, canRegisterOrderPart, nextOrderStatuses }
