# Momo + sing-box 透明代理

在 Sub-Store 文件管理中新建本地文件 `sing-box`，内容填 `{}`。添加脚本操作，使用 [config.js](config.js) 的内容，数据源为组合订阅 `Self-Host`。更新脚本时同步替换该操作。节点随文件请求生成，无需重新编辑脚本。

## 路由器

- 使用 Momo 和支持 Naive 出站及 Clash API 的 sing-box 1.14。玩客云 ARMv7 固件使用官方 Linux ARMv7 musl 核心。
- 在 LuCI 的「服务 → Momo」添加 Sub-Store 文件分享链接，更新订阅并选用该配置，保留启动前配置检查。链接及生成文件含节点凭据，请勿公开。
- 由 Momo 管理防火墙和策略路由。选择 TCP Redirect、UDP TPROXY，开启 LAN IPv4 代理和 DNS 劫持，关闭本机代理。确认 LAN 侧 1053（DNS）、7892（TCP）、7893（UDP）未占用。不要同时启用 TUN 自动路由或独立 sing-box 服务。
- 需要分流的客户端将 IPv4 网关和 DNS 指向旁路由。玩客云默认在内核绕过中国大陆 IPv4 地址，命中的连接不会经过业务策略组。需要强制代理大陆 CDN 时请在 Momo 中关闭此项。自行使用加密 DNS 或原生 IPv6 的客户端可能绕过分流。
- Momo 将普通 53 端口请求转给 dns-in，客户端通过 DNS 获取真实 IPv4 地址，节点域名优先 IPv4 并允许 IPv6。国内 DoH 直连，境外 DoH 经国外流量。DNS 分流沿用业务默认策略，手动切换业务出口不会修改 DNS 分流。
- 脚本为所有 Naive 节点启用 UDP over TCP（UoT）。代理 UDP 流量需要对应服务端支持 UoT。
- 管理接口监听 `0.0.0.0:9090`，可直接在 Momo 页面点击「打开面板」访问（面板文件与 API 密钥由 Momo 混入配置注入，请确保仅局域网可访问 9090 端口）。在「🚀 国外流量」选自动或指定节点。缓存保存在 /tmp，服务重启保留选择，路由器重启后重置，并需通过可用节点重新下载规则集。
