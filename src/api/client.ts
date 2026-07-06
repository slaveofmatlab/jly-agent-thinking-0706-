import { buildApiUrl } from './config'
import { ApiRequestError, extractErrorMessage, isAuthExpiredMessage } from './errors'
import { clearAccessToken, getAccessToken } from '@/utils/authStorage'

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE'

export interface ApiRequestOptions {
  method?: HttpMethod
  body?: unknown
  headers?: Record<string, string>
  /** 为 true 时不自动附加 Authorization */
  skipAuth?: boolean
}

/** 401 或认证失效时的回调，可由应用层注册（如返回角色选择页） */
let onUnauthorized: (() => void) | null = null

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler
}

async function parseResponseBody(response: Response): Promise<unknown> {
  if (response.status === 204) return null

  const raw = (await response.text()).trim()
  if (!raw) return null

  // 兼容未设置 Content-Type 的 JSON 响应（如 new Response(JSON.stringify(...))）
  try {
    return JSON.parse(raw) as unknown
  } catch {
    return raw
  }
}

/** 底层 fetch 封装：自动附加 Token、解析 JSON、统一错误处理 */
export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...options.headers,
  }

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  if (!options.skipAuth) {
    const token = getAccessToken()
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }
  }

  const response = await fetch(buildApiUrl(path), {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  })

  const data = await parseResponseBody(response)

  if (!response.ok) {
    const message = extractErrorMessage(data, response.statusText || '请求失败')

    if (response.status === 401 || isAuthExpiredMessage(message)) {
      clearAccessToken()
      onUnauthorized?.()
    }

    throw new ApiRequestError(message, response.status, data)
  }

  return data as T
}

/** 语义化 HTTP 方法 */
export const apiClient = {
  get<T>(path: string, options?: Omit<ApiRequestOptions, 'method' | 'body'>): Promise<T> {
    return apiRequest<T>(path, { ...options, method: 'GET' })
  },

  post<T>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, 'method' | 'body'>,
  ): Promise<T> {
    return apiRequest<T>(path, { ...options, method: 'POST', body })
  },

  put<T>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, 'method' | 'body'>,
  ): Promise<T> {
    return apiRequest<T>(path, { ...options, method: 'PUT', body })
  },

  delete<T>(path: string, options?: Omit<ApiRequestOptions, 'method' | 'body'>): Promise<T> {
    return apiRequest<T>(path, { ...options, method: 'DELETE' })
  },
}
