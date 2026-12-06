// DEV ONLY. Public Solana RPCs reject requests from Cloudflare Workers (they carry a CF-Worker header,
// also under `wrangler dev`). This relay listens on localhost and forwards JSON-RPC POSTs to the public
// endpoints from plain Node, so local development works before a provider RPC (e.g. Helius) is configured.
// Point the Worker at it in .dev.vars:  RPC_DEVNET=http://127.0.0.1:8899/devnet  RPC_MAINNET=http://127.0.0.1:8899/mainnet
// Never deploy this; production must use a provider RPC URL.
import http from 'node:http'

const UPSTREAM = {
  '/devnet': 'https://api.devnet.solana.com',
  '/mainnet': 'https://api.mainnet-beta.solana.com',
}
const PORT = Number(process.env.PORT ?? 8899)

http
  .createServer(async (req, res) => {
    const target = UPSTREAM[req.url?.split('?')[0] ?? '']
    if (req.method !== 'POST' || !target) {
      res.writeHead(404).end()
      return
    }
    const chunks = []
    for await (const c of req) chunks.push(c)
    const body = Buffer.concat(chunks)
    if (body.length > 1_000_000) return res.writeHead(413).end()
    try {
      const r = await fetch(target, { method: 'POST', headers: { 'content-type': 'application/json' }, body })
      res.writeHead(r.status, { 'content-type': 'application/json' })
      res.end(Buffer.from(await r.arrayBuffer()))
    } catch (e) {
      res.writeHead(502, { 'content-type': 'application/json' }).end(JSON.stringify({ error: String(e) }))
    }
  })
  .listen(PORT, '127.0.0.1', () => console.log(`rpc relay on http://127.0.0.1:${PORT} (devnet, mainnet)`))
