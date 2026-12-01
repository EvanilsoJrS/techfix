import { budgetView, formatCurrency } from "../features/budget/view.js"
import { dashboardView } from "../features/dashboard/view.js"
import { orderTabs } from "../features/orders/tabs.js"
import { orderStatusLabel } from "../state/order.js"
import { forms, renderForm } from "../pages/forms.js"
import { profileView, logoutView } from "../pages/account.js"
import { state } from "../state/store.js"
import { canAccess } from "../config/permissions.js"
import { roles } from "../config/roles.js"
import { selectedOrder, canRegisterOrderPart } from "../state/order.js"
import { heading, field, escapeHtml, statusBadge } from "../components/markup.js"

const titles = {
  dashboard: "Dashboard", users: "Usuários", clients: "Clientes", equipment: "Equipamentos",
  orders: "Ordens de serviço", inventory: "Estoque", "my-orders": "Minhas ordens de serviço",
  "my-equipment": "Meus equipamentos", profile: "Perfil", support: "Suporte",
  "client-detail": "Detalhes do cliente", "order-detail": "Detalhes da ordem",
  "order-history": "Histórico", budget: "Orçamento", "used-parts": "Peças utilizadas",
}
const editor = { users: "user-form", clients: "client-form", equipment: "equipment-form", inventory: "piece-form" }
const orderDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" })
function formatDate(value) {
  const timestamp = Date.parse(value)
  return Number.isFinite(timestamp) ? escapeHtml(orderDate.format(timestamp)) : escapeHtml(value)
}

function recordCell(record, key, isOrderList) {
  const isOrderHistory = state.screen === "order-history"
  if ((isOrderList || isOrderHistory) && key === "status" && record.status) return statusBadge(record.status)
  if ((isOrderList && key === "opened") || ((isOrderHistory || state.screen === "used-parts") && key === "date")) {
    return formatDate(record[key])
  }
  if (key === "active") return statusBadge(record.active ? "Ativo" : "Inativo")
  if (state.screen === "inventory" && key === "unitPrice") return record.unitPrice == null ? "—" : formatCurrency(record.unitPrice)
  if (key === "role" && state.screen === "users") {
    return escapeHtml(roles[record.role]?.label ?? record.role)
  }
  return escapeHtml(record[key])
}

function usedPartsView(header) {
  const records = state.records["used-parts"] || []
  const available = (state.records["used-parts-catalog"] || []).filter(piece => piece.quantity > 0)
  const draft = state.partDraft
  const error = state.error ? `<p role="alert">${escapeHtml(state.error)}</p>` : ""
  const content = header + orderTabs("used-parts") + error + recordTable(records)
  if (!canRegisterOrderPart() || !state.records["used-parts"]) return content
  if (!available.length) return content + '<p>Nenhuma peça com saldo disponível no estoque.</p>'
  const options = available.map(piece => `<option value="${escapeHtml(piece.id)}"${String(piece.id) === draft?.pieceId ? " selected" : ""}>${escapeHtml(piece.name)} · saldo ${escapeHtml(piece.quantity)}</option>`).join("")
  return content + `<form class="panel form-card" id="part-form">
    <div class="form-grid">
      ${field("Peça", `<select name="pieceId" required><option value="">Selecione a peça</option>${options}</select>`, true)}
      ${field("Quantidade", `<input name="quantity" type="number" min="1" max="2147483647" step="1" value="${escapeHtml(draft?.quantity ?? 1)}" required>`)}
      ${field("Observação (opcional)", `<textarea name="note" rows="3" maxlength="1000">${escapeHtml(draft?.note)}</textarea>`, true)}
    </div>
    <div class="form-actions"><button class="button button--primary">Registrar peça</button></div>
  </form>`
}
function rowActions(record) {
  const id = escapeHtml(record.id)
  const target = editor[state.screen]
  const edit = target && canAccess(target) ? `<button class="link-button" data-screen="${target}" data-id="${id}">Editar</button>` : ""
  if (state.screen === "users" && canAccess("user-form") && typeof record.active === "boolean" &&
      String(record.id) !== String(state.user?.id)) {
    return edit + ` <button class="link-button" data-action="toggle-user" data-id="${id}">${record.active ? "Desativar" : "Ativar"}</button>`
  }
  return edit
}
function recordTable(records) {
  if (!records.length) return '<section class="panel detail-section"><p>Nenhum registro encontrado.</p></section>'
  const labels = { id:"ID", name:"Nome", client:"Cliente", device:"Equipamento", status:"Situação", email:"E-mail", model:"Modelo", sku:"Código", quantity:"Quantidade", opened:"Abertura", title:"Título", date:"Data", description:"Descrição", unitPrice:"Valor unitário", total:"Total", value:"Valor", technician:"Técnico", role:"Perfil", active:"Situação", minimum:"Estoque mínimo", subtotal:"Subtotal", category:"Categoria" }
  const isOrderList = ["orders", "my-orders"].includes(state.screen)
  if (state.screen === "equipment") Object.assign(labels, { type: "Tipo", brand: "Marca", serialNumber: "Número de série / IMEI" })
  const columns = isOrderList ? ["number", ...(state.screen === "orders" ? ["client"] : []), "device", "opened", "status"] :
    state.screen === "order-history" ? ["date", "description", "status"] : Object.keys(labels)
  labels.number = "Nº da OS"
  const keys = columns.filter(key => records.some(record => Object.hasOwn(record,key)))
  return `<section class="panel list-panel"><div class="table-wrap"><table class="data-table"><thead><tr>
  ${keys.map(key => `<th>${labels[key]}</th>`).join("")}<th></th></tr></thead><tbody>
  ${records.map(record => `<tr>${keys.map(key => `<td>${recordCell(record, key, isOrderList)}</td>`).join("")}<td>${rowActions(record)}
  ${["clients","orders","my-orders"].includes(state.screen) ? `<button data-screen="${state.screen === "clients" ? "client-detail" : "order-detail"}" data-id="${escapeHtml(record.id)}">Abrir</button>` : ""}</td></tr>`).join("")}</tbody></table></div></section>`
}
function detailPanel(title, content, subtitle = "") {
  return `<section class="panel"><header class="panel__header"><div><h2>${title}</h2>
    ${subtitle ? `<p>${subtitle}</p>` : ""}</div></header>${content}</section>`
}

function clientDetailView(client) {
  const belongsToClient = record => String(record.clientId) === String(client.id)
  const equipment = (state.records.equipment ?? []).filter(belongsToClient)
  const orders = (state.records.orders ?? []).filter(belongsToClient)
  const edit = canAccess("client-form")
    ? `<button class="button button--outline" data-screen="client-form" data-id="${escapeHtml(client.id)}">Editar dados</button>`
    : ""
  const devices = equipment.length
    ? `<ul class="detail-devices">${equipment.map(device => `<li><strong>${escapeHtml([device.brand, device.model].filter(Boolean).join(" "))}</strong><small>${escapeHtml(device.type)}</small></li>`).join("")}</ul>`
    : '<p class="detail-body">Nenhum equipamento cadastrado.</p>'
  const history = orders.length
    ? `<ul class="detail-list">${orders.map(order => `<li>
      <button class="detail-order-link" data-screen="order-detail" data-id="${escapeHtml(order.id)}">
        <span><strong>${escapeHtml(order.number)}</strong><small>${escapeHtml(order.device)} · ${escapeHtml(order.description)}</small></span>
        ${statusBadge(order.status)}
      </button></li>`).join("")}</ul>`
    : '<p class="detail-body">Nenhuma ordem de serviço registrada.</p>'
  return heading(escapeHtml(client.name), "", edit, "Clientes / Detalhes") +
    `<div class="client-summary-grid"><section class="panel">
      <header class="panel__header"><h2>Contato</h2></header>
      <dl class="detail-body detail-contact">
        <div><dt>E-mail</dt><dd>${escapeHtml(client.email || "—")}</dd></div>
        <div><dt>Telefone</dt><dd>${escapeHtml(client.phone || "—")}</dd></div>
        <div><dt>Endereço</dt><dd>${escapeHtml(client.address || "—")}</dd></div>
      </dl></section>
      <div class="detail-stack">${detailPanel("Equipamentos", devices)}${detailPanel("Histórico de ordens", history)}</div>
    </div>`
}

function orderDetailView(order) {
  const update = canAccess("order-status")
    ? '<button class="button button--primary" data-screen="order-status">Atualizar status</button>'
    : ""
  const events = state.records["summary-history"]
  const timeline = events?.length
    ? `<ol class="detail-timeline">${[...events].reverse().map(event => `<li><strong>${escapeHtml(event.description || orderStatusLabel(event.status) || "Atualização")}</strong>
      <small>${formatDate(event.date)}</small></li>`).join("")}</ol>`
    : `<p class="detail-body">${events === null ? "Não foi possível carregar o andamento." : "Nenhuma atualização registrada."}</p>`
  const device = `<div class="detail-body"><strong>${escapeHtml(order.device)}</strong><small>${escapeHtml(order.deviceType)}</small></div>`
  return heading(order.device ? `Reparo ${escapeHtml(order.device)}` : "Detalhes da ordem", "", update, `Ordens de serviço / ${escapeHtml(order.number)}`) +
    orderTabs("order-detail") + `<div class="order-detail-grid">
      <div class="order-main"><section class="panel order-hero">
        <div><span>${escapeHtml(order.number)}</span>${order.status ? statusBadge(order.status) : ""}</div>
        <h2>Problema relatado</h2><p>${escapeHtml(order.description || "Sem descrição registrada.")}</p>
      </section>${detailPanel("Andamento do serviço", timeline, "Histórico de atualizações")}</div>
      <aside class="order-aside">
        ${state.role !== "client" && order.client ? detailPanel("Cliente", `<div class="detail-body"><strong>${escapeHtml(order.client)}</strong></div>`) : ""}
        ${detailPanel("Equipamento", device)}
      </aside>
    </div>`
}

function view() {
  if (forms[state.screen]) return (state.screen === "diagnostic" ? orderTabs("diagnostic") : "") + renderForm()
  if (state.screen === "profile") return profileView()
  if (state.screen === "logout") return logoutView()
  if (state.screen === "support") {
    const header = heading("Suporte externo","")
    if (state.role !== "technician") return header + '<section class="panel detail-section">Apenas técnicos podem enviar chamados ao suporte externo.</section>'
    if (state.loading) return header + '<p role="status">Carregando ordens…</p>'
    const orders = state.records.orders ?? []
    if (!orders.length) return header + `<p role="status">${escapeHtml(state.error || "Nenhuma ordem de serviço disponível.")}</p>`
    const draft = state.supportDraft ?? {}
    const options = orders.map(order => `<option value="${escapeHtml(order.id)}" ${String(order.id) === draft.orderId ? "selected" : ""}>${escapeHtml(order.number)} — ${escapeHtml(order.device)}</option>`).join("")
    const ticket = state.ticket
    return header + `<section class="panel support-integration"><header class="panel__header"><h2>Atendimento integrado</h2></header>
      <form id="support-form">
        <fieldset ${state.supportSubmitting ? "disabled" : ""}>
          <div class="support-form">
            ${field("OS relacionada", `<select name="orderId" required><option value="">Selecione a OS</option>${options}</select>`)}
            ${field("Resumo", `<input name="summary" maxlength="200" value="${escapeHtml(draft.summary ?? "")}" required>`)}
          </div>
          ${field("Descrição", `<textarea name="description" rows="4" maxlength="2000" required>${escapeHtml(draft.description ?? "")}</textarea>`)}
          <button class="button button--primary">${state.supportSubmitting ? "Enviando…" : "Enviar chamado ao Jira"}</button>
        </fieldset>
      </form>
      <p role="status" class="support-result${ticket ? " support-result--success" : ""}">${ticket ? `Chamado criado. <a href="${escapeHtml(ticket.url)}" target="_blank" rel="noopener noreferrer">Abrir ${escapeHtml(ticket.issueKey)} no Jira</a>` : escapeHtml(state.error || "")}</p></section>`
  }
  const newScreens = { users: "user-form", clients: "client-form", equipment: "equipment-form", inventory: "piece-form", "my-orders": "order-form" }
  const target = newScreens[state.screen]
  const newLabel = { clients: "Novo cliente", equipment: "Novo equipamento", "my-orders": "Abrir OS", inventory: "Nova peça" }[state.screen] || "Novo cadastro"
  const action = target && canAccess(target) ? `<button class="button button--primary" data-screen="${target}">${newLabel}</button>` : ""
  const header = heading(titles[state.screen] || "TechFix", "", action)
  if (state.loading) return header + '<p role="status">Carregando…</p>'
  if (state.screen === "used-parts") return usedPartsView(header)
  if (state.error && !state.draftingBudget) return header + `<p role="alert">${escapeHtml(state.error)}</p>`
  if (state.screen === "order-detail") {
    const order = selectedOrder()
    if (!order) return header + '<p>Selecione uma ordem na listagem.</p>'
    return orderDetailView(order)
  }
  const records = state.records[state.screen] || []
  if (state.screen === "client-detail") {
    const client = state.records.clients?.find(item => String(item.id) === state.selectedId)
    return client ? clientDetailView(client) : header + "<p>Selecione um cliente.</p>"
  }
  if (state.screen === "dashboard") {
    return header + dashboardView({
      metrics: records,
      orders: state.records["dashboard-orders"] || [],
      stock: state.records["dashboard-stock"] || [],
    })
  }
  if (state.screen === "my-equipment" && records.length) {
    return header + `<section class="customer-device-grid">${records.map(device => `<article class="panel customer-device"><div><small>${escapeHtml(device.type)}</small><h2>${escapeHtml([device.brand,device.model].filter(Boolean).join(" ") || device.name)}</h2></div></article>`).join("")}</section>`
  }
  if (state.screen === "budget") return budgetView()
  return header + (state.screen === "order-history" ? orderTabs(state.screen) : "") + recordTable(records) +
    (state.screen === "inventory" && canAccess("stock-movement") ? '<button class="button button--outline" data-screen="stock-movement">Movimentar estoque</button>' : "")
}
export { view, forms }
