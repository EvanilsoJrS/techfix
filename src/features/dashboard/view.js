import { icon } from "../../components/icons.js"
import { escapeHtml, statusBadge } from "../../components/markup.js"

const styles = [["clipboard", "blue"], ["activity", "purple"], ["clock", "amber"], ["check", "green"]]
const dateFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" })

function metricsView(metrics) {
  return `<section class="metrics" aria-label="Indicadores">${metrics.map((metric, index) => {
    const [symbol, color] = styles[index] ?? styles[0]
    return `<article class="metric-card metric-card--${color}"><span class="metric-card__icon" aria-hidden="true">${icon(symbol)}</span>
      <div><p>${escapeHtml(metric.title)}</p><strong>${escapeHtml(metric.value)}</strong></div></article>`
  }).join("")}</section>`
}

function recentOrdersView(orders) {
  if (!orders.length) return '<p class="panel__header muted">Nenhuma ordem de serviço cadastrada.</p>'
  const rows = orders.map(order => {
    const opened = Date.parse(order.opened)
    return `<tr>
      <td><strong class="order-number">${escapeHtml(order.number)}</strong></td>
      <td>${escapeHtml(order.client)}</td><td>${escapeHtml(order.device)}</td>
      <td class="muted">${Number.isFinite(opened) ? escapeHtml(dateFormat.format(opened)) : "—"}</td>
      <td>${statusBadge(order.status)}</td>
      <td><button type="button" class="icon-button" data-screen="order-detail" data-id="${escapeHtml(order.id)}"
        aria-label="Abrir ordem ${escapeHtml(order.number)}">${icon("arrow", 17)}</button></td>
    </tr>`
  }).join("")
  return `<div class="table-wrap"><table><thead><tr><th>Ordem</th><th>Cliente</th><th>Equipamento</th>
    <th>Abertura</th><th>Status</th><th aria-label="Ações"></th></tr></thead><tbody>${rows}</tbody></table></div>`
}

function stockView(pieces) {
  if (!pieces.length) return '<p class="panel__header muted">Nenhuma peça cadastrada.</p>'
  return `<div class="stock-list">${pieces.map(piece => {
    const tone = piece.status === "Esgotado" ? " stock-level--danger" : piece.status === "Baixo" ? " stock-level--warning" : ""
    return `<div><span class="stock-icon" aria-hidden="true">${icon("box", 18)}</span><p><strong>${escapeHtml(piece.name)}</strong></p>
      <em class="stock-level${tone}" title="${escapeHtml(piece.status)}">${escapeHtml(piece.quantity)} un.</em></div>`
  }).join("")}</div>`
}

export function dashboardView({ metrics, orders, stock }) {
  return `${metricsView(metrics)}<div class="dashboard-grid">
    <section class="panel recent-orders">
      <div class="panel__header"><div><h2>Ordens recentes</h2></div>
        <button type="button" class="link-button" data-screen="orders">Ver todas ${icon("arrow", 16)}</button></div>
      ${recentOrdersView(orders)}
    </section>
    <aside class="panel inventory-summary">
      <div class="panel__header"><div><h2>Estoque</h2></div>
        <span class="panel__header-icon" aria-hidden="true">${icon("package", 19)}</span></div>
      ${stockView(stock)}
      <button type="button" class="button button--soft button--wide" data-screen="inventory">Ver estoque completo</button>
    </aside>
  </div>`
}
