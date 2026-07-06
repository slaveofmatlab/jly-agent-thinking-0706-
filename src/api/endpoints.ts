/**
 * 接口路径常量，与需求表及 src/app/api Route Handlers 保持一致。
 * 此处仅存放相对路径，不含 API_BASE_URL。
 */
export const apiEndpoints = {
  auth: {
    /** POST 用户登录 */
    login: '/auth/login',
    /** POST 获取当前用户信息（需 Bearer Token） */
    profile: '/auth',
  },
  buyer: {
    /** GET 今日待处理缺货单（需求表为 POST，Route 实现为 GET） */
    todo: '/buyer/todo',
    /** GET 今日 OA 审批进度 */
    oa: '/buyer/oa',
    /** POST 创建采购订单并提交 OA */
    createOrder: '/buyer/oa/createOrder',
    /** POST 按产品查询可用供应商 */
    suppliers: '/buyer/suppliers',
    /** POST 按品项+交期+价格+数量推荐供应商 */
    suppliersByProduct: '/buyer/suppliers/byProduct',
    /** GET 按关键词模糊查询供应商（名称或代码） */
    suppliersByKeyword: '/buyer/suppliers/byKeyword',
    /** POST 采购品类查询 */
    categories: '/buyer/categories',
    /** POST 采购履约历史（按 SKU 汇总） */
    history: '/buyer/history',
  },
  sales: {
    /** GET 销售今日缺货单（按酒店汇总） */
    today: '/sales/today',
    /** POST 销售履约历史（按酒店汇总） */
    history: '/sales/history',
  },
  ops: {
    /** POST 运营履约历史（按酒店汇总） */
    history: '/ops/history',
  },
  basedata: {
    /** POST 经销商（公司）查询 */
    distributors: '/distributors',
    /** POST 经销商户头查询 */
    branches: '/branches',
    /** POST 酒店（客户）查询 */
    customers: '/customers',
  },
  /** POST 外部通知回调（一般由服务端调用） */
  notify: '/notify',
} as const
