import { state } from "./state/store.js"
import { canAccess } from "./config/permissions.js"
import { roles } from "./config/roles.js"
import { shell } from "./components/layout.js"
import { loginView, sessionView } from "./pages/auth.js"
import { view, forms } from "./router/views.js"
import { restoreSession, signIn, signOut, defineInitialPassword } from "./services/session.js"
import { list, create, orderAction, orderSection, normalizeOrderBudget, endpoints } from "./services/resources.js"
import { request, hasApi } from "./api/client.js"

import { canCreateOrderBudget, canEditSelectedOrder, canRegisterOrderPart, orderListScreen } from "./state/order.js"

import { handleBudgetAction, updateBudgetItem } from "./features/budget/events.js"
import { validBudgetDraft, budgetPayload, resetBudgetDraft } from "./features/budget/draft.js"

const root = document.querySelector("#root")
let generation = 0
let pending = false
let restoringSession = true
let checkingProfile = false

let lastScreen
function render() {
  const screenKey = state.loggedIn ? state.screen : "session"
  const screenChanged = lastScreen !== undefined && screenKey !== lastScreen
  lastScreen = screenKey
  root.innerHTML = state.loggedIn ? shell(view()) :
    state.authenticated && !state.needsPassword && !restoringSession && !checkingProfile ? sessionView(hasApi) :
      loginView(state.needsPassword, restoringSession || checkingProfile)
  if (screenChanged) root.querySelector("main")?.classList.add("screen-enter")
  if (!state.loggedIn) {
    root.querySelector("#login-status").textContent = checkingProfile ? "" :
      restoringSession ? "Verificando sessão…" : state.error
    const email = root.querySelector("#invite-email")
    if (email) email.textContent = state.authEmail
  }
  if (state.loggedIn && state.error && (forms[state.screen] || state.draftingBudget)) {
    const message = document.createElement("p")
    message.setAttribute("role", "alert")
    message.textContent = state.error
    root.querySelector("main").prepend(message)
  }
  const form = root.querySelector("form")
  if (form && pending) for (const element of form.elements) element.disabled = true
}
async function loadProfile() {
  if (!hasApi || !state.authenticated || state.needsPassword) return
  const turn = generation
  const isCurrent = () => turn === generation && state.authenticated && !state.needsPassword
  const fetchProfile = () => request("/me", { signal: AbortSignal.timeout(8000) })
  checkingProfile = true
  render()
  try {
    let user
    try {
      user = await fetchProfile()
    } catch (error) {
      if (![0, 502, 503, 504].includes(error.status)) throw error
      await new Promise(resolve => window.setTimeout(resolve, 500))
      if (!isCurrent()) return
      user = await fetchProfile()
    }
    if (!isCurrent()) return
    if (!user?.id || !Object.hasOwn(roles, user.role)) throw new Error("Perfil TechFix indisponível.")
    state.user = { ...user, ...roles[user.role] }
    state.role = user.role
    state.loggedIn = true
    await navigate(roles[user.role].home)
  } catch (error) {
    if (isCurrent()) throw error
  } finally {
    checkingProfile = false
  }
}

function dropProfile() {
  generation++
  resetBudgetDraft()
  Object.assign(state, { loggedIn: false, user: null, role: null, records: {}, selectedId: null,
    budget: null, ticket: null, editId: null, userDraft: null, clientDraft: null, equipmentDraft: null, orderDraft: null, diagnosticDraft: null, inventoryDraft: null, partDraft: null, toast: "", menuOpen: false, loading: false })
}

function accept(result) {
  const records = Array.isArray(result) ? result : result?.items
  if (!Array.isArray(records)) throw new Error("Resposta inválida da API. Esperada uma lista ou { items: [] }.")
  return records
}
async function navigate(screen, id, refreshOrders = false) {
  if (!canAccess(screen)) return
  if (id) {
    const orderSource = state.screen === "dashboard" ? "dashboard-orders" : orderListScreen()
    const records = screen === "order-detail" ? state.records[orderSource] : state.records[forms[screen]?.[0] || "clients"]
    const known = records?.some(item => String(item.id) === id)
    if (!known) return
    state.selectedId = id
  }
  if (screen !== "budget" || id) resetBudgetDraft()
  if (screen === "budget") state.budget = null
  state.editId = forms[screen] && id ? id : null
  state.screen = screen
  state.userDraft = null
  state.clientDraft = null
  state.equipmentDraft = null
  state.orderDraft = null
  state.diagnosticDraft = null
  state.inventoryDraft = null
  state.partDraft = null
  if (screen === "used-parts") {
    delete state.records["used-parts"]
    delete state.records["used-parts-catalog"]
  }
  if (screen === "diagnostic") delete state.records.diagnostic
  state.toast = ""
  state.ticket = null
  state.supportDraft = null
  state.menuOpen = false
  state.error = ""
  const turn = ++generation
  const section = ["order-history", "diagnostic", "budget", "used-parts"].includes(screen)
  let source = screen === "order-form" ? "my-equipment" : screen
  if (screen === "client-detail") source = "clients"
  if (screen === "support" && state.role === "technician") source = "orders"
  if (screen === "order-detail") source = orderListScreen()
  if (screen === "stock-movement") {
    source = "inventory"
    delete state.records.inventory
  }
  if (screen === "client-form" && !state.editId) {
    source = "eligible-client-users"
    delete state.records[source]
  }
  if (screen === "equipment-form" && !state.editId) {
    source = "clients"
    delete state.records.clients
  }
  if (!endpoints[source] && !section) { state.loading = false; render(); return }
  state.loading = true
  render()
  try {
    const [result, orders, partsCatalog, detailEquipment, summaryHistory] = await Promise.all([
      section ? orderSection(state.selectedId, screen) : list(source),
      refreshOrders || screen === "client-detail" ? list(orderListScreen()) : undefined,
      screen === "used-parts" && canRegisterOrderPart() ? list("inventory") : undefined,
      screen === "client-detail" ? list("equipment") : undefined,
      screen === "order-detail" ? orderSection(state.selectedId, "order-history").catch(error => {
        if (error.status === 401) throw error
        return null
      }) : undefined,
    ])
    if (turn === generation) {
      if (orders !== undefined) state.records[orderListScreen()] = accept(orders)
      if (detailEquipment !== undefined) state.records.equipment = accept(detailEquipment)
      if (screen === "order-detail") state.records["summary-history"] = summaryHistory === null ? null : accept(summaryHistory)
      if (partsCatalog !== undefined) state.records["used-parts-catalog"] = accept(partsCatalog)
      if (screen === "budget") {
        state.budget = normalizeOrderBudget(result)
      } else {
        state.records[source] = accept(result)
        if (screen === "dashboard") {
          state.records["dashboard-orders"] = accept(result?.recentOrders ?? [])
          state.records["dashboard-stock"] = accept(result?.inventorySummary ?? [])
        }
      }
    }
  } catch (error) {
    if (turn === generation) {
      if (error.status === 401) dropProfile()
      state.error = error.message
      render()
    }
  } finally {
    if (turn === generation) { state.loading = false; render() }
  }
}
async function mutate(operation) {
  if (pending) return
  pending = true
  state.error = ""
  render()
  try { await operation() }
  catch (error) {
    if (error.status === 401) dropProfile()
    state.error = error.message
  } finally { pending = false; render() }
}
async function start() {
  root.addEventListener("click", async event => {
    if (pending || restoringSession) return
    const screen = event.target.closest("[data-screen]")
    if (screen) { await navigate(screen.dataset.screen, screen.dataset.id); return }
    const actionTarget = event.target.closest("[data-action]")
    const action = actionTarget?.dataset.action
    if (pending) return
    if (action === "logout" && state.authenticated) {
      generation++
      resetBudgetDraft()
      await mutate(signOut)
      return
    }
    if (action === "load-profile" && state.authenticated && !state.loggedIn) {
      await mutate(loadProfile)
      return
    }
    if (!state.loggedIn || !action) return
    if (action === "start-budget" && state.screen === "budget" && canCreateOrderBudget()) {
      await mutate(async () => {
        state.records["budget-pieces"] = accept(await list("budget-pieces"))
        handleBudgetAction(actionTarget, render)
      })
      return
    }
    if (handleBudgetAction(actionTarget, render)) return
    if (action === "toggle-user" && state.screen === "users" && canAccess("user-form")) {
      const id = event.target.closest("[data-id]").dataset.id
      const user = state.records.users.find(item => String(item.id) === id)
      if (typeof user?.active === "boolean") await mutate(async () => {
        await request("/users/" + encodeURIComponent(id), { method: "PATCH", body: JSON.stringify({ active: !user.active }) })
        await navigate("users")
      })
      return
    }
    if (action === "open-menu" || action === "close-menu") {
      state.menuOpen = action === "open-menu" && !state.menuOpen
      const sidebar = root.querySelector(".sidebar")
      const toggle = root.querySelector(".topbar__menu")
      sidebar.classList.toggle("is-open", state.menuOpen)
      sidebar.inert = !state.menuOpen
      sidebar.setAttribute("aria-hidden", String(!state.menuOpen))
      toggle.setAttribute("aria-expanded", String(state.menuOpen))
      toggle.setAttribute("aria-label", state.menuOpen ? "Fechar menu" : "Abrir menu")
      if (state.menuOpen) sidebar.querySelector(".sidebar__close").focus()
      else toggle.focus()
    }
    if (["approve-budget", "reject-budget"].includes(action) && state.role === "client" && state.screen === "budget" && !state.loading && state.budget?.status === "pending" && canEditSelectedOrder()) {
      await mutate(async () => {
        await orderAction(state.selectedId, action === "approve-budget" ? "budget/approve" : "budget/reject", {})
        await navigate("budget", undefined, true)
      })
    }
  })
  root.addEventListener("input", event => {
    if (!pending && state.draftingBudget && event.target.dataset.budgetField) updateBudgetItem(root, event.target, render)
  })
  root.addEventListener("submit", async event => {
    event.preventDefault()
    if (pending || restoringSession) return
    if (event.target.id === "budget-form") {
      if (state.screen !== "budget" || !canCreateOrderBudget() || !state.draftingBudget || !validBudgetDraft()) return
      state.budgetSubmitting = true
      await mutate(async () => {
        await orderAction(state.selectedId, "budget", budgetPayload())
        resetBudgetDraft()
        await navigate("budget", undefined, true)
      })
      state.budgetSubmitting = false
      render()
      return
    }
    const data = Object.fromEntries(new FormData(event.target))
    const login = event.target.id === "login-form"
    const formId = event.target.id
    const screen = state.screen
    if (formId === "support-form" && screen === "support" && state.role === "technician") {
      state.supportDraft = data
      state.ticket = null
      state.supportSubmitting = true
      await mutate(async () => {
        state.ticket = await request("/support/tickets", { method: "POST", body: JSON.stringify(data) })
        state.supportDraft = null
      })
      state.supportSubmitting = false
      render()
      return
    }
    if (formId === "resource-form" && screen === "user-form" && !state.editId && canAccess(screen)) {
      state.userDraft = data
    }
    if (formId === "resource-form" && screen === "client-form" && canAccess(screen)) {
      state.clientDraft = data
    }
    if (formId === "resource-form" && screen === "equipment-form" && canAccess(screen)) {
      state.equipmentDraft = data
    }
    if (formId === "resource-form" && screen === "order-form" && canAccess(screen)) {
      state.orderDraft = data
    }
    if (formId === "resource-form" && screen === "diagnostic" && canAccess(screen)) {
      state.diagnosticDraft = data
    }
    if (formId === "resource-form" && ["piece-form", "stock-movement"].includes(screen) && canAccess(screen)) {
      state.inventoryDraft = { ...data }
    }
    await mutate(async () => {
      if (login && !state.authenticated) {
        await signIn(data.email, data.password)
        await loadProfile()
        return
      }
      if (formId === "initial-password-form" && state.needsPassword) {
        await defineInitialPassword(data.password, data.confirmation)
        await loadProfile()
        return
      }
      if (!canAccess(screen)) return
      if (formId === "part-form" && screen === "used-parts" && canRegisterOrderPart()) {
        state.partDraft = data
        await orderAction(state.selectedId, "parts", { pieceId: data.pieceId, quantity: Number(data.quantity), note: data.note })
        await navigate("used-parts")
        state.toast = "Peça registrada e saldo atualizado."
        return
      }
      if (!forms[screen]) return
      if (screen === "order-form") {
        const order = await create("orders", data)
        await navigate("my-orders")
        state.toast = `Ordem ${order.number} recebida.`
        return
      }
      const resource = forms[screen][0]
      if (screen === "user-form" && !state.editId) {
        await create("users", data)
        await navigate("users")
        state.toast = "Cadastro criado e convite enviado."
        return
      }
      for (const key of ["quantity", "minimum"]) if (key in data) data[key] = Number(data[key])
      if (data.unitPrice === "") data.unitPrice = null
      if (resource === "diagnostic") {
        await orderAction(state.selectedId, resource, data)
        await navigate("diagnostic")
        state.toast = "Diagnóstico técnico registrado."
      } else if (resource === "status") {
        await orderAction(state.selectedId, resource, data)
        await navigate("order-detail")
      } else if (resource === "movements") {
        await request("/inventory/movements", { method: "POST", body: JSON.stringify(data) })
        await navigate("inventory")
        state.toast = "Movimentação registrada."
      } else {
        if (state.editId) {
          await request(endpoints[resource] + "/" + encodeURIComponent(state.editId), { method: "PATCH", body: JSON.stringify(data) })
        } else await create(resource, data)
        await navigate(resource)
      }
    })
  })
  render()
  try {
    await restoreSession(() => {
      dropProfile()
      render()
    })
    await loadProfile()
  } catch (error) {
    state.error = error.message
  } finally {
    restoringSession = false
    render()
  }
}
export { start }
