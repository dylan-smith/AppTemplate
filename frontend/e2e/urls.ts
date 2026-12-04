// Where the API and the web server of an E2E run listen. The ports come from the environment, so that two
// checkouts on one machine can run the suite at the same time, each with its own (see
// docs/agents/parallel-work.md). Everything that needs an address reads it from here: playwright.config.ts starts
// both servers on them, and the specs and fixtures call them. A variable set to nothing counts as not set.
const apiPort = process.env.E2E_API_PORT || '5269'
export const webPort = process.env.E2E_WEB_PORT || '4173'

export const apiUrl = `http://localhost:${apiPort}`

export const webUrl = `http://localhost:${webPort}`

export const projectsApiUrl = `${apiUrl}/api/projects`
