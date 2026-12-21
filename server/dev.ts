import { readFileSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import path from 'node:path'
import type { Plugin } from 'vite'
import { createTrackingApi } from './app.js'
import { readErpFixtures } from './erp-fixtures.js'
import { FakeBridge } from './fake-bridge.js'
import type { Mailer } from './mailer.js'
import { MemoryStore } from './store.js'

/** Dev only: prints each email's recipient and subject, which starts with the code, instead of sending it. */
const terminalMailer: Mailer = {
  async send({ to, subject }) {
    console.info(`[tracking dev] email to ${to}: ${subject}`)
  },
}

async function toRequest(req: IncomingMessage) {
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  const headers = new Headers()
  for (const [name, value] of Object.entries(req.headers)) {
    if (typeof value === 'string') headers.set(name, value)
    else if (Array.isArray(value)) headers.set(name, value.join(', '))
  }
  const method = req.method ?? 'GET'
  return new Request(`http://${req.headers.host}${req.url}`, {
    method,
    headers,
    body: method === 'GET' || method === 'HEAD' ? undefined : Buffer.concat(chunks),
  })
}

async function send(res: ServerResponse, response: Response) {
  res.statusCode = response.status
  response.headers.forEach((value, name) => res.setHeader(name, value))
  res.end(Buffer.from(await response.arrayBuffer()))
}

/**
 * Serves /api/tracking from the Vite dev server with the real BFF over
 * stand-ins: the demo jobs as the ERP bridge, memory as the store, and the
 * terminal as the mailbox. Plain http, so the cookie drops `Secure`. One file
 * is published on CT-DEMA-2345's intake, so opening a real file can be tried.
 * The ERP's own answers in fixtures/erp are served too, under their tracking
 * codes (printed at start), so the page can be seen with what the ERP sends.
 * Never part of a build.
 */
export function trackingDevApi(): Plugin {
  return {
    name: 'tracking-dev-api',
    apply: 'serve',
    configureServer(server) {
      const bridge = new FakeBridge()
      bridge.addFile('CT-DEMA-2345', {
        attachmentId: 'CSA-DEV-INTAKE',
        kind: 'INTAKE',
        name: 'ภาพรับฝาก.jpg',
        mimeType: 'image/jpeg',
        base64: readFileSync(path.join(server.config.publicDir, 'images/watch-editorial.jpg')).toString('base64'),
        eventType: 'INTAKE',
      })
      const erpJobs = readErpFixtures(path.join(server.config.root, 'fixtures/erp'))
      for (const job of erpJobs) bridge.addJob(job)
      if (erpJobs.length) {
        console.info(`[tracking dev] ERP jobs (fixtures/erp): ${erpJobs.map((job) => `${job.scenario} ${job.projection.trackingCode}`).join(', ')}`)
      }
      const api = createTrackingApi({
        store: new MemoryStore(),
        bridge,
        mailer: terminalMailer,
        secret: 'local-dev-only-secret-never-deployed',
        siteUrl: null,
        logoUrl: 'http://127.0.0.1:5173/brand/conrad-time-logo-gold.png',
        secureCookies: false,
      })
      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith('/api/tracking')) return next()
        toRequest(req).then((request) => api.handle(request)).then((response) => send(res, response)).catch(next)
      })
    },
  }
}
