// Workers ship a WHATWG fetch; this shim satisfies libraries that `import fetch from 'node-fetch'`.
const f: typeof fetch = (...args) => fetch(...args);
export default f;
export const Headers = globalThis.Headers;
export const Request = globalThis.Request;
export const Response = globalThis.Response;
