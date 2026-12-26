// Sub-Store 文件脚本，Momo / sing-box 1.14+ / OpenWrt fw4
const nodes = await produceArtifact({
  type: 'collection', name: 'Singbox', platform: 'sing-box', produceType: 'internal'
})
if (!Array.isArray(nodes) || !nodes.length) throw new Error('Singbox 没有可用节点')

const main = '🚀 国外流量'
const auto = '⚡ 自动选择'
const direct = 'DIRECT'
const fakeIP = 'fake-ip-dns-server' // 与 Momo 的 fake_ip_dns_server_tag 一致
const tags = nodes.map(node => node.tag)
const outbounds = [
  { type: 'direct', tag: direct },
  { type: 'urltest', tag: auto, outbounds: tags,
    url: 'https://www.gstatic.com/generate_204', interval: '5m', tolerance: 50 },
  { type: 'selector', tag: main, outbounds: [auto, ...tags] }
]

// 同一张表决定路由优先级、DNS 上游和业务组的默认出口。
const policies = [
  [{ rule_set: 'private' }, direct],
  [{ domain_suffix: ['haoqianwei.com', 'haoqianwei.cn', 'italki.com'] }, direct],
  [{ domain_regex: ['^([^.]+\\.)*kanju[a-zA-Z0-9-]*\\.(ai|com)$'] }, direct],
  [{ rule_set: 'googlefcm' }, '🔍 Google'],
  [{ rule_set: 'zoom' }, direct],
  [{ rule_set: 'category-ai-!cn' }, '🧚 AI'],
  [{ rule_set: 'google' }, '🔍 Google'],
  [{ rule_set: 'tiktok' }, '🎶 TikTok'],
  [{ rule_set: 'oracle' }, '☁️ Oracle', direct],
  [{ rule_set: 'bbc' }, main],
  [{ rule_set: 'telegram' }, '📲 Telegram'],
  [{ rule_set: 'geoip-telegram' }, '📲 Telegram'],
  [{ rule_set: 'github' }, main],
  [{ rule_set: 'onedrive' }, 'Ⓜ️ 微软云盘', direct],
  [{ rule_set: 'microsoft' }, 'Ⓜ️ 微软服务', direct],
  [{ rule_set: 'apple' }, '🍎 苹果服务', direct],
  [{ rule_set: 'cn' }, direct],
  [{ rule_set: 'geolocation-!cn' }, main],
  [{ rule_set: 'geoip-cn' }, direct]
]
const rules = [
  { inbound: 'dns-in', action: 'hijack-dns' },
  { ip_is_private: true, outbound: direct },
  // FakeIP 已还原为域名，只对仍以 IPv4 为目标的连接嗅探。
  { ip_version: 4, action: 'sniff', timeout: '300ms' }
]
const dnsRules = []
const sets = []
for (const [match, outbound, preferred = main] of policies) {
  if (!outbounds.some(group => group.tag === outbound)) {
    const options = preferred === direct ? [direct, main] : [main, direct]
    outbounds.push({ type: 'selector', tag: outbound, outbounds: [...options, auto, ...tags] })
  }
  rules.push({ ...match, outbound })
  const tag = match.rule_set
  const ip = tag && tag.startsWith('geoip-')
  if (!ip) {
    const useDirect = outbound === direct || preferred === direct
    if (!useDirect) {
      const client = { ...match, inbound: 'dns-in' }
      dnsRules.push(
        { ...client, query_type: 'A', server: fakeIP },
        { ...client, query_type: ['AAAA', 'HTTPS', 'SVCB'], action: 'predefined', rcode: 'NOERROR' }
      )
    }
    // 在下一条策略前处理其余查询，避免重叠域名改用其他上游。
    dnsRules.push({ ...match, server: useDirect ? 'cn' : 'global' })
  }
  if (tag) {
    const path = ip ? 'geoip/' + tag.slice(6) : 'geosite/' + tag
    sets.push({
      type: 'remote', tag, format: 'binary', update_interval: '1d',
      url: 'https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/sing/geo/' + path + '.srs',
      http_client: 'rules'
    })
  }
}
for (const node of nodes) {
  if (node.type === 'naive') node.udp_over_tcp = true
}
outbounds.push(...nodes)
if (tags.some(tag => !tag) || new Set(outbounds.map(o => o.tag)).size !== outbounds.length) {
  throw new Error('节点名称为空、重复或与策略组重名')
}

$content = JSON.stringify({
  log: { level: 'warn' },
  experimental: {
    cache_file: { enabled: true, path: '/tmp/sing-box-openwrt.db', store_fakeip: true },
    clash_api: { external_controller: '0.0.0.0:9090' }
  },
  // Momo 按入站标签和端口生成防火墙及策略路由规则。
  inbounds: [
    { type: 'direct', tag: 'dns-in', listen: '0.0.0.0', listen_port: 1053 },
    { type: 'redirect', tag: 'redirect-in', listen: '0.0.0.0', listen_port: 7892 },
    { type: 'tproxy', tag: 'tproxy-in', listen: '0.0.0.0', listen_port: 7893, network: 'udp' }
  ],
  outbounds,
  http_clients: [{ tag: 'rules', detour: main }],
  dns: {
    servers: [
      { type: 'https', tag: 'cn', server: '223.5.5.5' },
      { type: 'https', tag: 'global', server: '1.1.1.1', detour: main },
      { type: 'fakeip', tag: fakeIP, inet4_range: '198.18.0.0/15' }
    ],
    rules: dnsRules, final: 'global', reverse_mapping: true, strategy: 'ipv4_only'
  },
  route: {
    auto_detect_interface: true, default_domain_resolver: { server: 'cn', strategy: 'prefer_ipv4' },
    rule_set: sets, rules, final: main
  }
}, null, 2)
