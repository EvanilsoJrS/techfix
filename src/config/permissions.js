import { state } from "../state/store.js"

import { canEditSelectedOrder, nextOrderStatuses } from "../state/order.js"

const permissions = {
  administrator: new Set([
    "dashboard",
    "clients",
    "client-detail",
    "client-form",
    "equipment",
    "orders",
    "order-detail",
    "order-history",
    "budget",
    "used-parts",
    "inventory",
    "piece-form",
    "stock-movement",
    "users",
    "user-form",
    "profile",
    "support",
    "logout",
  ]),
  technician: new Set([
    "dashboard",
    "clients",
    "client-detail",
    "equipment",
    "equipment-form",
    "orders",
    "order-detail",
    "order-status",
    "order-history",
    "budget",
    "used-parts",
    "diagnostic",
    "inventory",
    "piece-form",
    "stock-movement",
    "support",
    "profile",
    "logout",
  ]),
  client: new Set([
    "my-orders",
    "my-equipment",
    "profile",
    "order-detail",
    "order-form",
    "order-history",
    "budget",
    "logout",
  ]),
}
function hasRole(...roles) {
  return state.loggedIn && roles.includes(state.role)
}

function canAccess(screen) {
  if (screen === "order-status" && !nextOrderStatuses().length) return false
  if (screen === "diagnostic" && !canEditSelectedOrder()) return false
  return state.loggedIn && permissions[state.role]?.has(screen) === true
}

export { hasRole, canAccess }
