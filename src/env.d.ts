declare namespace NodeJS {
  interface ProcessEnv {
    /** 客户端 API 根路径，默认 /api */
    NEXT_PUBLIC_API_BASE_URL?: string
  }
}
