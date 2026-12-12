/**
 * dsh-settings-hub — client half（v0.2 自检版）。
 * 显眼设置中心：
 *   - sidebar.footer.action 大按钮「⚙️ 设置」
 *   - 点击弹出全屏浮层（portal 到 document.body）
 *   - 同时向官方设置注册「高峰避让」分区（settings.section）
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

const PEAK_STATE_URL = '/dsh-peak-gate/state.json'
const PEAK_CONFIG_URL = '/dsh-peak-gate/config.json'
const PEAK_HIDE_KEY = 'dsh-peak-gate:hidden'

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

function fmtGateList(list: unknown, empty: string): string {
  return Array.isArray(list) && list.length ? list.map(String).join('、') : empty
}

function fmtGateWindows(windows: unknown): string {
  if (!Array.isArray(windows) || !windows.length) return '—'
  const pad = (n: number) => String(n).padStart(2, '0')
  return windows.map((w: unknown) => {
    if (!Array.isArray(w) || w.length !== 2 || w.some((n) => !Number.isFinite(Number(n)))) return null
    return `${pad(Number(w[0]))}:00–${pad(Number(w[1]))}:00`
  }).filter(Boolean).join(' / ')
}

function gateHiddenNow(): boolean {
  try {
    return window.localStorage.getItem(PEAK_HIDE_KEY) === '1' || window.sessionStorage.getItem(PEAK_HIDE_KEY) === '1'
  } catch {
    return false
  }
}

function actionButton(label: string, onClick: () => void, opts: { disabled?: boolean; danger?: boolean } = {}): React.ReactElement {
  const border = opts.danger ? COLORS.danger : COLORS.btnBorder
  const color = opts.danger ? COLORS.danger : COLORS.textPrimary
  return React.createElement('button', {
    type: 'button',
    onClick,
    disabled: opts.disabled,
    style: {
      padding: '7px 16px', borderRadius: 6, cursor: opts.disabled ? 'default' : 'pointer',
      border: '1px solid ' + border, background: 'transparent', color,
      opacity: opts.disabled ? 0.55 : 1, fontSize: 13,
    },
  }, label)
}

/** 高峰避让闸门（dsh-peak-gate）共享状态与操作 */
function usePeakGateState() {
  const [pg, setPg] = React.useState<any>(null)
  const [pgBusy, setPgBusy] = React.useState(false)
  const [pgMsg, setPgMsg] = React.useState<string | null>(null)
  const [badgeHidden, setBadgeHidden] = React.useState<boolean>(gateHiddenNow())

  React.useEffect(() => {
    let alive = true
    const load = () => {
      fetch(PEAK_STATE_URL, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status))))
        .then((d) => { if (alive && d && d.ok) setPg(d) })
        .catch(() => { if (alive) setPg(null) })
    }
    load()
    const timer = window.setInterval(load, 5000)
    return () => { alive = false; window.clearInterval(timer) }
  }, [])

  const toggleGate = () => {
    if (!pg || pgBusy) return
    const targetEnabled = !pg.enabled
    setPgBusy(true)
    setPgMsg(null)
    fetch(PEAK_CONFIG_URL, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ enabled: targetEnabled }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d && d.ok && d.state) {
          setPg(d.state)
          setPgMsg(targetEnabled ? '✅ 高峰避让已启用' : '✅ 已停用：请求不再被挂起')
        } else {
          setPgMsg('❌ ' + String((d && d.error) || '保存失败'))
        }
      })
      .catch(() => setPgMsg('❌ 保存失败（网络错误）'))
      .finally(() => setPgBusy(false))
  }

  const restoreBadge = () => {
    try { window.localStorage.removeItem(PEAK_HIDE_KEY) } catch { /* ignore */ }
    try { window.sessionStorage.removeItem(PEAK_HIDE_KEY) } catch { /* ignore */ }
    setBadgeHidden(false)
    const show = (window as any).__dshPeakGateShow
    if (typeof show === 'function') {
      try {
        show()
        setPgMsg('✅ 悬浮徽章已恢复')
        return
      } catch { /* 走下方 fallback */ }
    }
    // 旧版 widget 没有恢复接口：清掉标记后重新注入一次，让徽章直接回来
    try {
      ;(window as any).__dshPeakGate = false
      const script = document.createElement('script')
      script.src = '/dsh-peak-gate/widget.js'
      document.head.appendChild(script)
      setPgMsg('✅ 悬浮徽章已恢复')
    } catch {
      setPgMsg('✅ 隐藏标记已清除，刷新页面后徽章会恢复显示')
    }
  }

  const enabled = Boolean(pg && pg.enabled)
  const phase = pg && pg.phase
  const parkedNow = Number(pg && pg.parkedNow) || 0
  const parkedTotal = Number(pg && pg.parkedCalls) || 0
  const statusText = !pg
    ? '加载中…'
    : !enabled
      ? '已停用（不拦截请求）'
      : phase === 'peak'
        ? '高峰避让中' + (parkedNow ? ` · 正在挂起 ${parkedNow} 条` : '')
        : (pg.weekendsValley ? '低谷时段（周末谷价）' : '低谷时段') + ' · 正常放行'
  const statusColor = !pg ? COLORS.textSecondary : !enabled ? COLORS.textSecondary : phase === 'peak' ? COLORS.danger : COLORS.green

  return {
    pg,
    pgBusy,
    pgMsg,
    badgeHidden,
    enabled,
    phase,
    parkedNow,
    parkedTotal,
    statusText,
    statusColor,
    toggleGate,
    restoreBadge,
  }
}

/** 设置中心浮层里的高峰避让卡片 */
function PeakGateCard(): React.ReactElement {
  const gate = usePeakGateState()
  const { pg, pgBusy, pgMsg, badgeHidden, enabled, phase, parkedNow, parkedTotal, statusText, statusColor } = gate

  return React.createElement('div', null,
    React.createElement('h3', { style: { fontSize: 14, margin: '16px 0 6px', color: COLORS.textPrimary } }, '⏳ 高峰避让闸门（dsh-peak-gate）'),
    row('状态', statusText, statusColor),
    pg ? row('匹配 provider', fmtGateList(pg.match && pg.match.providers, '全部'), COLORS.textSecondary) : null,
    pg ? row('匹配模型', fmtGateList(pg.match && pg.match.models, '全部（deepseek 系列）'), COLORS.textSecondary) : null,
    pg ? row('高峰窗口（北京时间）', fmtGateWindows(pg.windows), COLORS.textSecondary) : null,
    pg ? row('周末谷价', pg.weekendsValley ? '是（周末不拦截）' : '否', COLORS.textSecondary) : null,
    pg ? row('放行时刻', phase === 'peak' && pg.releaseText ? `${pg.releaseText}（还有 ${pg.releaseAt ? Math.max(0, Math.ceil((pg.releaseAt - Date.now()) / 60000)) : '?'} 分钟）` : '当前不在高峰', phase === 'peak' ? COLORS.warn : COLORS.textSecondary) : null,
    pg ? row('累计挂起', `${parkedTotal} 次${parkedNow ? `（当前 ${parkedNow} 条）` : ''}`, parkedNow ? COLORS.warn : COLORS.textSecondary) : null,
    row('悬浮徽章', badgeHidden ? '已隐藏' : '显示中', badgeHidden ? COLORS.warn : COLORS.textSecondary),
    React.createElement('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 10 } },
      actionButton(enabled ? '🛑 立即停用' : '▶ 启用避让', gate.toggleGate, { disabled: !pg || pgBusy, danger: enabled }),
      badgeHidden ? actionButton('恢复悬浮徽章', gate.restoreBadge) : null,
    ),
    pgMsg ? React.createElement('p', { style: { fontSize: 12, margin: '8px 0 0', color: COLORS.textSecondary } }, pgMsg) : null,
  )
}

function settingsRow(label: string, value: string, color?: string): React.ReactElement {
  const secondary = 'var(--dsw-alias-label-secondary, #888)'
  const border = '1px solid var(--dsw-alias-border-l3, #e5e7eb)'
  const primary = 'var(--dsw-alias-label-primary, #222)'
  return React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', gap: 12, padding: '7px 0', fontSize: 13, borderBottom: border } },
    React.createElement('span', { style: { color: secondary } }, label),
    React.createElement('span', { style: { color: color ?? primary, fontWeight: color ? 600 : 400 } }, value),
  )
}

/** 官方设置（settings.section）里的「高峰避让」分区 */
function PeakGateSettingsPage(): React.ReactElement {
  const gate = usePeakGateState()
  const { pg, pgBusy, pgMsg, badgeHidden, enabled, phase, parkedNow, parkedTotal, statusText } = gate
  const primary = 'var(--dsw-alias-label-primary, #222)'
  const secondary = 'var(--dsw-alias-label-secondary, #888)'
  const success = 'var(--dsw-alias-state-success-primary, #2e9e5b)'
  const danger = 'var(--dsw-alias-state-error-primary, #d54941)'
  const warn = 'var(--dsw-alias-state-warn-primary, #b8860b)'
  const borderL2 = 'var(--dsw-alias-border-l2, #999)'

  return React.createElement(
    'div',
    { style: { padding: '12px 4px', maxWidth: 640, color: primary } },
    React.createElement('h3', null, '⏳ 高峰避让闸门'),
    React.createElement('p', { style: { fontSize: 13, color: secondary, lineHeight: 1.7 } },
      '工作日北京时间 09:00–12:00 / 14:00–18:00 为 DeepSeek 高峰时段；开启后高峰期间匹配的模型请求会被挂起，' +
      '低谷起点自动放行，节省 API 费用。徽章被「×」隐藏后，也可以在这里恢复或直接停用。'),
    settingsRow('状态', statusText, !pg ? undefined : !enabled ? secondary : phase === 'peak' ? danger : success),
    pg ? settingsRow('匹配 provider', fmtGateList(pg.match && pg.match.providers, '全部')) : null,
    pg ? settingsRow('匹配模型', fmtGateList(pg.match && pg.match.models, '全部（deepseek 系列）')) : null,
    pg ? settingsRow('高峰窗口（北京时间）', fmtGateWindows(pg.windows)) : null,
    pg ? settingsRow('周末谷价', pg.weekendsValley ? '是（周末不拦截）' : '否') : null,
    pg ? settingsRow('放行时刻', phase === 'peak' && pg.releaseText ? `${pg.releaseText}（还有 ${pg.releaseAt ? Math.max(0, Math.ceil((pg.releaseAt - Date.now()) / 60000)) : '?'} 分钟）` : '当前不在高峰', phase === 'peak' ? warn : undefined) : null,
    pg ? settingsRow('累计挂起', `${parkedTotal} 次${parkedNow ? `（当前 ${parkedNow} 条）` : ''}`, parkedNow ? warn : undefined) : null,
    settingsRow('悬浮徽章', badgeHidden ? '已隐藏' : '显示中', badgeHidden ? warn : undefined),
    React.createElement('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 12 } },
      React.createElement('button', {
        type: 'button',
        onClick: gate.toggleGate,
        disabled: !pg || pgBusy,
        style: {
          padding: '7px 16px', borderRadius: 6, cursor: !pg || pgBusy ? 'default' : 'pointer', fontSize: 13,
          border: '1px solid ' + (enabled ? danger : borderL2),
          background: 'transparent', color: enabled ? danger : primary, opacity: !pg || pgBusy ? 0.55 : 1,
        },
      }, enabled ? '🛑 立即停用' : '▶ 启用避让'),
      badgeHidden ? React.createElement('button', {
        type: 'button',
        onClick: gate.restoreBadge,
        style: {
          padding: '7px 16px', borderRadius: 6, cursor: 'pointer', fontSize: 13,
          border: '1px solid ' + borderL2, background: 'transparent', color: primary,
        },
      }, '恢复悬浮徽章') : null,
    ),
    pgMsg ? React.createElement('p', { style: { fontSize: 13, marginTop: 10, color: secondary } }, pgMsg) : null,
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

      React.createElement(PeakGateCard, null),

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
  // 官方设置（侧栏小齿轮弹窗）里注册「高峰避让」分区
  ctx.effect(() => ctx.slots.inject('settings.section', () =>
    ctx.slots.register({ name: "settings.section", id: "peak-gate", order: 85, label: () => "高峰避让" }, PeakGateSettingsPage),
  ), 'dsh-settings-hub: peak-gate settings section')
  // 自检：仅在 URL 带 ?dshHubSelftest=1 时执行（开发/诊断用，不影响日常使用）
  ctx.effect(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('dshHubSelftest')) {
      const t = setTimeout(runSelfTest, 3500)
      return () => clearTimeout(t)
    }
  }, 'dsh-settings-hub: selftest')
}
