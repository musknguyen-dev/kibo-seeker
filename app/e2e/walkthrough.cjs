// End-to-end walkthrough of the web preview as a brand-new user (demo devnet wallet).
//   node e2e/walkthrough.cjs [outDir]
// Needs: web preview on :8095, Kibo worker on :8787, RPC relay. Uses a local Playwright install (PW env var) and Edge.
const path = require('path')
const fs = require('fs')
const { chromium } = require(process.env.PW || 'playwright') // set PW=<path to a playwright install> if it isn't a dependency here

const OUT = process.argv[2] || path.join(__dirname, 'out')
const BASE = 'http://localhost:8095'
const PIN = '482915' // web-preview test passcode (also in .webpreview-dev.md)
fs.mkdirSync(OUT, { recursive: true })

const log = []
const note = (s) => { log.push(s); console.log(s) }

;(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: false, args: ['--window-size=430,1000'] })
  const ctx = await browser.newContext({ viewport: { width: 412, height: 900 }, deviceScaleFactor: 1, locale: 'en-US', colorScheme: 'light' })
  const page = await ctx.newPage()
  const errors = []
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`[console] ${m.text().slice(0, 220)}`) })
  page.on('pageerror', (e) => errors.push(`[pageerror] ${String(e).slice(0, 220)}`))
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('favicon')) errors.push(`[http ${r.status()}] ${r.request().method()} ${r.url().slice(0, 140)}`) })

  let n = 0
  const shot = async (name) => { await page.waitForTimeout(700); await page.screenshot({ path: path.join(OUT, `${String(++n).padStart(2, '0')}-${name}.png`) }); note(`shot ${name}`) }
  const tapText = async (text, opts = {}) => { await page.getByText(text, { exact: opts.exact ?? false }).first().click({ timeout: opts.timeout ?? 15000 }) }
  const typePin = async () => { for (const d of PIN) { await page.getByRole('button', { name: d, exact: true }).first().click(); await page.waitForTimeout(80) } }
  const back = async () => { await page.getByRole('button', { name: 'Back', exact: true }).first().click(); await page.waitForTimeout(900) }
  const step = async (name, fn) => { try { await fn(); note(`ok   ${name}`) } catch (e) { note(`FAIL ${name}: ${String(e).split('\n')[0]}`); await shot(`fail-${name.replace(/\W+/g, '_')}`) } }

  await step('splash plays and can be skipped', async () => {
    await page.goto(BASE, { waitUntil: 'networkidle', timeout: 120000 })
    await page.waitForTimeout(2500)
    await shot('splash')
    await page.mouse.click(206, 450)
    await page.waitForTimeout(1200)
  })
  await step('welcome', async () => { await page.getByText('I have a wallet').waitFor({ timeout: 20000 }); await shot('welcome') })
  await step('set up a wallet guide', async () => { await tapText('set up a wallet'); await page.getByText('Write down your recovery phrase').waitFor(); await shot('create-wallet'); await back() })
  await step('connect demo wallet + sign in', async () => { await tapText('I have a wallet'); await page.getByText('Create a passcode').waitFor({ timeout: 30000 }); await shot('secure') })
  await step('weak passcode is refused', async () => {
    for (let i = 0; i < 6; i++) { await page.getByRole('button', { name: '1', exact: true }).first().click(); await page.waitForTimeout(60) }
    await page.getByText('Too easy to guess').waitFor()
  })
  await step('create + confirm passcode', async () => { await typePin(); await page.getByText('Confirm your passcode').waitFor(); await typePin(); await page.getByText('Your egg is ready').waitFor({ timeout: 20000 }); await shot('hatch-egg') })
  await step('hatch + name', async () => {
    await tapText('Hatch my egg')
    await page.getByText('Name your Kibo').waitFor()
    await tapText('Bao', { exact: true })
    await shot('hatch-name')
    await tapText('Hatch Bao')
    await page.getByText('Say hi to Bao').waitFor({ timeout: 60000 })
    await shot('hatched')
    await tapText('Let’s go')
  })
  await step('home', async () => { await page.getByText('Your wallet').first().waitFor({ timeout: 20000 }); await page.waitForTimeout(2500); await shot('home') })
  await step('network picker', async () => { await page.getByRole('button', { name: /Network:/ }).first().click(); await page.getByText('Solana Mainnet').waitFor(); await shot('network-sheet'); await page.mouse.click(206, 120); await page.waitForTimeout(600) })
  await step('food sheet', async () => { await page.getByRole('button', { name: /Food, tap/ }).click(); await page.getByText('HOW TO FEED KIBO').waitFor(); await shot('food-sheet'); await page.mouse.click(206, 60); await page.waitForTimeout(600) })
  await step('xp sheet', async () => { await page.getByRole('button', { name: /XP, tap/ }).click(); await page.getByText('HOW TO EARN XP').waitFor(); await shot('xp-sheet'); await page.mouse.click(206, 60); await page.waitForTimeout(600) })

  await step('faucet → incoming toast', async () => {
    const tok = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('kibo.session.v1') || '{}'); return s.token || s.state?.token })
    const r = await page.evaluate(async (t) => (await fetch('http://127.0.0.1:8787/faucet', { method: 'POST', headers: { authorization: 'Bearer ' + t, 'content-type': 'application/json' }, body: '{}' })).status, tok)
    note(`faucet status ${r}`)
    await page.getByText(/Received .* SOL/).waitFor({ timeout: 60000 })
    await shot('toast-received')
  })

  for (const [tab, check] of [['Explore', 'Explore'], ['History', 'History'], ['Profile', 'Profile']]) {
    await step(`tab ${tab}`, async () => { await page.getByRole('tab', { name: tab, exact: true }).click(); await page.getByText(check).first().waitFor(); await page.waitForTimeout(1500); await shot(`tab-${tab.toLowerCase()}`) })
  }
  await step('profile scrolled', async () => { await page.mouse.wheel(0, 1400); await page.waitForTimeout(800); await shot('profile-bottom') })
  await step('back to home', async () => { await page.getByRole('tab', { name: 'Home', exact: true }).click(); await page.waitForTimeout(1200) })
  await step('kibo home tab', async () => { await page.getByRole('tab', { name: 'Kibo’s home' }).click(); await page.getByText('Kibo can help').first().waitFor({ timeout: 15000 }); await page.waitForTimeout(2500); await shot('kibo-home') })
  await step('kibo home scrolled', async () => { await page.mouse.wheel(0, 900); await page.waitForTimeout(800); await shot('kibo-home-list'); await page.mouse.wheel(0, -2000) })
  for (const [btn, check] of [['Market brief', 'The board'], ['Wallet check-up', 'Kibo’s tips'], ['7-day digest', 'Active days']]) {
    await step(`kibo ${btn}`, async () => { await page.getByRole('button', { name: new RegExp('^' + btn) }).first().click(); await page.getByText(check).first().waitFor({ timeout: 15000 }); await page.waitForTimeout(1500); await shot(`kibo-${btn.split(' ')[0].toLowerCase()}`); await back() })
  }
  await step('back to home again', async () => { await page.getByRole('tab', { name: 'Home', exact: true }).click(); await page.waitForTimeout(1200) })

  const screens = [
    ['Quests', 'Daily check-in'],
    ['Rewards', 'YOUR BITES'],
    ['Outfit', 'Satin ribbon bow'],
    ['Benefits', 'Swap fee rebates'],
  ]
  for (const [btn, check] of screens) {
    await step(`screen ${btn}`, async () => { await page.getByRole('button', { name: btn, exact: true }).first().click(); await page.getByText(check).first().waitFor({ timeout: 15000 }); await page.waitForTimeout(1200); await shot(`screen-${btn.toLowerCase()}`); await back() })
  }
  await step('send 0.001 SOL end-to-end (toast)', async () => {
    await page.getByRole('button', { name: 'Send' }).first().click()
    await page.getByText('Amount').first().waitFor()
    await page.getByPlaceholder('0', { exact: true }).fill('0.001')
    await page.getByPlaceholder('Solana address').fill('3yX3Dxws4nxfCEtP6kdhRXn39VdEi58fiKaEz9MrV7Cu')
    await shot('send-filled')
    await page.getByRole('button', { name: 'Review' }).click()
    await page.getByText('Test run passed').waitFor({ timeout: 30000 })
    await shot('send-review')
    await page.getByText('I checked the address').click().catch(() => {})
    await page.getByRole('button', { name: 'Send with wallet' }).click()
    await page.getByText('Confirm it’s you').waitFor({ timeout: 10000 })
    await shot('send-authorize')
    await typePin()
    await page.getByText(/^Sent 0\.001 SOL/).waitFor({ timeout: 90000 })
    await shot('toast-sent')
  })
  await step('NFC: no-NFC device shows a clear message', async () => {
    await page.getByRole('button', { name: 'Send' }).first().click()
    await page.getByRole('button', { name: 'Tap to pay' }).click()
    await page.getByText('No NFC on this device').waitFor({ timeout: 10000 })
    await shot('nfc-unsupported')
    await page.getByRole('button', { name: 'Cancel' }).last().click()
    await page.getByText('Amount').first().waitFor()
  })
  await step('NFC tap to pay: waiting, then a tap opens the pay sheet', async () => {
    await page.evaluate(() => { window.__KIBO_FAKE_NFC = true })
    await page.getByRole('button', { name: 'Tap to pay' }).click()
    await page.getByText('Hold near the other phone').waitFor({ timeout: 10000 })
    await page.waitForTimeout(1600)
    await shot('nfc-pay-ready')
    await page.evaluate(() => { window.__KIBO_NFC_TAG = 'solana:3yX3Dxws4nxfCEtP6kdhRXn39VdEi58fiKaEz9MrV7Cu?amount=0.001&label=Coffee%20shop' })
    await page.getByText('Got it!').waitFor({ timeout: 10000 })
    await shot('nfc-pay-got-it')
    await page.getByText('Pay Coffee shop').waitFor({ timeout: 15000 })
    await page.waitForTimeout(2500)
    await shot('nfc-pay-sheet')
    await page.mouse.click(206, 60)
    await page.waitForTimeout(800)
  })
  await step('NFC: a bad tag shows an error and Try again', async () => {
    await page.getByRole('button', { name: 'Tap to pay' }).click()
    await page.getByText('Hold near the other phone').waitFor()
    await page.evaluate(() => { window.__KIBO_NFC_TAG = 'https://example.com/promo' })
    await page.getByText('Try again').waitFor({ timeout: 10000 })
    await shot('nfc-pay-bad-tag')
    await page.getByRole('button', { name: 'Cancel' }).last().click()
    await back()
  })
  await step('NFC tap to receive: sharing, read, sticker option', async () => {
    await page.getByRole('button', { name: 'Receive' }).first().click()
    await page.getByRole('button', { name: 'Tap to receive (NFC)' }).click()
    await page.getByText('Ready to receive').waitFor({ timeout: 10000 })
    const url = await page.evaluate(() => window.__KIBO_NFC_EMITTING)
    note('emitting ' + url)
    if (!String(url).startsWith('solana:')) throw new Error('not emitting a solana: link')
    await page.waitForTimeout(1500)
    await shot('nfc-receive-ready')
    await page.evaluate(() => { window.__KIBO_NFC_READ = true })
    await page.getByText('Request shared!').waitFor({ timeout: 10000 })
    await shot('nfc-receive-shared')
    await page.getByRole('button', { name: 'Write to an NFC sticker instead' }).click()
    await page.getByText('Hold an NFC sticker here').waitFor()
    await shot('nfc-write-ready')
    await page.getByRole('button', { name: 'Cancel' }).last().click()
    const after = await page.evaluate(() => window.__KIBO_NFC_EMITTING)
    if (after) throw new Error('still emitting after Cancel')
    await page.getByText('Request amount').waitFor()
    await page.evaluate(() => { window.__KIBO_FAKE_NFC = false })
    await back()
  })
  await step('receive + request', async () => { await page.getByRole('button', { name: 'Receive' }).first().click(); await page.getByText('Request amount').waitFor(); await tapText('Request amount'); await shot('receive-request'); await back() })
  await step('swap screen', async () => { await page.getByRole('button', { name: 'Swap', exact: true }).first().click(); await page.getByText('You get on').waitFor({ timeout: 15000 }); await page.waitForTimeout(2500); await shot('swap'); await back() })
  await step('swap → bridge chain', async () => { await page.getByRole('button', { name: 'Swap', exact: true }).first().click(); await page.getByText('You get on').waitFor(); await tapText('Arbitrum', { exact: true }); await page.waitForTimeout(2500); await shot('swap-bridge'); await back() })
  await step('scan screen', async () => { await page.getByRole('button', { name: 'Scan', exact: true }).first().click(); await page.getByText('Or paste an address').waitFor({ timeout: 15000 }); await shot('scan'); await back() })
  await step('token detail', async () => { await page.mouse.wheel(0, 900); await page.waitForTimeout(700); await tapText('Solana (devnet)'); await page.waitForTimeout(2500); await shot('token-detail'); await back() })
  // Gacha: Explore section → pack screen → odds → open a Bites pack (Bites granted to this test wallet in the local DB)
  await step('gacha: explore section', async () => {
    await page.getByRole('tab', { name: 'Explore', exact: true }).click()
    await page.getByText('Kibo Gacha').first().waitFor({ timeout: 15000 })
    await page.waitForTimeout(1500)
    await shot('gacha-explore')
  })
  await step('gacha: pack screen + odds', async () => {
    await page.getByText('Open a pack').first().click()
    await page.getByText('What’s inside').first().waitFor({ timeout: 15000 })
    await page.waitForTimeout(2500)
    await shot('gacha-screen')
    await page.getByText('Odds', { exact: true }).first().click()
    await page.getByText('Cookie Pouch odds').waitFor()
    await shot('gacha-odds')
    await page.mouse.click(200, 100)
    await page.waitForTimeout(600)
  })
  await step('gacha: open a Cookie Pouch → reveal', async () => {
    const addr = await page.evaluate(() => JSON.parse(localStorage.getItem('kibo.session.v1') || '{}').user?.address)
    if (!addr) throw new Error('no session address')
    require('child_process').execSync(`npx wrangler d1 execute kibo --local --command "INSERT INTO bites_ledger (wallet, delta, reason, ref, created_at) VALUES ('${addr}', 3000, 'e2e', 'e2e-${Date.now()}', 0)"`, { cwd: path.join(__dirname, '..', '..', 'worker'), stdio: 'ignore' })
    await back()
    await page.getByText('Open a pack').first().click()
    await page.getByRole('button', { name: /^Open · 300 Bites/ }).waitFor({ timeout: 20000 })
    await page.getByRole('button', { name: /^Open · 300 Bites/ }).click()
    await page.waitForTimeout(700)
    await shot('gacha-shake')
    await page.getByRole('button', { name: /^Open again/ }).waitFor({ timeout: 30000 })
    await page.waitForTimeout(900)
    await shot('gacha-reveal')
    await page.getByRole('button', { name: 'Done', exact: true }).last().click()
    await page.waitForTimeout(800)
    await back()
  })
  // App lock: coming back after the auto-lock time and unlocking must return to the same screen (not sign-in).
  await step('lock on resume → unlock returns to the same screen', async () => {
    await page.getByRole('tab', { name: 'Explore', exact: true }).click()
    await page.getByText('Explore').first().waitFor()
    await page.evaluate(() => {
      const realNow = Date.now.bind(Date)
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
      document.dispatchEvent(new Event('visibilitychange'))
      const skew = 31 * 60_000 // longer than any auto-lock setting
      Date.now = () => realNow() + skew
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => false })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await page.getByText('Welcome back').first().waitFor({ timeout: 8000 })
    await shot('lock-resume')
    await page.getByText('Use passcode').click().catch(() => {})
    await typePin()
    await page.waitForTimeout(1500)
    if (await page.getByText('Sign in', { exact: false }).first().isVisible().catch(() => false)) throw new Error('sent back to sign-in')
    await page.getByPlaceholder('Search tokens', { exact: false }).waitFor({ timeout: 5000 }) // still on Explore
    await shot('lock-resume-unlocked')
  })
  await step('cold start with an old-format session → unlock → home (no sign-in)', async () => {
    await page.evaluate(() => {
      const k = 'kibo.session.v1'
      const v = JSON.parse(localStorage.getItem(k) || '{}')
      if (v.user) { v.user = { wallet: v.user.address, sgtMint: null } } // how older builds saved it
      localStorage.setItem(k, JSON.stringify(v))
    })
    await page.reload({ waitUntil: 'networkidle' })
    await page.waitForTimeout(1500)
    await page.mouse.click(200, 450).catch(() => {}) // skip the splash
    await page.getByText('Welcome back').first().waitFor({ timeout: 15000 })
    await page.getByText('Use passcode').click().catch(() => {})
    await typePin()
    await page.getByRole('tab', { name: 'Home', exact: true }).waitFor({ timeout: 10000 })
    await page.waitForTimeout(1500)
    if (page.url().includes('connecting')) throw new Error('sent back to sign-in')
    await shot('cold-start-unlocked')
  })
  note('--- done ---')
  fs.writeFileSync(path.join(OUT, 'report.txt'), log.join('\n') + '\n\nERRORS (' + errors.length + ')\n' + [...new Set(errors)].join('\n'))
  await browser.close()
})()
