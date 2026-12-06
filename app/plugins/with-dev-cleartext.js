// Allows plain HTTP ONLY to the local development hosts (Android emulator → host machine).
// Every other domain stays HTTPS-only, as Android requires by default.
// Remove the plugin from app.json (or set KIBO_ALLOW_DEV_HTTP=0) for store builds.
const { withAndroidManifest, withDangerousMod, AndroidConfig } = require('expo/config-plugins')
const fs = require('fs')
const path = require('path')

const XML = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="false" />
  <domain-config cleartextTrafficPermitted="true">
    <domain includeSubdomains="false">10.0.2.2</domain>
    <domain includeSubdomains="false">localhost</domain>
    <domain includeSubdomains="false">127.0.0.1</domain>
  </domain-config>
</network-security-config>
`

module.exports = function withDevCleartext(config) {
  if (process.env.KIBO_ALLOW_DEV_HTTP === '0') return config
  config = withDangerousMod(config, [
    'android',
    async (c) => {
      const dir = path.join(c.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res', 'xml')
      fs.mkdirSync(dir, { recursive: true })
      fs.writeFileSync(path.join(dir, 'network_security_config.xml'), XML)
      return c
    },
  ])
  return withAndroidManifest(config, (c) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(c.modResults)
    app.$['android:networkSecurityConfig'] = '@xml/network_security_config'
    return c
  })
}
