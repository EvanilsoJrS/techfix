import { currentUser } from "../state/store.js"
import { heading, escapeHtml } from "../components/markup.js"
import { icon } from "../components/icons.js"
function profileView() {
  const user = currentUser()
  return `${heading("Meu perfil", "")}
  <div class="profile-main"><section class="panel profile-info"><div class="panel__header"><div><h2>Informações pessoais</h2></div></div><dl><div><dt>Nome completo</dt><dd>${escapeHtml(user.name)}</dd></div><div><dt>E-mail</dt><dd>${escapeHtml(user.email)}</dd></div><div><dt>Perfil de acesso</dt><dd>${escapeHtml(user.label)}</dd></div></dl></section></div>`
}
function logoutView() {
  return `<div class="logout-page"><div class="logout-card"><span class="logout-card__icon">${icon("logout", 27)}</span><h1>Sair da sua conta?</h1><div><button class="button button--danger" data-action="logout">Sim, sair da conta</button><button class="button button--outline" data-screen="${currentUser().home}">Voltar</button></div></div></div>`
}
export { profileView, logoutView }
