import { roles } from "../config/roles.js"
import { state } from "../state/store.js"
import { nextOrderStatuses, orderStatusLabel, selectedOrder } from "../state/order.js"
import { heading, field, escapeHtml } from "../components/markup.js"

const forms = {
  "user-form": ["users", "Novo usuário", [["name","Nome"],["email","E-mail","email"],["role","Perfil","role"]]],
  "client-form": ["clients", "Novo cliente", [["name","Nome"],["email","E-mail de contato","email"],["phone","Telefone","tel"],["cpf","CPF"],["address","Endereço"]]],
  "equipment-form": ["equipment", "Novo equipamento", [["type","Tipo","equipment-type"],["brand","Marca"],["model","Modelo"],["serialNumber","Número de série / IMEI"]]],
  "piece-form": ["inventory", "Nova peça", [["name","Nome"],["sku","SKU"],["unitPrice","Preço unitário de referência","optional-price"],["minimum","Estoque mínimo","stock-minimum"]]],
  "order-form": ["orders", "Nova ordem de serviço", [["equipmentId","ID do equipamento"],["description","Problema relatado","textarea"]]],
  diagnostic: ["diagnostic", "Diagnóstico técnico", []],
  "order-status": ["status", "Atualizar status", []],
  "stock-movement": ["movements", "Movimentação de estoque", []],
}
function control(name, type = "text", current = "", required = true) {
  const options = {
    role: ["technician", "client", "administrator"],
    movement: ["entrada", "saida"],
    "equipment-type": ["Celular", "Notebook", "Tablet", "Outro"],
  }
  if (type === "optional-price") return `<input name="${name}" type="number" min="0" step="0.01" value="${escapeHtml(current)}">`
  if (type === "stock-minimum") return `<input name="${name}" type="number" min="0" max="2147483647" step="1" value="${escapeHtml(current || "0")}" required>`
  if (options[type]) {
    let choices = type === "role" && !state.editId ? ["technician", "client"] : options[type]
    if (type === "equipment-type" && current && !choices.includes(current)) choices = [...choices, current]
    return `<select name="${name}" required>${choices.map(value => `<option value="${escapeHtml(value)}"${value === current ? " selected" : ""}>${escapeHtml(type === "role" ? roles[value].label : type === "movement" ? value === "entrada" ? "Entrada" : "Saída" : value)}</option>`).join("")}</select>`
  }
  if (type === "textarea") return `<textarea name="${name}" rows="5" required>${escapeHtml(current)}</textarea>`
  return `<input name="${name}" type="${type}" value="${escapeHtml(current)}" ${type === "number" ? 'min="0" step="any"' : ""}${required ? " required" : ""}>`
}
const diagnosticDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" })

function renderDiagnostic() {
  const order = selectedOrder()
  const header = heading("Diagnóstico técnico", "", "", escapeHtml(order?.number))
  if (state.loading) return header + '<p role="status">Carregando laudos…</p>'
  if (!state.records.diagnostic) return header

  const records = state.records.diagnostic.map(item => {
    const date = Date.parse(item.date)
    const metadata = [item.technician, Number.isFinite(date) ? diagnosticDate.format(date) : ""].filter(Boolean).join(" · ")
    return `<article class="panel">
      <header class="panel__header"><div><h2>Laudo técnico</h2>
        ${metadata ? `<p>${escapeHtml(metadata)}</p>` : ""}</div></header>
      <div class="detail-body diagnostic-report">
        <p>${escapeHtml(item.description)}</p>
        ${item.procedures ? `<h3>Procedimentos</h3><p>${escapeHtml(item.procedures)}</p>` : ""}
      </div>
    </article>`
  }).join("")
  const reports = records ? `<div class="detail-stack diagnostic-reports">${records}</div>` : '<p>Nenhum laudo registrado.</p>'

  if (orderStatusLabel(order?.status) !== "Diagnóstico") return header + reports
  const draft = state.diagnosticDraft
  return header + `<form class="panel form-card" id="resource-form">
    <div class="form-grid">
      ${field("Laudo técnico", `<textarea name="description" rows="5" maxlength="2000" required>${escapeHtml(draft?.description)}</textarea>`, true)}
      ${field("Procedimentos (opcional)", `<textarea name="procedures" rows="4" maxlength="2000">${escapeHtml(draft?.procedures)}</textarea>`, true)}
    </div>
    <div class="form-actions"><button type="button" class="button button--outline" data-screen="order-detail">Cancelar</button>
    <button class="button button--primary">Salvar diagnóstico</button></div>
  </form>${reports}`
}

function renderForm() {
  if (state.screen === "stock-movement") {
    const back = '<button type="button" class="button button--outline" data-screen="inventory">Voltar ao estoque</button>'
    const header = heading("Movimentação de estoque", "", back)
    if (state.loading) return header + '<p role="status">Carregando peças…</p>'
    const pieces = state.records.inventory || []
    if (!pieces.length) return header + (state.error ? "" : '<p>Cadastre uma peça para registrar a primeira movimentação.</p>')
    const draft = state.inventoryDraft
    const options = pieces.map(piece => `<option value="${escapeHtml(piece.id)}"${String(piece.id) === draft?.pieceId ? " selected" : ""}>${escapeHtml(piece.name)} · saldo ${escapeHtml(piece.quantity)}</option>`).join("")
    return header + `<form class="panel form-card" id="resource-form"><div class="form-grid">
      ${field("Peça", `<select name="pieceId" required><option value="">Selecione uma peça</option>${options}</select>`, true)}
      ${field("Movimentação", control("type", "movement", draft?.type))}
      ${field("Quantidade", `<input type="number" name="quantity" min="1" max="2147483647" step="1" value="${escapeHtml(draft?.quantity)}" required>`)}
      ${field("Observação (opcional)", `<textarea name="note" rows="3" maxlength="1000">${escapeHtml(draft?.note)}</textarea>`, true)}
      </div><div class="form-actions"><button class="button button--primary">Registrar movimentação</button></div></form>`
  }
  if (state.screen === "diagnostic") return renderDiagnostic()
  if (state.screen === "order-status") {
    const order = selectedOrder()
    const statuses = nextOrderStatuses()
    if (!statuses.length) return heading("Atualizar status", "Não há uma transição disponível para esta OS.")
    const options = statuses.map(status => `<option value="${escapeHtml(status)}">${escapeHtml(orderStatusLabel(status))}</option>`).join("")
    return `${heading("Atualizar status", "", "", escapeHtml(order?.number))}<form class="panel form-card" id="resource-form">
      <div class="form-grid">
        ${field("Status atual", `<input value="${escapeHtml(orderStatusLabel(order?.status))}" readonly>`)}
        ${field("Novo status", `<select name="status" required>${statuses.length > 1 ? '<option value="">Selecione o novo status</option>' : ""}${options}</select>`)}
        ${field("Observação (opcional)", '<textarea name="note" maxlength="1000" rows="4"></textarea>', true)}
      </div>
      <div class="form-actions"><button type="button" class="button button--outline" data-screen="order-detail">Cancelar</button>
      <button class="button button--primary">Salvar novo status</button></div>
    </form>`
  }
  if (state.screen === "order-form") {
    const header = heading("Nova ordem de serviço", "")
    if (state.loading) return header + '<p role="status">Carregando equipamentos…</p>'
    const devices = state.records["my-equipment"] || []
    if (state.error && !devices.length) return header
    if (!devices.length) return header + '<p>Nenhum equipamento vinculado à sua conta.</p>'
    const draft = state.orderDraft
    const options = devices.map(device => `<option value="${escapeHtml(device.id)}"${String(device.id) === draft?.equipmentId ? " selected" : ""}>${escapeHtml([device.brand, device.model].filter(Boolean).join(" ") || device.name || device.id)}</option>`).join("")
    return header + `<form class="form-layout" id="resource-form"><section class="panel form-card"><div class="form-grid">
      ${field("Equipamento", `<select name="equipmentId" required><option value="">Selecione</option>${options}</select>`, true)}
      ${field("Descrição do problema", `<textarea name="description" rows="5" maxlength="2000" required>${escapeHtml(draft?.description)}</textarea>`, true)}
      </div><div class="form-actions"><button type="button" class="button button--outline" data-screen="my-orders">Cancelar</button>
      <button class="button button--primary">Solicitar ordem de serviço</button></div></section></form>`
  }
  const [resource, title, inputs] = forms[state.screen]
  const inviting = state.screen === "user-form" && !state.editId
  const editingUser = state.screen === "user-form" && Boolean(state.editId)
  const editingSelf = editingUser && state.editId === String(state.user?.id)
  const clientForm = state.screen === "client-form"
  const creatingClient = clientForm && !state.editId
  const equipmentForm = state.screen === "equipment-form"
  const creatingEquipment = equipmentForm && !state.editId
  const eligible = state.records["eligible-client-users"] || []
  const clients = state.records.clients || []
  const backToClients = '<button type="button" class="button button--outline" data-screen="clients">Voltar a Clientes</button>'
  const backToEquipment = '<button type="button" class="button button--outline" data-screen="equipment">Voltar a Equipamentos</button>'
  if (creatingClient && state.loading) return heading(title, "") + '<p role="status">Carregando contas Cliente…</p>'
  if (creatingClient && !eligible.length) return heading(title, "", backToClients) +
    (state.error ? "" : '<p>Nenhuma conta Cliente vinculada está disponível. Cadastre uma conta em Usuários ou confira as fichas existentes.</p>')
  if (creatingEquipment && state.loading) return heading(title, "") + '<p role="status">Carregando clientes…</p>'
  if (creatingEquipment && !clients.length) return heading(title, "", backToEquipment) +
    (state.error ? "" : '<p>Nenhum cliente cadastrado. Um administrador precisa criar a ficha do cliente.</p>')
  const existing = state.editId ? state.records[resource]?.find(item => String(item.id) === state.editId) : null
  const pieceForm = state.screen === "piece-form"
  const draft = clientForm ? state.clientDraft : equipmentForm ? state.equipmentDraft : pieceForm ? state.inventoryDraft : inviting ? state.userDraft : null
  const record = draft || existing
  const link = creatingClient ? field("Conta Cliente", `<select name="userId" required>
    <option value="">Selecione uma conta</option>
    ${eligible.map(user => `<option value="${escapeHtml(user.id)}"${String(user.id) === String(record?.userId) ? " selected" : ""}>${escapeHtml(user.name)} · ${escapeHtml(user.email)}</option>`).join("")}
    </select>`, true) : ""
  const customer = creatingEquipment ? field("Cliente", `<select name="clientId" required>
    <option value="">Selecione um cliente</option>
    ${clients.map(client => `<option value="${escapeHtml(client.id)}"${String(client.id) === String(record?.clientId) ? " selected" : ""}>${escapeHtml(client.name)} · ${escapeHtml(client.email)}</option>`).join("")}
    </select>`, true) : equipmentForm ? field("Cliente", `<input value="${escapeHtml(existing?.client)}" readonly>`, true) : ""
  return `${heading(state.editId ? "Editar cadastro" : title, "")}<form class="panel form-card" id="resource-form"><div class="form-grid">
  ${link}${customer}
  ${inputs.map(([name, label, type]) => {
    if (editingUser && name === "email") return field(label, `<input type="email" value="${escapeHtml(record?.email)}" readonly>`)
    if (editingSelf && name === "role") return field(label, `<input value="${escapeHtml(roles[record?.role]?.label)}" readonly>`)
    const optional = (clientForm && !["name", "email"].includes(name)) || (equipmentForm && name === "serialNumber")
    return field(label, control(name, type, record?.[name], !optional))
  }).join("")}</div>
  <div class="form-actions">${clientForm ? backToClients : equipmentForm ? backToEquipment : pieceForm ? '<button type="button" class="button button--outline" data-screen="inventory">Cancelar</button>' : inviting || editingUser ? '<button type="button" class="button button--outline" data-screen="users">Cancelar</button>' : ""}
  <button class="button button--primary">${inviting ? "Enviar convite" : "Salvar"}</button></div></form>`
}
export { forms, renderForm }
