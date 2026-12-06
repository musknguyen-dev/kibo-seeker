// Android NFC for "tap to pay":
//  - NFC permission; NFC + HCE marked optional so the app still installs on phones without NFC
//  - the react-native-hce CardService (disabled by default; Kibo only switches it on while "Tap to receive" is open)
//  - res/xml/aid_list.xml with the NFC Forum Type 4 tag AID (D2760000850101)
const fs = require('fs')
const path = require('path')
const { withAndroidManifest, withDangerousMod, AndroidConfig } = require('@expo/config-plugins')

const AID_XML = `<?xml version="1.0" encoding="utf-8"?>
<host-apdu-service xmlns:android="http://schemas.android.com/apk/res/android"
    android:description="@string/app_name"
    android:requireDeviceUnlock="true">
  <aid-group android:category="other" android:description="@string/app_name">
    <aid-filter android:name="D2760000850101" />
  </aid-group>
</host-apdu-service>
`

function withManifest(config) {
  return withAndroidManifest(config, (cfg) => {
    const m = cfg.modResults.manifest
    AndroidConfig.Permissions.ensurePermissions(cfg.modResults, ['android.permission.NFC'])
    m['uses-feature'] = (m['uses-feature'] || []).filter((f) => !['android.hardware.nfc', 'android.hardware.nfc.hce'].includes(f.$['android:name']))
    m['uses-feature'].push({ $: { 'android:name': 'android.hardware.nfc', 'android:required': 'false' } })
    m['uses-feature'].push({ $: { 'android:name': 'android.hardware.nfc.hce', 'android:required': 'false' } })
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(cfg.modResults)
    app.service = (app.service || []).filter((s) => s.$['android:name'] !== 'com.reactnativehce.services.CardService')
    app.service.push({
      $: {
        'android:name': 'com.reactnativehce.services.CardService',
        'android:exported': 'true',
        'android:enabled': 'false',
        'android:permission': 'android.permission.BIND_NFC_SERVICE',
      },
      'intent-filter': [{
        action: [{ $: { 'android:name': 'android.nfc.cardemulation.action.HOST_APDU_SERVICE' } }],
        category: [{ $: { 'android:name': 'android.intent.category.DEFAULT' } }],
      }],
      'meta-data': [{ $: { 'android:name': 'android.nfc.cardemulation.host_apdu_service', 'android:resource': '@xml/aid_list' } }],
    })
    return cfg
  })
}

function withAidXml(config) {
  return withDangerousMod(config, ['android', async (cfg) => {
    const dir = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res', 'xml')
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, 'aid_list.xml'), AID_XML)
    return cfg
  }])
}

module.exports = (config) => withAidXml(withManifest(config))
