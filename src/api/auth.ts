import { apiClient } from './client'
import { apiEndpoints } from './endpoints'
import type { LoginRequest, LoginResponse, UserInfoResponse } from '@/types/api'
import { setAccessToken, setUserInfo } from '@/utils/authStorage'

/** POST /api/auth/login — 用户登录 */
export function login(data: LoginRequest): Promise<LoginResponse> {
  return apiClient
    .post<LoginResponse>(apiEndpoints.auth.login, data, { skipAuth: true })
    .then((res) => {
      if (res.AccessToken) {
        setAccessToken(res.AccessToken)
      }
      return res
    })
}

/** POST /api/auth — 获取当前登录用户信息 */
export function getUserInfo(): Promise<UserInfoResponse> {
  return apiClient.post<UserInfoResponse>(apiEndpoints.auth.profile).then((user) => {
    setUserInfo(user)
    return user
  })
}

/** 使用外部传入的 token 完成鉴权并拉取用户信息 */
export function bootstrapAuthFromToken(token: string): Promise<UserInfoResponse> {
  setAccessToken(token)
  return getUserInfo()
}

/** 账号密码登录并拉取用户信息 */
export function loginWithCredentials(data: LoginRequest): Promise<UserInfoResponse> {
  return login(data).then(() => getUserInfo())
}
