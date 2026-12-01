import { orderStatusLabel } from "../state/order.js"

function statusBadge(value) {
  const status = orderStatusLabel(value)
  const tone = ["Concluída", "Entregue", "Ativo", "Aprovado"].includes(status)
    ? "success"
    : status === "Aguardando peça" || status === "Aguardando aprovação"
      ? "warning"
      : ["Inativo", "Encerrada sem reparo"].includes(status)
        ? "neutral"
        : "info"
  return `<span class="status status--${tone}"><span></span>${escapeHtml(status)}</span>`
}

function heading(title, description, action = "", eyebrow = "") {
  return `<header class="page-heading"><div>${
    eyebrow ? `<p class="page-heading__eyebrow">${eyebrow}</p>` : ""
  }<h1>${title}</h1>${
    description ? `<p class="page-heading__description">${description}</p>` : ""
  }</div>${action}</header>`
}

function field(label, control, full = false) {
  return `<label class="field${
    full ? " field--full" : ""
  }"><span>${label}</span>${control}</label>`
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char])
}

export { statusBadge, heading, field, escapeHtml }
