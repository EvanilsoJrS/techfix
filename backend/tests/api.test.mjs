import test from "node:test"
import assert from "node:assert/strict"

import { before, after } from "node:test"
import { once } from "node:events"
import { createApp } from "../src/app.js"

let servidor
let base

before(async () => {
  servidor = createApp({ frontendOrigin: "http://localhost:5173" }).listen(0, "127.0.0.1")
  await once(servidor, "listening")
  base = `http://127.0.0.1:${servidor.address().port}`
})

after(async () => {
  if (servidor?.listening) {
    await new Promise((resolve, reject) => servidor.close(error => error ? reject(error) : resolve()))
  }
})

test("GET / identifica a API TechFix", async () => {
  const resposta = await fetch(new URL("/", base))
  assert.equal(resposta.status, 200)
  assert.deepEqual(await resposta.json(), { sistema: "TechFix", mensagem: "API disponível" })
})

test("GET /health informa que a API está disponível", async () => {
  const resposta = await fetch(new URL("/health", base))
  assert.equal(resposta.status, 200)
  assert.deepEqual(await resposta.json(), { status: "ok" })
})

test("GET /me exige autenticação", async () => {
  const resposta = await fetch(new URL("/me", base))
  assert.equal(resposta.status, 401)
})

test("GET em uma rota inexistente retorna 404", async () => {
  const resposta = await fetch(new URL("/rota-inexistente-de-teste", base))
  assert.equal(resposta.status, 404)
  assert.deepEqual(await resposta.json(), { error: "Rota não encontrada." })
})
