# ⚙️ dsh-settings-hub

> **DSH 显眼设置中心** —— 官方设置入口太隐蔽？左下角一个大按钮，一键打开设置浮层。

[English](README_EN.md) | 中文

![License](https://img.shields.io/github/license/Mizar-Silexeth/dsh-settings-hub?style=flat-square)

## 为什么

DSH 的官方设置面板没有公开的打开 API，且入口（侧栏底部小齿轮）在窄栏时极不显眼。本插件在侧栏底部放一个**大按钮**，点击弹出**设置中心浮层**——把已装插件的配置与状态集中在一屏：

- 🛡 **用量守卫**（dsh-usage-guard）：余额 / 本机账本 / 官方用量 / 对账时间 / 异常告警
- ⏳ **高峰避让闸门**（dsh-peak-gate）：官方设置左侧新增「高峰避让」分区，同时设置中心浮层也有快捷卡片：一键停用/启用、查看高峰窗口与挂起状态、恢复被「×」隐藏的悬浮徽章
- 🔑 **平台 token**：浮层内直接粘贴保存（精确对账凭据）
- 💰 **费用计量**（dsh-cost-meter）：实时速度 / 每轮费用 / 会话累计的使用指引

纯 Client、零 host 依赖、零网络请求（复用既有插件 API）。

## 安装

```bash
# 官方安装路径（npm 上的同名包不是本项目，请勿用它安装）
dsh plugin --profile web add github:Mizar-Silexeth/dsh-settings-hub
# 加入 profile bundles 重启；或 dsh-super-injector 热装配（dev_inject_plugin）
```

## License

BSD-3-Clause
