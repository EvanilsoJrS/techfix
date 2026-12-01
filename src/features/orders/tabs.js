import { canAccess } from "../../config/permissions.js"

const tabs = [
  ["order-detail", "Resumo"], ["diagnostic", "Diagnóstico"], ["order-history", "Histórico"],
  ["budget", "Orçamento"], ["used-parts", "Peças utilizadas"],
]

export function orderTabs(active) {
  return '<nav class="order-navigation" aria-label="Detalhes da ordem">' + tabs.filter(([page]) => canAccess(page))
    .map(([page, label]) => `<button class="order-tab${active === page ? " is-active" : ""}" data-screen="${page}"${active === page ? ' aria-current="page"' : ""}>${label}</button>`).join("") + "</nav>"
}
