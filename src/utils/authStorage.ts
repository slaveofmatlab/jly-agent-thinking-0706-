import type { UserInfoResponse } from '../types/api'

const ACCESS_TOKEN_KEY = 'access_token'
const USER_INFO_KEY = 'user_info'

function getStorage(): Storage | null {
  if (typeof window === 'undefined') return null
  return window.localStorage
}

/** 读取本地 AccessToken */
export function getAccessToken(): string | null {
  return getStorage()?.getItem(ACCESS_TOKEN_KEY) ?? null
}

/** 规范化 Token：去空白并剥离 Bearer 前缀，避免重复拼接 */
function normalizeAccessToken(raw: string): string {
  return raw.trim().replace(/^Bearer\s+/i, '')
}

/** 保存 AccessToken */
export function setAccessToken(token: string): void {
  getStorage()?.setItem(ACCESS_TOKEN_KEY, normalizeAccessToken(token))
}

/** 清除 AccessToken */
export function clearAccessToken(): void {
  getStorage()?.removeItem(ACCESS_TOKEN_KEY)
  clearUserInfo()
}

/** 保存当前用户信息 */
export function setUserInfo(user: UserInfoResponse): void {
  getStorage()?.setItem(USER_INFO_KEY, JSON.stringify(user))
}

/** 读取缓存的用户信息 */
export function getStoredUserInfo(): UserInfoResponse | null {
  const raw = getStorage()?.getItem(USER_INFO_KEY)
  if (!raw) return null

  try {
    return JSON.parse(raw) as UserInfoResponse
  } catch {
    return null
  }
}

/** 清除用户信息 */
export function clearUserInfo(): void {
  getStorage()?.removeItem(USER_INFO_KEY)
}

/** 是否已登录（存在 Token） */
export function isAuthenticated(): boolean {
  return Boolean(getAccessToken())
}
