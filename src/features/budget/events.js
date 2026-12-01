import { state } from "../../state/store.js"
import { canCreateOrderBudget } from "../../state/order.js"
import { draftItemSubtotal, draftBudgetTotal, maxBudgetItems, validateDraftItem, validBudgetDraft, resetBudgetDraft } from "./draft.js"
import { formatCurrency } from "./view.js"

export function handleBudgetAction(target, render) {
  if (state.screen !== "budget" || !canCreateOrderBudget() || state.budgetSubmitting) return false
  const { action, type, id } = target.dataset
  if (action === "start-budget") {
    resetBudgetDraft()
    state.draftingBudget = true
  } else if (state.draftingBudget) {
    switch (action) {
      case "add-budget-item":
        if (!["piece", "service"].includes(type) || state.draftBudgetItems.length >= maxBudgetItems) return false
        state.draftBudgetItems.push({
          id: state.nextBudgetItemId++, type, piece: "", description: "", quantity: "1", unitPrice: "",
        })
        state.budgetDraftDirty = true
        state.confirmCancelBudget = false
        break
      case "remove-budget-item":
        state.draftBudgetItems = state.draftBudgetItems.filter(item => item.id !== Number(id))
        state.budgetDraftDirty = true
        break
      case "cancel-budget":
        if (state.budgetDraftDirty) state.confirmCancelBudget = true
        else resetBudgetDraft()
        break
      case "keep-budget-draft":
        state.confirmCancelBudget = false
        break
      case "discard-budget":
        resetBudgetDraft()
        break
      default:
        return false
    }
  } else return false
  render()
  return true
}

export function updateBudgetItem(root, target, render) {
  if (state.budgetSubmitting) return
  const itemElement = target.closest("[data-budget-item]")
  const item = state.draftBudgetItems.find(
    (budgetItem) => budgetItem.id === Number(itemElement?.dataset.budgetItem),
  )
  const property = target.dataset.budgetField
  if (!item || !property) return

  item[property] = target.value
  state.budgetDraftDirty = true
  state.confirmCancelBudget = false

  if (property === "type") {
    item.piece = ""
    item.description = ""
    item.unitPrice = ""
    render()
    return
  }

  if (property === "piece") {
    const selectedPiece = state.records["budget-pieces"]?.find(
      (piece) => String(piece.id) === item.piece,
    )
    item.unitPrice =
      selectedPiece?.unitPrice == null || selectedPiece.unitPrice === ""
        ? ""
        : Number(selectedPiece.unitPrice).toFixed(2).replace(".", ",")
    render()
    return
  }

  const subtotal = root.querySelector(`[data-budget-subtotal="${item.id}"]`)
  const total = root.querySelector("[data-budget-total]")
  if (subtotal) subtotal.value = formatCurrency(draftItemSubtotal(item) / 100)
  if (total) total.textContent = formatCurrency(draftBudgetTotal() / 100)

  const errors = validateDraftItem(item)
  const fieldElement = target.closest(".field")
  const error = errors[property === "description" ? "item" : property]
  let errorElement = fieldElement?.querySelector(".field-error")
  fieldElement?.classList.toggle("field--error", Boolean(error))
  if (error && !errorElement) {
    errorElement = document.createElement("small")
    errorElement.className = "field-error"
    fieldElement.append(errorElement)
  }
  if (errorElement) {
    errorElement.textContent = error || ""
    if (!error) errorElement.remove()
  }

  const valid = validBudgetDraft()
  const submitButton = root.querySelector('#budget-form button[type="submit"]')
  const guidance = root.querySelector("[data-budget-guidance]")
  if (submitButton) submitButton.disabled = !valid || state.budgetSubmitting
  if (guidance) {
    guidance.textContent = valid
      ? ""
      : "Corrija ou remova os itens incompletos antes de enviar."
  }
}

