export function createJiraSender(env) {
  const { JIRA_BASE_URL, JIRA_EMAIL, JIRA_API_TOKEN, JIRA_SERVICE_DESK_ID, JIRA_REQUEST_TYPE_ID } = env
  const site = JIRA_BASE_URL?.trim().replace(/\/$/, "")
  if (!/^https:\/\/[a-z0-9-]+\.atlassian\.net$/i.test(site ?? "") ||
      !JIRA_EMAIL?.trim() || !JIRA_API_TOKEN?.trim() ||
      !/^\d+$/.test(JIRA_SERVICE_DESK_ID ?? "") || !/^\d+$/.test(JIRA_REQUEST_TYPE_ID ?? "")) {
    return null
  }
  const credentials = Buffer.from(`${JIRA_EMAIL.trim()}:${JIRA_API_TOKEN.trim()}`).toString("base64")
  return async ({ summary, description }) => {
    const response = await fetch(`${site}/rest/servicedeskapi/request`, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
      headers: {
        Authorization: `Basic ${credentials}`,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        serviceDeskId: JIRA_SERVICE_DESK_ID,
        requestTypeId: JIRA_REQUEST_TYPE_ID,
        requestFieldValues: { summary, description },
      }),
    })
    if (response.status !== 201) throw new Error("O Jira não confirmou a criação.")
    const { issueKey } = await response.json()
    if (typeof issueKey !== "string" || !/^[A-Z][A-Z0-9_]*-\d+$/.test(issueKey)) {
      throw new Error("Código do Jira inválido.")
    }
    return { issueKey, url: `${site}/browse/${issueKey}` }
  }
}
