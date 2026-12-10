import { state, currentUser } from "../state/store.js"
import { navigationByRole, rootScreen } from "../config/navigation.js"
import { canAccess } from "../config/permissions.js"
import { icon } from "./icons.js"
import { escapeHtml } from "./markup.js"
function shell(content) {
  const active = rootScreen(state.screen)
  const user = currentUser()
  const navItems = navigationByRole[state.role].filter(([, , screen]) => canAccess(screen))
  return `<div class="app">
    <aside id="menu-principal" ${state.menuOpen ? "" : "inert"} class="sidebar${state.menuOpen ? " is-open" : ""}" aria-hidden="${
      state.menuOpen ? "false" : "true"
    }">
      <div class="sidebar__top"><div class="logo"><img src="/favicon.svg" alt=""><span>TechFix</span></div><button class="sidebar__close" data-action="close-menu" aria-label="Fechar menu">${icon("x", 19)}</button></div>
      <nav class="sidebar__nav" aria-label="Menu principal">
        <p>Menu</p>
        ${navItems.map(([label, iconName, screen]) => `<button class="${active === screen ? "is-active" : ""}" data-screen="${screen}">${icon(iconName, 19)}<span>${label}</span></button>`).join("")}
      </nav>
      <div class="sidebar__footer">
        <button class="sidebar__profile${
          state.screen === "profile" ? " is-active" : ""
        }" data-screen="profile"><div><strong>${escapeHtml(user.name)}</strong><span>${escapeHtml(user.label)}</span></div>${icon("arrow", 17)}</button>
        <button data-screen="logout">${icon("logout", 19)} Sair</button>
      </div>
    </aside>
    <div class="app__body">
      <header class="topbar">
        <div class="topbar__navigation">
          <button class="topbar__menu" aria-controls="menu-principal" data-action="open-menu" aria-label="${state.menuOpen ? 'Fechar menu' : 'Abrir menu'}" aria-expanded="${state.menuOpen}">${icon("menu", 21)}</button>
          <div class="topbar__brand">TechFix</div>
        </div>
        <div class="topbar__right">
          <button class="topbar__user" data-screen="profile"><div><strong>${escapeHtml(user.name)}</strong><span>${escapeHtml(user.label)}</span></div></button>
        </div>
      </header>
      <main class="content content--${state.screen}">${content}</main>
    </div>
    ${
      state.toast
        ? `<div class="toast"><span>${icon("check", 16)}</span>${escapeHtml(state.toast)}</div>`
        : ""
    }
  </div>`
}
export { shell }
