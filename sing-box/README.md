# Momo + sing-box 透明代理

在 Sub-Store 文件管理中新建本地文件 `sing-box`，内容填 `{}`。添加脚本操作，使用 [config.js](config.js) 的内容，数据源为组合订阅 `Singbox`。更新脚本时同步替换该操作。节点随文件请求生成，无需重新编辑脚本。

## 路由器

- 使用 Momo 和支持 Naive 出站及 Clash API 的 sing-box 1.14。玩客云 ARMv7 固件使用官方 Linux ARMv7 musl 核心。
- 在 LuCI 的「服务 → Momo」添加 Sub-Store 文件分享链接，更新订阅并选用该配置，保留启动前配置检查。链接及生成文件含节点凭据，请勿公开。
- 由 Momo 管理防火墙和策略路由。选择 TCP Redirect、UDP TPROXY，开启 LAN IPv4 代理和 DNS 劫持，关闭本机代理。确认 LAN 侧 1053（DNS）、7892（TCP）、7893（UDP）未占用。不要同时启用 TUN 自动路由或独立 sing-box 服务。
- 需要分流的客户端将 IPv4 网关和 DNS 都指向旁路由。玩客云默认在内核绕过中国大陆 IPv4 地址，该设置可保留。自行使用加密 DNS 或原生 IPv6 的客户端可能绕过分流。
- 脚本为所有 Naive 节点启用 UDP over TCP（UoT）。代理 UDP 流量需要对应服务端支持 UoT。
- 管理接口监听 `0.0.0.0:9090`，可直接在 Momo 页面点击「打开面板」访问（面板文件与 API 密钥由 Momo 混入配置注入，请确保仅局域网可访问 9090 端口）。在「🚀 国外流量」选自动或指定节点。

## DNS 与 FakeIP

Momo 将普通 53 端口请求转给 `dns-in`。DNS 按 `policies` 顺序匹配域名，使用业务组的默认出口。面板手动切换出口不会改变 DNS 分类。

- 国内及默认直连域名通过国内 DoH 返回真实 IPv4。未命中域名规则时，通过「🚀 国外流量」访问境外 DoH 获取真实 IPv4，保留后续 IP 分流。
- 明确走代理的域名，其 A 查询返回 `198.18.0.0/15` 中的 FakeIP。AAAA、HTTPS、SVCB 查询返回空应答，其他类型仍走境外 DoH。Momo 的 FakeIP DNS 服务器标签应为 `fake-ip-dns-server`。
- sing-box 收到发往 FakeIP 的连接后还原目标域名，交给代理节点解析。远端可选择 IPv6 访问网站。连接代理节点本身仍优先 IPv4，允许使用 IPv6。

更新后清理测试客户端的 DNS 缓存，核对代理域名和直连域名的 A 记录，再验证实际访问。默认缓存位于 `/tmp`，服务重启保留策略选择和 FakeIP 映射。整机重启后需要重新下载规则集，客户端若仍缓存旧 FakeIP，需重新解析。
