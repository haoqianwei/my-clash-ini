// Sub-Store 文件脚本，sing-box 1.14+ / OpenWrt fw4
const nodes = await produceArtifact({
  type: 'collection', name: 'Singbox', platform: 'sing-box', produceType: 'internal'
})
if (!Array.isArray(nodes) || !nodes.length) throw new Error('Singbox 没有可用节点')

const main = '🚀 国外流量'
const auto = '⚡ 自动选择'
const direct = 'DIRECT'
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
  { port: 53, action: 'hijack-dns' },
  { ip_is_private: true, outbound: direct },
  { action: 'sniff', timeout: '300ms' }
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
    dnsRules.push({ ...match, server: outbound === direct || preferred === direct ? 'cn' : 'global' })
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
outbounds.push(...nodes)
if (tags.some(tag => !tag) || new Set(outbounds.map(o => o.tag)).size !== outbounds.length) {
  throw new Error('节点名称为空、重复或与策略组重名')
}

$content = JSON.stringify({
  log: { level: 'warn' },
  experimental: {
    cache_file: { enabled: true, path: '/tmp/sing-box-openwrt.db' },
    clash_api: { external_controller: '127.0.0.1:9090' }
  },
  inbounds: [{
    type: 'tun', interface_name: 'singtun0', address: ['172.19.0.1/30', 'fdfe:dcba:9876::1/126'],
    auto_route: true, auto_redirect: true, stack: 'system'
  }],
  outbounds,
  http_clients: [{ tag: 'rules', detour: main }],
  dns: {
    servers: [
      { type: 'https', tag: 'cn', server: '223.5.5.5' },
      { type: 'https', tag: 'global', server: '1.1.1.1', detour: main }
    ],
    rules: dnsRules, final: 'global', reverse_mapping: true, strategy: 'ipv4_only'
  },
  route: {
    auto_detect_interface: true, default_domain_resolver: { server: 'cn', strategy: 'prefer_ipv4' },
    rule_set: sets, rules, final: main
  }
}, null, 2)
