const { getDefaultConfig } = require('expo/metro-config')
const path = require('path')

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname)

// Cache transforms per project; the machine-wide Metro cache can serve stale transforms from other projects.
config.cacheStores = ({ FileStore }) => [
  new FileStore({ root: path.join(__dirname, 'node_modules', '.cache', 'metro') }),
]

// three.js ships both an ESM ("import") and a CJS ("require") build. Metro picked different ones for
// @react-three/fiber/native and for our code, so the app had TWO copies of three: R3F's native texture
// polyfill patched one copy while Kibo loaded textures through the other (→ "document doesn't exist").
// Pin every `import 'three'` to the same file.
const THREE_ENTRY = path.join(__dirname, 'node_modules', 'three', 'build', 'three.module.js')
const defaultResolve = config.resolver.resolveRequest
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'three') return { type: 'sourceFile', filePath: THREE_ENTRY }
  return (defaultResolve ?? context.resolveRequest)(context, moduleName, platform)
}

module.exports = config
