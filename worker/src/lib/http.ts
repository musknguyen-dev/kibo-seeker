/** Descriptive User-Agent; CoinGecko rejects anonymous clients, some RPCs too. */
export const USER_AGENT = 'kibo-api/0.1 (Cloudflare Worker; +https://kibo.app)';

/**
 * Single outbound fetch entry point. Tests replace `http.fetch` to stub CoinGecko / RPC / Jupiter.
 * (Metaplex Umi uses its own web3.js connection and is not routed through here.)
 */
export const http = {
  fetch: (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => fetch(input, init),
};
