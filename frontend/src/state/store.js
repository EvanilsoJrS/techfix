const state = {
  authenticated: false, authEmail: "", needsPassword: false,
  loggedIn: false, role: null, user: null, screen: "dashboard",
  menuOpen: false, toast: "", loading: false, error: "", userDraft: null, clientDraft: null, equipmentDraft: null, orderDraft: null, diagnosticDraft: null, inventoryDraft: null, partDraft: null,
  records: {}, selectedId: null, editId: null,
  budget: null, draftingBudget: false, draftBudgetItems: [], nextBudgetItemId: 1,
  budgetDraftDirty: false, confirmCancelBudget: false, budgetSubmitting: false,
}
function currentUser() { return state.user }
export { state, currentUser }
