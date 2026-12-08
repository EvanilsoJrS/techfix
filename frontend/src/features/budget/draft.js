import { state } from "../../state/store.js"

export const maxBudgetItems = 100

function moneyToCents(rawValue) {
  const value = String(rawValue).trim()
  if (!/^\d+([.,]\d{1,2})?$/.test(value)) return null
  const [whole, decimals = ""] = value.replace(",", ".").split(".")
  const cents = Number(whole) * 100 + Number(decimals.padEnd(2, "0"))
  return Number.isSafeInteger(cents) && cents <= 9999999999 ? cents : null
}

function validateDraftItem(item) {
  const errors = {}
  if (item.type === "piece" && !item.piece) {
    errors.item = "Selecione uma peça cadastrada."
  }
  if (item.type === "service" && (!item.description.trim() || item.description.trim().length > 255)) {
    errors.item = "Informe a descrição do serviço com até 255 caracteres."
  }
  if (!/^\d+$/.test(item.quantity) || Number(item.quantity) <= 0 || Number(item.quantity) > 2147483647) {
    errors.quantity = "Use um número inteiro maior que zero."
  }
  const unitPriceCents = moneyToCents(item.unitPrice)
  if (unitPriceCents === null || unitPriceCents <= 0 || unitPriceCents * Number(item.quantity) > 99999999999999) {
    errors.unitPrice =
      item.unitPrice === ""
        ? "Informe o valor unitário."
        : "Use um valor positivo com até duas casas decimais."
  }
  return errors
}

function draftItemSubtotal(item) {
  const errors = validateDraftItem(item)
  if (errors.quantity || errors.unitPrice) return 0
  return Number(item.quantity) * moneyToCents(item.unitPrice)
}

function draftBudgetTotal() {
  return state.draftBudgetItems.reduce(
    (total, item) => total + draftItemSubtotal(item),
    0,
  )
}


function validBudgetDraft() {
  return state.draftBudgetItems.length > 0 && state.draftBudgetItems.length <= maxBudgetItems &&
    state.draftBudgetItems.every(item => Object.keys(validateDraftItem(item)).length === 0) &&
    draftBudgetTotal() <= 99999999999999
}

function resetBudgetDraft() {
  Object.assign(state, { draftingBudget: false, draftBudgetItems: [], nextBudgetItemId: 1,
    budgetDraftDirty: false, confirmCancelBudget: false, budgetSubmitting: false })
}

function budgetPayload() {
  return { items: state.draftBudgetItems.map(item => ({
    type: item.type,
    pieceId: item.type === "piece" ? item.piece : null,
    description: item.type === "service" ? item.description.trim() : undefined,
    quantity: Number(item.quantity),
    unitPrice: (moneyToCents(item.unitPrice) / 100).toFixed(2),
  })) }
}

export { draftItemSubtotal, draftBudgetTotal, validateDraftItem, validBudgetDraft, resetBudgetDraft, budgetPayload }
