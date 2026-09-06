/**
 * dsh-settings-hub — client half（v0.2 自检版）。
 * 显眼设置中心：
 *   - sidebar.footer.action 大按钮「⚙️ 设置」
 *   - 点击弹出全屏浮层（portal 到 document.body）
 *   - 浮层样式全部硬编码（不依赖主题变量——portal 在 body 下取不到应用级 CSS 变量）
 *   - 内置自检：加载后自动模拟点击并断言浮层出现，结果回传 host 报告文件
 */
import * as React from 'react'
import { createPortal } from 'react-dom'

export const inject = ['slots']

// ── 硬编码 UI 色板（明暗通用，观感偏深色卡片）──
const COLORS = {
  mask: 'rgba(10, 10, 14, 0.55)',
  cardBg: '#1f2023',
  cardBorder: '#4a4d55',
  textPrimary: '#e8e8ec',
  textSecondary: '#9a9da8',
  green: '#3ddc84',
  warn: '#e8b33c',
  danger: '#e5484d',
  brand: '#4a7dd6',
  btnBorder: '#5a5e68',
}

let hubOpen = false
function setHubOpen(v: boolean): void {
  hubOpen = v
  try { window.dispatchEvent(new CustomEvent('dsh-hub-state', { detail: v })) } catch { /* ignore */ }
}

// 自检探测口（仅诊断用，无业务依赖）
;(window as any).__dshHub = {
  setOpen: (v: boolean) => setHubOpen(v),
  getOpen: () => hubOpen,
}

function fmtTokens(n: number): string {
  if (!Number.isFinite(n)) return '0'
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M'
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'k'
  return String(Math.round(n))
}

function row(label: string, value: string, color?: string): React.ReactElement {
  return React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', gap: 12, padding: '6px 0', fontSize: 13, borderBottom: '1px solid #3a3d44' } },
    React.createElement('span', { style: { color: COLORS.textSecondary } }, label),
    React.createElement('span', { style: { color: color ?? COLORS.textPrimary, fontWeight: color ? 600 : 400 } }, value),
  )
}

function HubPanel({ onClose }: { onClose: () => void }): React.ReactElement {
  const [guard, setGuard] = React.useState<any>(null)
  const [token, setToken] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [msg, setMsg] = React.useState<string | null>(null)

  React.useEffect(() => {
    fetch('/dsh-usage-guard/api/status').then((r) => r.json()).then(setGuard).catch(() => {})
  }, [])

  const saveToken = () => {
    if (!token.trim() || busy) return
    setBusy(true); setMsg(null)
    fetch('/dsh-usage-guard/api/cred', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ value: token.trim() }),
    }).then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        setBusy(false)
        if (ok && d.ok) { setToken(''); setMsg('✅ 已保存'); fetch('/dsh-usage-guard/api/status').then((r) => r.json()).then(setGuard).catch(() => {}) }
        else setMsg('❌ ' + String((d && d.error) || '保存失败'))
      })
      .catch(() => { setBusy(false); setMsg('❌ 网络错误') })
  }

  const g = guard?.local
  const officialErr = guard?.official?.err
  const balance = guard?.balance
  const alert = guard?.alert

  return React.createElement(
    'div', {
      'data-dsh-hub-overlay': '1',
      style: {
        position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 99999,
        background: COLORS.mask,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      },
      onClick: (e: React.MouseEvent) => { if (e.target === e.currentTarget) onClose() },
    },
    React.createElement('div', {
      style: {
        width: 560, maxWidth: '92vw', maxHeight: '84vh', overflow: 'auto',
        background: COLORS.cardBg, border: '1px solid ' + COLORS.cardBorder,
        borderRadius: 12, padding: 18, color: COLORS.textPrimary,
      },
    },
      React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 } },
        React.createElement('h2', { style: { margin: 0, fontSize: 16, color: COLORS.textPrimary } }, '⚙️ 设置中心'),
        React.createElement('button', { 'data-dsh-hub-close': '1', type: 'button', onClick: onClose, style: { background: 'transparent', border: 'none', color: COLORS.textSecondary, fontSize: 18, cursor: 'pointer' } }, '✕'),
      ),
      React.createElement('p', { style: { fontSize: 12, color: COLORS.textSecondary, marginTop: 0 } },
        '官方设置（通用/模型/插件）仍在侧栏底部齿轮图标；此处为已装插件的快捷管理与状态一览。'),

      React.createElement('h3', { style: { fontSize: 14, margin: '14px 0 6px', color: COLORS.textPrimary } }, '🛡 用量守卫'),
      alert === 'suspicious-external-usage'
        ? React.createElement('p', { style: { color: COLORS.danger, fontWeight: 600 } }, '🚨 疑似非本机消耗——立即到平台吊销并轮换密钥！')
        : alert === 'official-balance-drop-exceeds-local'
          ? React.createElement('p', { style: { color: COLORS.warn, fontWeight: 600 } }, '⚠️ 余额下降异常（官方快照对比）')
          : React.createElement('p', { style: { color: COLORS.green } }, '✅ 无异常'),
      balance ? row('官方余额', `¥${balance.value.toFixed(2)} ${balance.currency}`) : null,
      row('本机账本（今日）', g ? `${fmtTokens(g.tokens)} tok · ¥${g.costCny.toFixed(4)}` : '加载中…'),
      row('官方用量', officialErr === 'no-platform-token' ? '未配平台 token' : (officialErr ? '待归集/不可用' : (guard && typeof guard.official?.tokens === 'number' ? `${fmtTokens(guard.official.tokens)} tok` : '加载中…'))),
      row('对账时间', guard?.checkedAt ? new Date(guard.checkedAt).toLocaleTimeString() : '—'),

      React.createElement('h3', { style: { fontSize: 14, margin: '16px 0 6px', color: COLORS.textPrimary } }, '🔑 平台 token（精确对账）'),
      React.createElement('input', {
        type: 'password', value: token, placeholder: '粘贴平台 token（已配置则覆盖）',
        onChange: (e: React.ChangeEvent<HTMLInputElement>) => setToken(e.target.value),
        style: {
          width: '100%', padding: '8px 10px', borderRadius: 6, boxSizing: 'border-box',
          border: '1px solid ' + COLORS.btnBorder, background: '#141518',
          color: COLORS.textPrimary, fontSize: 13,
        },
      }),
      React.createElement('button', {
        type: 'button', onClick: saveToken, disabled: busy || !token.trim(),
        style: { marginTop: 8, padding: '7px 16px', borderRadius: 6, cursor: 'pointer', border: '1px solid ' + COLORS.btnBorder, background: 'transparent', color: COLORS.textPrimary },
      }, busy ? '保存中…' : '保存'),
      msg ? React.createElement('p', { style: { fontSize: 12, margin: '6px 0 0', color: COLORS.textSecondary } }, msg) : null,

      React.createElement('h3', { style: { fontSize: 14, margin: '16px 0 6px', color: COLORS.textPrimary } }, '💰 费用计量（dsh-cost-meter）'),
      row('实时速度', '流式输出时输入框上方 ⚡ ¥/s'),
      row('每轮费用', '每条回答动作行（悬停看明细）'),
      row('会话累计', '会话标题行右侧徽章'),
    ),
  )
}

class HubErrorBoundary extends React.Component<{ children?: React.ReactNode }, { err: Error | null }> {
  constructor(props: { children?: React.ReactNode }) {
    super(props)
    this.state = { err: null }
  }
  static getDerivedStateFromError(e: Error) { return { err: e } }
  componentDidCatch(e: Error) {
    report({ ok: false, stage: 'render-error', error: String(e && (e.stack || e.message || e)) })
  }
  render() {
    if (this.state.err !== null) return null
    return this.props.children
  }
}

/** 常驻浮层内容（读模块态；portal 到 body） */
function HubOverlay(): React.ReactElement | null {
  const [open, setOpenState] = React.useState<boolean>(hubOpen)
  React.useEffect(() => {
    const handler = (e: Event) => setOpenState(Boolean((e as CustomEvent).detail))
    window.addEventListener('dsh-hub-state', handler)
    return () => window.removeEventListener('dsh-hub-state', handler)
  }, [])
  try { (window as any).__hubRender = (((window as any).__hubRender as number) || 0) + 1 } catch { /* ignore */ }
  if (!open) return null
  return React.createElement(HubPanel, { onClose: () => setHubOpen(false) })
}

function BigButton({ wide }: { wide?: boolean }): React.ReactElement {
  return React.createElement(
    'button',
    {
      'data-dsh-hub-button': '1',
      type: 'button',
      onClick: () => setHubOpen(!hubOpen),
      title: '设置中心（用量守卫 / 费用 / 插件状态）',
      style: {
        display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'center',
        width: wide ? '100%' : 40, height: 40, margin: '6px 8px', borderRadius: 10,
        border: '1px solid ' + COLORS.btnBorder,
        background: hubOpen ? COLORS.brand : '#2a2b2e',
        color: COLORS.textPrimary, cursor: 'pointer', fontSize: wide ? 13 : 18,
      },
    },
    React.createElement('span', null, '⚙️'),
    wide ? React.createElement('span', null, hubOpen ? '设置（打开中）' : '设置') : null,
    createPortal(React.createElement(HubErrorBoundary, null, React.createElement(HubOverlay)), document.body),
  )
}

/** 内置自检：加载后自动点击按钮 → 断言浮层出现 → 关闭 → 结果回传 host */
function runSelfTest(): void {
  try {
    const button = document.querySelector('[data-dsh-hub-button="1"]') as HTMLButtonElement | null
    if (!button) {
      report({ ok: false, stage: 'button-not-found' })
      return
    }
    button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    setTimeout(() => {
      try {
        const phase1 = {
          open: Boolean((window as any).__dshHub?.getOpen()),
          overlay: Boolean(document.querySelector('[data-dsh-hub-overlay="1"]')),
        }
        // 阶段 2：直接调模块函数（绕开 DOM 事件链）
        ;(window as any).__dshHub?.setOpen(true)
        setTimeout(() => {
          try {
            const phase2overlay = Boolean(document.querySelector('[data-dsh-hub-overlay="1"]'))
            const renders = (window as any).__hubRender as number | undefined
            ;(window as any).__dshHub?.setOpen(false)
            report({
              ok: phase2overlay,
              stage: phase2overlay ? 'passed' : 'phase2-missing',
              phase1,
              phase2overlay,
              hubRenders: renders,
            })
          } catch (e) {
            report({ ok: false, stage: 'phase2-throw', error: String(e), phase1 })
          }
        }, 700)
      } catch (e) {
        report({ ok: false, stage: 'phase1-throw', error: String(e) })
      }
    }, 700)
  } catch (e) {
    report({ ok: false, stage: 'selftest-throw', error: String(e) })
  }
}

function report(payload: Record<string, unknown>): void {
  try {
    fetch('/dsh-settings-hub/api/selftest', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ at: new Date().toISOString(), ...payload }),
    }).catch(() => {})
  } catch { /* 静默 */ }
}

export function apply(ctx: any): void {
  ctx.effect(() => ctx.slots.inject('sidebar.footer.action', () =>
    ctx.slots.register({ name: "sidebar.footer.action", id: "dsh-settings-hub", order: 0, label: () => "设置中心" }, BigButton),
  ), 'dsh-settings-hub: big settings button')
  // 自检：仅在 URL 带 ?dshHubSelftest=1 时执行（开发/诊断用，不影响日常使用）
  ctx.effect(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('dshHubSelftest')) {
      const t = setTimeout(runSelfTest, 3500)
      return () => clearTimeout(t)
    }
  }, 'dsh-settings-hub: selftest')
}
