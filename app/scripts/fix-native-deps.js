// Runs after npm install. react-native-hce (NFC tag emulation) still lists jcenter(), which Gradle 9 removed;
// swap it for mavenCentral() so release builds work. Safe to run many times.
const fs = require('fs')
const path = require('path')
const file = path.join(__dirname, '..', 'node_modules', 'react-native-hce', 'android', 'build.gradle')
if (fs.existsSync(file)) {
  const src = fs.readFileSync(file, 'utf8')
  const out = src.replace(/\bjcenter\(\)/g, 'mavenCentral()')
  if (out !== src) {
    fs.writeFileSync(file, out)
    console.log('fix-native-deps: react-native-hce now uses mavenCentral()')
  }
}
