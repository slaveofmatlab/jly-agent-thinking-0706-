import type { ApiErrorBody } from '@/types/api'

/** 业务层统一请求错误 */
export class ApiRequestError extends Error {
  readonly status: number
  readonly data: unknown

  constructor(message: string, status: number, data?: unknown) {
    super(message)
    this.name = 'ApiRequestError'
    this.status = status
    this.data = data
  }
}

/** 判断接口错误信息是否为认证失效 */
export function isAuthExpiredMessage(message: string): boolean {
  return message.includes('认证已失效')
}

/** 从响应体中提取错误信息（兼容文档中的 string / { error } 两种格式） */
export function extractErrorMessage(data: unknown, fallback: string): string {
  if (typeof data === 'string' && data.trim()) {
    return data
  }

  if (data && typeof data === 'object' && 'error' in data) {
    const error = (data as ApiErrorBody).error
    if (typeof error === 'string' && error.trim()) {
      return error
    }
  }

  return fallback
}
