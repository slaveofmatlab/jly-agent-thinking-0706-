import { useState, type FormEvent } from 'react'
import { loginWithCredentials } from '@/api/auth'
import { ApiRequestError } from '@/api/errors'
import type { UserInfoResponse } from '@/types/api'

type LoginFormProps = {
  onSuccess: (user: UserInfoResponse) => void
}

/** 账号密码登录表单 */
export function LoginForm({ onSuccess }: LoginFormProps) {
  const [userName, setUserName] = useState('')
  const [password, setPassword] = useState('qwer.1234')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const trimmedUserName = userName.trim()
    if (!trimmedUserName || !password) {
      setError('请输入账号和密码')
      return
    }

    setLoading(true)
    setError(null)

    try {
      const user = await loginWithCredentials({
        UserName: trimmedUserName,
        Password: password,
      })
      onSuccess(user)
    } catch (err) {
      const message =
        err instanceof ApiRequestError ? err.message : '登录失败，请稍后重试'
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <form className="mobile-login-form" onSubmit={handleSubmit}>
      <div className="mobile-login-form__field">
        <label className="mobile-login-form__label" htmlFor="login-username">
          账号
        </label>
        <input
          id="login-username"
          className="mobile-login-form__input"
          type="text"
          name="username"
          autoComplete="username"
          placeholder="请输入账号"
          value={userName}
          onChange={(event) => setUserName(event.target.value)}
          disabled={loading}
        />
      </div>

      <div className="mobile-login-form__field">
        <label className="mobile-login-form__label" htmlFor="login-password">
          密码
        </label>
        <input
          id="login-password"
          className="mobile-login-form__input"
          type="password"
          name="password"
          autoComplete="current-password"
          placeholder="请输入密码"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          disabled={loading}
        />
      </div>

      {error ? (
        <p className="mobile-login-form__error" role="alert">
          {error}
        </p>
      ) : null}

      <button className="mobile-login-form__submit" type="submit" disabled={loading}>
        {loading ? '登录中…' : '登录'}
      </button>
    </form>
  )
}
