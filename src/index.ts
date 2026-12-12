/**
 * dsh-settings-hub — host half：自检报告端点（client 自检结果落盘，供开发/排障读取）。
 */
import { appendFileSync, readFileSync, mkdirSync, existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, dirname } from 'node:path'

export const name = 'dsh-settings-hub'
/** 声明式硬依赖：webServer 就绪前不激活（bundle 装配早于服务时 ctx.get 拿空，路由静默丢失） */
export const inject = ['webServer']

const REPORT_FILE = join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'settings-hub', 'selftest.json')

export function apply(ctx: any): void {
  // ctx.webServer 由模块级 inject 保证可用
  const webServer = ctx.webServer
  if (webServer && typeof webServer.register === 'function') {
    ctx.effect(() => {
      const dispose = webServer.register({
        kind: 'prefix',
        path: '/dsh-settings-hub/api',
        handler: async (req: any, res: any) => {
          const send = (code: number, obj: unknown) => {
            res.writeHead(code, { 'content-type': 'application/json; charset=utf-8' })
            res.end(JSON.stringify(obj))
          }
          try {
            const path = new URL(req.url ?? '/', 'http://localhost').pathname.replace(/^\/dsh-settings-hub\/api/, '') || '/'
            if (req.method === 'POST' && path === '/selftest') {
              const body = JSON.parse(await new Promise<string>((resolve, reject) => {
                let buf = ''
                req.on('data', (c: Buffer) => { buf += c.toString('utf8') })
                req.on('end', () => resolve(buf))
                req.on('error', reject)
              }))
              try {
                mkdirSync(dirname(REPORT_FILE), { recursive: true })
                appendFileSync(REPORT_FILE, JSON.stringify(body) + '\n')
              } catch { /* 静默 */ }
              return send(200, { ok: true })
            }
            if (req.method === 'GET' && path === '/selftest') {
              if (!existsSync(REPORT_FILE)) return send(200, { ok: true, entries: [] })
              const entries = readFileSync(REPORT_FILE, 'utf8').split('\n').filter((l) => l.trim()).map((l) => { try { return JSON.parse(l) } catch { return { raw: l.slice(0, 120) } } })
              return send(200, { ok: true, entries })
            }
            return send(404, { ok: false, error: 'not found' })
          } catch (e) {
            return send(500, { ok: false, error: String(e instanceof Error ? e.message : e) })
          }
        },
      })
      return () => { if (typeof dispose === 'function') dispose() }
    })
  }
}
