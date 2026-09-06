/**
 * dsh-settings-hub — client half.
 * 显眼设置中心：
 *   - sidebar.footer.action 大按钮「⚙️ 设置」（wide 模式带文字，rail 模式为齿轮）
 *   - 点击打开 shell.overlay 浮层：用量守卫配置 / 守卫状态 / 会话费用汇总
 * 全部数据来自既有插件 API（usage-guard / cost-meter），纯 Client、无 host。
 */
import * as React from 'react'

export const inject = ['slots']

const SEC = 'var(--dsw-alias-label-secondary, #888)'
const OK = 'var(--dsw-alias-state-success-primary, #2e9e5b)'
const WARN = 'var(--dsw-alias-state-warn-primary, #b8860b)'
const DANGER = 'var(--dsw-alias-state-error-primary, #d54941)'

function fmtTokens(n: number): string {
  if (!Number.isFinite(n)) return '0'
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M'
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'k'
  return String(Math.round(n))
}

function row(label: string, value: string, color?: string): React.ReactElement {
  return React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', gap: 12, padding: '6px 0', fontSize: 13, borderBottom: '1px solid var(--dsw-alias-border-l1, #333)' } },
    React.createElement('span', { style: { color: SEC } }, label),
    React.createElement('span', { style: { color: color ?? 'var(--dsw-alias-label-primary, #333)', fontWeight: color ? 600 : 400 } }, value),
  )
}

function HubPanel({ onClose }: { onClose: () => void }): React.ReactElement {
  const [guard, setGuard] = React.useState<any>(null)
  const [cost, setCost] = React.useState<any>(null)
  const [token, setToken] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [msg, setMsg] = React.useState<string | null>(null)

  React.useEffect(() => {
    fetch('/dsh-usage-guard/api/status').then((r) => r.json()).then(setGuard).catch(() => {})
    fetch('/dsh-usage-guard/api/cred-status').then((r) => r.json()).catch(() => {})
    const sess = new URLSearchParams(window.location.search)
    void sess
  }, [])

  const loadCost = () => {
    fetch('/dsh-cost-meter/api/status?sessionId=' + encodeURIComponent(''))
      .then((r) => r.json()).catch(() => null).then(() => {})
  }
  void loadCost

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
        if (ok && d.ok) { setToken(''); setMsg('✅ 已保存，重新打开面板查看对账'); fetch('/dsh-usage-guard/api/status').then((r) => r.json()).then(setGuard).catch(() => {}) }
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
      style: {
        position: 'fixed', inset: 0, zIndex: 999,
        background: 'rgba(0,0,0,0.45)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      },
      onClick: (e: React.MouseEvent) => { if (e.target === e.currentTarget) onClose() },
    },
    React.createElement('div', {
      style: {
        width: 560, maxWidth: '92vw', maxHeight: '84vh', overflow: 'auto',
        background: 'var(--dsw-alias-bg-layer-1, #1f2023)',
        border: '1px solid var(--dsw-alias-border-l2, #444)',
        borderRadius: 12, padding: 18,
      },
    },
      React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 } },
        React.createElement('h2', { style: { margin: 0, fontSize: 16 } }, '⚙️ 设置中心'),
        React.createElement('button', { type: 'button', onClick: onClose, style: { background: 'transparent', border: 'none', color: SEC, fontSize: 18, cursor: 'pointer' } }, '✕'),
      ),
      React.createElement('p', { style: { fontSize: 12, color: SEC, marginTop: 0 } },
        '官方设置（通用/模型/插件）仍在侧栏底部齿轮图标；这里是本机已装插件的快捷管理与状态一览。'),

      React.createElement('h3', { style: { fontSize: 14, margin: '14px 0 6px' } }, '🛡 用量守卫'),
      alert === 'suspicious-external-usage'
        ? React.createElement('p', { style: { color: DANGER, fontWeight: 600 } }, '🚨 疑似非本机消耗——立即到平台吊销并轮换密钥！')
        : alert === 'official-balance-drop-exceeds-local'
          ? React.createElement('p', { style: { color: WARN, fontWeight: 600 } }, '⚠️ 余额下降异常（官方快照对比）')
          : React.createElement('p', { style: { color: OK } }, '✅ 无异常'),
      balance ? row('官方余额', `¥${balance.value.toFixed(2)} ${balance.currency}`) : null,
      row('本机账本（今日）', g ? `${fmtTokens(g.tokens)} tok · ¥${g.costCny.toFixed(4)}` : '加载中…'),
      row('官方用量', officialErr === 'no-platform-token' ? '未配平台 token（余额哨兵模式）' : (officialErr ? '待归集/不可用' : `${fmtTokens(guard.official.tokens)} tok`)),
      row('对账时间', guard?.checkedAt ? new Date(guard.checkedAt).toLocaleTimeString() : '—'),

      React.createElement('h3', { style: { fontSize: 14, margin: '16px 0 6px' } }, '🔑 平台 token（精确对账）'),
      React.createElement('input', {
        type: 'password', value: token, placeholder: '粘贴平台 token（已配置则覆盖）',
        onChange: (e: React.ChangeEvent<HTMLInputElement>) => setToken(e.target.value),
        style: {
          width: '100%', padding: '8px 10px', borderRadius: 6, boxSizing: 'border-box',
          border: '1px solid var(--dsw-alias-border-l2, #666)',
          background: 'transparent', color: 'var(--dsw-alias-label-primary, #333)', fontSize: 13,
        },
      }),
      React.createElement('button', {
        type: 'button', onClick: saveToken, disabled: busy || !token.trim(),
        style: { marginTop: 8, padding: '7px 16px', borderRadius: 6, cursor: 'pointer', border: '1px solid var(--dsw-alias-border-l2, #666)', background: 'transparent', color: 'var(--dsw-alias-label-primary, #333)' },
      }, busy ? '保存中…' : '保存'),
      msg ? React.createElement('p', { style: { fontSize: 12, margin: '6px 0 0' } }, msg) : null,

      React.createElement('h3', { style: { fontSize: 14, margin: '16px 0 6px' } }, '💰 费用计量（dsh-cost-meter）'),
      row('实时速度', '流式输出时输入框上方 ⚡ ¥/s'),
      row('每轮费用', '每条回答动作行（悬停看明细）'),
      row('会话累计', '会话标题行右侧徽章'),

      React.createElement('p', { style: { fontSize: 11, color: SEC, marginTop: 14 } },
        '提示：找不到官方设置（通用/模型）？入口是侧栏最底部那个齿轮图标；本浮层由 dsh-settings-hub 提供。'),
    ),
  )
}

function BigButton({ wide }: { wide?: boolean }): React.ReactElement {
  const [open, setOpen] = React.useState(false)
  return React.createElement(React.Fragment, null,
    React.createElement('button', {
      type: 'button',
      onClick: () => setOpen(true),
      title: '设置中心（用量守卫 / 费用 / 插件状态）',
      style: {
        display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'center',
        width: wide ? '100%' : 40, height: 40, margin: '6px 8px', borderRadius: 10,
        border: '1px solid var(--dsw-alias-border-l2, #666)',
        background: 'var(--dsw-alias-bg-layer-2, #2a2b2e)',
        color: 'var(--dsw-alias-label-primary, #333)',
        cursor: 'pointer', fontSize: wide ? 13 : 18,
      },
    }, React.createElement('span', null, '⚙️'), wide ? React.createElement('span', null, '设置') : null),
    open ? React.createElement(HubPanel, { onClose: () => setOpen(false) }) : null,
  )
}

export function apply(ctx: any): void {
  ctx.effect(() => ctx.slots.inject('sidebar.footer.action', () =>
    ctx.slots.register({ name: "sidebar.footer.action", id: "dsh-settings-hub", order: 0, label: () => "设置中心" }, BigButton),
  ), 'dsh-settings-hub: big settings button')
}
