import { readFile, rename, writeFile } from 'node:fs/promises'
import type { IncomingMessage } from 'node:http'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'
import { renderPuzzles, renderSchedule } from './src/format.ts'

const PUBLIC = resolve(import.meta.dirname, '../public')

const files = {
  '/api/puzzles': { path: resolve(PUBLIC, 'puzzles.json'), valid: Array.isArray, render: renderPuzzles },
  '/api/schedule': {
    path: resolve(PUBLIC, 'schedule.json'),
    valid: (data: unknown) => !!data && typeof data === 'object' && !Array.isArray(data),
    render: renderSchedule,
  },
} as const

const body = (request: IncomingMessage) =>
  new Promise<string>((done, fail) => {
    let text = ''
    request.on('data', (chunk) => (text += chunk))
    request.on('end', () => done(text))
    request.on('error', fail)
  })

/**
 * Lee y escribe public/puzzles.json y public/schedule.json. Solo corre con el servidor de desarrollo del backoffice.
 * Exige un header propio: otra página no puede mandarlo sin permiso (CORS), así que no puede escribir los archivos.
 */
export function filesApi(): Plugin {
  return {
    name: 'backoffice-files',
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const file = files[request.url?.split('?')[0] as keyof typeof files]
        if (!file) return next()
        const send = (status: number, text: string) => {
          response.statusCode = status
          response.setHeader('Content-Type', 'application/json; charset=utf-8')
          response.end(text)
        }
        try {
          if (request.headers['x-backoffice'] !== '1') return send(403, JSON.stringify({ error: 'falta el header' }))
          if (request.method === 'GET') return send(200, await readFile(file.path, 'utf8'))
          if (request.method !== 'PUT') return send(405, JSON.stringify({ error: 'método no permitido' }))
          const data = JSON.parse(await body(request))
          if (!file.valid(data)) return send(400, JSON.stringify({ error: 'formato inválido' }))
          // se escribe aparte y se renombra: un corte a mitad no deja el archivo cortado
          const temp = `${file.path}.tmp`
          await writeFile(temp, file.render(data as never), 'utf8')
          await rename(temp, file.path)
          send(200, JSON.stringify({ ok: true }))
        } catch (error) {
          send(500, JSON.stringify({ error: String(error) }))
        }
      })
    },
  }
}
