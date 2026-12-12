# ⚙️ dsh-settings-hub

> **A prominent settings center for DSH** — can't find the official settings entry? One big button in the sidebar footer opens a full-screen settings overlay.

[English](README_EN.md) | [中文](README.md)

![License](https://img.shields.io/github/license/Mizar-Silexeth/dsh-settings-hub?style=flat-square)

## Why

DSH's official settings panel has no public open API, and its entry (a small gear at the bottom of the sidebar) is easy to miss in the collapsed state. This plugin places a **large button** in the sidebar footer that opens a **settings hub overlay** — every installed plugin's configuration and status on one screen:

- 🛡 **Usage guard** (dsh-usage-guard): balance / local ledger / official usage / reconciliation time / anomaly alerts
- ⏳ **Peak avoidance gate** (dsh-peak-gate): a new "Peak avoidance" section in the official settings sidebar plus a shortcut card in the settings hub — one-click disable/enable, peak-window and parked-request status, and restoring the floating badge dismissed with "×"
- 🔑 **Platform token**: paste and save directly inside the overlay (credential for exact reconciliation)
- 💰 **Cost meter** (dsh-cost-meter): live speed / per-turn cost / session-total usage guidance

Pure client-side, zero host dependencies, zero extra network requests (reuses existing plugin APIs).

## Install

```bash
npm install dsh-settings-hub
# add to profile bundles and restart; or hot-assemble with dsh-super-injector (dev_inject_plugin)
```

## License

BSD-3-Clause
