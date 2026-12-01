import { field } from "../components/markup.js"
function loginView(needsPassword, loading) {
  const fields = needsPassword
    ? `${field("Nova senha", '<input name="password" type="password" autocomplete="new-password" minlength="8" required>')}
       ${field("Confirme a senha", '<input name="confirmation" type="password" autocomplete="new-password" minlength="8" required>')}`
    : `${field("E-mail", '<input name="email" type="email" autocomplete="username" required>')}
       ${field("Senha", '<input name="password" type="password" autocomplete="current-password" required>')}`
  return `<main class="login"><section class="login__story"><div class="login__story-content">
    <div class="logo login__logo"><img src="/favicon.svg" alt=""><span>TechFix</span></div>
    <div class="login__headline"><h1>Assistência organizada. Clientes satisfeitos.</h1>
    <p>Acompanhe serviços, equipamentos e estoque em um só lugar — do diagnóstico à entrega.</p></div></div><div class="login__orb login__orb--one"></div><div class="login__orb login__orb--two"></div></section>
    <section class="login__form-area"><form class="auth-card" id="${needsPassword ? "initial-password-form" : "login-form"}">
    <div class="auth-card__mobile-logo"><div class="logo login__logo"><img src="/favicon.svg" alt=""><span>TechFix</span></div></div>
    <div class="auth-card__intro"><h2>${needsPassword ? "Defina sua senha inicial" : "Acesse sua conta"}</h2>
    ${needsPassword ? '<p>Convite para <span id="invite-email"></span>. Use pelo menos 8 caracteres.</p>' : ""}</div>
    ${loading ? "" : fields + `<button class="button button--primary button--wide">${needsPassword ? "Salvar senha" : "Entrar"}</button>`}
    ${needsPassword ? '<button type="button" class="button button--wide" data-action="logout">Sair</button>' : ""}
    <p role="status" id="login-status"></p></form></section></main>`
}
export { loginView }

function sessionView(connected) {
  return `<main class="login__form-area"><section class="auth-card">
    <div class="auth-card__intro"><h2>Sessão iniciada</h2>
    <p id="invite-email"></p></div>
    <p>${connected ? "O acesso às telas depende do seu perfil na API." : "O acesso às telas com dados será liberado após configurar a API TechFix."}</p>
    <p role="status" id="login-status"></p>
    ${connected ? '<button class="button button--primary" data-action="load-profile">Consultar perfil</button>' : ""}
    <button class="button button--outline" data-action="logout">Sair</button>
  </section></main>`
}
export { sessionView }
