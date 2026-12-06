import { AppConfig } from '@/constants/app-config'
import { useSession } from '@/lib/session'
import i18n from '@/i18n'

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message)
  }
}

// Thin client for the Kibo Worker. Every secret (CoinGecko, Jupiter, RPC keys) lives on the Worker, never here.
export async function api<T>(path: string, init: { method?: string; body?: unknown; auth?: boolean; timeoutMs?: number } = {}): Promise<T> {
  const { method = init.body ? 'POST' : 'GET', body, auth = true, timeoutMs = 15000 } = init
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const token = useSession.getState().token
  if (auth && token) headers.Authorization = `Bearer ${token}`
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  let res: Response
  try {
    res = await fetch(`${AppConfig.apiUrl}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: ctrl.signal })
  } catch (e) {
    throw new ApiError(0, 'NETWORK', ctrl.signal.aborted ? i18n.t('api.timeout') : i18n.t('api.unreachable'))
  } finally {
    clearTimeout(timer)
  }
  const text = await res.text()
  const data = text ? safeJson(text) : null
  if (!res.ok) {
    if (res.status === 401 && auth) await useSession.getState().clear()
    const err = (data as { error?: { code?: string; message?: string } } | null)?.error
    throw new ApiError(res.status, err?.code ?? `HTTP_${res.status}`, err?.message ?? i18n.t('errors.generic'))
  }
  return data as T
}

function safeJson(text: string) {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}
