import { state } from "../../state/store.js"
import { selectedOrder, canCreateOrderBudget, orderStatusLabel } from "../../state/order.js"
import { heading, field, statusBadge, escapeHtml } from "../../components/markup.js"
import { icon } from "../../components/icons.js"
import { orderTabs } from "../orders/tabs.js"
import { draftItemSubtotal, draftBudgetTotal, maxBudgetItems, validateDraftItem, validBudgetDraft } from "./draft.js"

function formatCurrency(value) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(value))
}

function budgetField(label, control, error = "") {
  return `<label class="field${
    error ? " field--error" : ""
  }"><span>${label}</span>${control}${
    error ? `<small class="field-error">${error}</small>` : ""
  }</label>`
}

function budgetView() {
  const order = selectedOrder()
  if (!order) return heading("Orçamento do reparo", "Selecione uma OS.")
  const budget = state.budget
  const canCreateBudget = canCreateOrderBudget()
  const pieceCatalog = state.records["budget-pieces"] || []
  const orderReference = escapeHtml(order.number || `OS #${order.id}`)

  if (state.draftingBudget && canCreateBudget) {
    const locked = state.budgetSubmitting ? " disabled" : ""
    const addLocked = state.draftBudgetItems.length >= maxBudgetItems ? " disabled" : locked
    const items = state.draftBudgetItems
      .map(
        (
          item,
          index,
        ) => `<article class="budget-item" data-budget-item="${item.id}">
          <div class="budget-item__header"><strong>Item ${index + 1}</strong><button class="icon-button" type="button" data-action="remove-budget-item" data-id="${item.id}" aria-label="Remover item ${index + 1}"${locked}>${icon("x", 17)}</button></div>
          <div class="form-grid form-grid--budget">
            ${field("Tipo", `<select data-budget-field="type"${locked}><option value="piece"${item.type === "piece" ? " selected" : ""}>Peça</option><option value="service"${item.type === "service" ? " selected" : ""}>Serviço</option></select>`)}
            ${
              item.type === "piece"
                ? budgetField(
                    "Peça cadastrada",
                    `<select data-budget-field="piece"${locked}><option value="">Selecione uma peça</option>${pieceCatalog.map((piece) => `<option value="${escapeHtml(piece.id)}"${String(piece.id) === item.piece ? " selected" : ""}>${escapeHtml(piece.name)}</option>`).join("")}</select>`,
                    validateDraftItem(item).item,
                  )
                : budgetField(
                    "Descrição do serviço",
                    `<input data-budget-field="description" value="${escapeHtml(item.description)}" maxlength="255" placeholder="Descreva o serviço"${locked}>`,
                    validateDraftItem(item).item,
                  )
            }
            ${budgetField("Quantidade", `<input data-budget-field="quantity" inputmode="numeric" value="${escapeHtml(item.quantity)}" placeholder="Ex.: 1"${locked}>`, validateDraftItem(item).quantity)}
            ${budgetField("Valor unitário", `<div class="money-input"><span>R$</span><input data-budget-field="unitPrice" inputmode="decimal" value="${escapeHtml(item.unitPrice)}" placeholder="Ex.: 120,00"${locked}></div>`, validateDraftItem(item).unitPrice)}
            ${field("Subtotal", `<input data-budget-subtotal="${item.id}" value="${formatCurrency(draftItemSubtotal(item) / 100)}" readonly>`)}
          </div>
        </article>`,
      )
      .join("")
    const valid = validBudgetDraft()
    const guidance =
      state.draftBudgetItems.length === 0
        ? "Adicione ao menos uma peça ou serviço."
        : valid
          ? ""
          : "Corrija ou remova os itens incompletos antes de enviar."
    const footerActions = state.confirmCancelBudget
      ? `<div class="budget-discard"><span>Descartar as alterações deste rascunho?</span><button class="button button--outline" type="button" data-action="keep-budget-draft">Continuar editando</button><button class="button button--danger" type="button" data-action="discard-budget">Descartar rascunho</button></div>`
      : `<div><button class="button button--outline" type="button" data-action="cancel-budget"${locked}>Cancelar</button><button class="button button--primary" type="submit"${
          valid && !state.budgetSubmitting ? "" : " disabled"
        }>${
          state.budgetSubmitting
            ? `${icon("clock", 17)} Enviando...`
            : `${icon("check", 17)} Enviar para aprovação`
        }</button></div>`

    return `${heading("Orçamento do reparo", "", "", `${orderReference} / Orçamento`)}${orderTabs("budget")}
      <form class="panel budget-builder" id="budget-form">
        <div class="panel__header"><div><h2>Elaborar orçamento</h2></div><div class="budget-add-actions"><button class="button button--outline" type="button" data-action="add-budget-item" data-type="piece"${pieceCatalog.length ? addLocked : " disabled"}>${icon("plus", 16)} Adicionar peça</button><button class="button button--outline" type="button" data-action="add-budget-item" data-type="service"${addLocked}>${icon("plus", 16)} Adicionar serviço</button></div></div>
        ${pieceCatalog.length ? "" : '<p class="muted">O catálogo ainda está vazio. Você pode adicionar serviços.</p>'}
        <div class="budget-item-list">${items}</div>
        <div class="budget-builder__footer"><div class="budget-builder__total"><span>Valor total</span><strong data-budget-total>${formatCurrency(draftBudgetTotal() / 100)}</strong><small data-budget-guidance>${guidance}</small></div>${footerActions}</div>
      </form>`
  }

  if (!budget || budget.status === "none") {
    const action = canCreateBudget
      ? `<button class="button button--primary" data-action="start-budget">${icon("plus", 17)} Elaborar orçamento</button>`
      : ""
    return `${heading("Orçamento do reparo", "", "", `${orderReference} / Orçamento`)}${orderTabs("budget")}
      <section class="panel budget-empty"><span>${icon("clipboard", 24)}</span><div><h2>Nenhum orçamento disponível para esta ordem</h2><p>A ordem ainda não possui uma proposta publicada.</p></div>${action}</section>`
  }

  const statusLabel =
    budget.status === "approved"
      ? "Aprovado"
      : budget.status === "rejected"
        ? "Rejeitado"
        : "Pendente"
  const response = state.role === "client"
    ? budget.status === "pending" && orderStatusLabel(order.status) === "Aguardando aprovação"
      ? `<div class="budget-actions"><button class="button button--primary" data-action="approve-budget">${icon("check", 17)} Aprovar orçamento</button><button class="button button--danger" data-action="reject-budget">${icon("x", 17)} Rejeitar orçamento</button></div>`
      : ""
    : `<div class="read-only-note">${icon(budget.status === "pending" ? "clock" : budget.status === "approved" ? "check" : "x", 16)} ${
        budget.status === "pending"
          ? "Aguardando aprovação do cliente"
          : budget.status === "approved"
            ? "Orçamento aprovado pelo cliente"
            : "Orçamento rejeitado pelo cliente"
      }</div>`
  const rows = budget.items
    .map((item) => {
      const name = item.type === "piece" ? (item.pieceName || item.description) : item.description
      return `<tr><td><strong>${escapeHtml(name)}</strong></td><td>${
        item.type === "piece" ? "Peça" : "Serviço"
      }</td><td>${escapeHtml(item.quantity)}</td><td>${formatCurrency(item.unitPrice)}</td><td><strong>${formatCurrency(item.subtotal ?? item.quantity * item.unitPrice)}</strong></td></tr>`
    })
    .join("")
  return `${heading("Orçamento do reparo", "", "", `${orderReference} / Orçamento`)}${orderTabs("budget")}
  <div class="quote-layout"><section class="panel quote-card"><div class="panel__header"><div><h2>Itens do orçamento</h2></div></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Item</th><th>Categoria</th><th>Qtd.</th><th>Unitário</th><th>Subtotal</th></tr></thead><tbody>${rows}</tbody></table></div></section>
  <section class="panel quote-total"><div><span>Total</span><strong>${formatCurrency(budget.total)}</strong></div><div class="quote-total__status">${statusBadge(statusLabel)}${response}</div></section></div>`
}


export { budgetView, formatCurrency }
