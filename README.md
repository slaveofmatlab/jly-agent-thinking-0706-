# 金龙鱼缺货履约 Agent 工作台

移动端 Web 演示：以**当日缺货待转单**为数据底表，支持运营 / 销售 / 采购三角色并行履约。页面采用 **React Router** 路由跳转，浏览器返回键按历史记录回退。UI 为 **橙色主题传统 SaaS**（暖色画布、白卡片、品牌橙 CTA/选中态），见 [`design.md`](design.md)。

## 快速开始

```bash
npm install
npm run dev
```

浏览器打开 `http://127.0.0.1:5173`（移动端调试可用 `npm run dev:mobile`）。

### 环境变量

开发环境配置见 [`.env.development`](.env.development)：

| 变量 | 说明 | 默认值 |
|------|------|--------|
| `VITE_API_BASE_URL` | API 请求基础路径 | `/api` |
| `VITE_API_PROXY_TARGET` | 开发代理目标后端地址 | `http://127.0.0.1:5000` |

开发模式下，Vite 会将 `/api` 请求代理到 `VITE_API_PROXY_TARGET`，无需额外配置 CORS。生产部署时可通过环境变量覆盖 `VITE_API_BASE_URL` 指向实际后端网关。

## 目录结构

```
src/
├── App.tsx                 # 应用入口，挂载 BrowserRouter
├── main.tsx
├── index.css               # 全局样式入口
│
├── pages/                  # 路由页面（与 URL 一一对应）
│   ├── WorkbenchLayout.tsx # 工作台布局：初始化数据 + Modal 壳层
│   ├── RolePickPage.tsx    # /workbench/role-pick  角色选择
│   ├── AgentHomePage.tsx   # /workbench/:role       智能助手首页
│   ├── TaskListPage.tsx    # /workbench/:role/tasks   任务清单
│   ├── KpiDetailPage.tsx   # /workbench/:role/kpi/:kind  KPI 明细
│   ├── ProcurementSkuPage.tsx  # /workbench/:role/sku/:sku  采购 SKU 处理
│   └── index.ts            # 页面统一导出
│
├── routes/                 # 路由配置与导航工具
│   ├── AppRoutes.tsx       # Route 定义
│   ├── paths.ts            # 路径常量与 URL 参数解析
│   ├── useWorkbenchNavigation.ts  # navigate 封装（打开 SKU、KPI、返回等）
│   └── useSyncRoleFromRoute.ts    # URL 角色 ↔ store 同步
│
├── components/             # 可复用 UI 组件
│   ├── erp/
│   │   ├── ErpBackground.tsx   # ERP 背景（可选挂载）
│   │   └── AgentFab.tsx        # 右下角 AI 浮动入口
│   └── workbench/
│       ├── WorkbenchModal.tsx  # 全屏 Modal 容器
│       ├── WorkbenchShell.tsx  # Shell + Outlet 包装
│       ├── WorkbenchContent.tsx
│       ├── shared/             # 跨模块通用组件
│       │   ├── AgentComposer.tsx
│       │   ├── ChatMessageRow.tsx
│       │   ├── StreamingText.tsx
│       │   └── ...
│       ├── pipeline/           # PC 端 Pipeline 对话（遗留）
│       └── mobile/             # 移动端业务组件
│           ├── layout/         # 布局壳层
│           │   ├── MobileWorkbenchShell.tsx
│           │   └── MobileWorkbenchContent.tsx
│           ├── chat/           # 对话线程、输入、快捷操作
│           │   ├── MobileAgentThread.tsx
│           │   ├── MobileAgentComposer.tsx
│           │   ├── MobileQuickActions.tsx
│           │   └── ...
│           ├── procurement/    # 采购卡片、PO 行、OA 浮层
│           ├── sales/          # 销售 / 酒店数据面板
│           ├── fulfillment/    # 缺货品履约数据面板
│           ├── kpi/            # KPI 条、明细 Body、Sheet
│           └── sheets/         # 任务清单 / 大盘等底部弹层
│
├── api/                    # HTTP 请求封装（axios）
│   ├── request.ts          # 实例、拦截器、统一错误处理
│   ├── auth.ts             # 认证接口（登录、用户信息）
│   ├── buyer.ts            # 采购接口（待办、OA、创建订单）
│   └── index.ts            # 统一导出
│
├── store/
│   └── shortageStore.ts    # Zustand 全局状态（订单、角色、会话等）
│
├── types/
│   ├── shortage.ts         # 缺货、履约、角色等领域类型
│   └── api.ts              # 后端接口请求/响应类型
│
├── utils/                  # 业务逻辑与数据聚合
│   ├── authStorage.ts      # AccessToken 本地存储
│   ├── shortageAggregations.ts
│   ├── mobileAgentDialogue.ts
│   ├── mobileAgentSummary.ts
│   └── ...
│
├── mocks/                  # 演示用 Mock 数据
├── constants/              # 标签文案、预览常量等
├── hooks/
│   └── useIsMobile.ts
└── styles/
    ├── tokens.css
    └── mobile.css
```

### 路由一览

| 路径 | 页面组件 | 说明 |
|------|----------|------|
| `/workbench/role-pick` | `RolePickPage` | 选择运营 / 销售 / 采购 |
| `/workbench/:role` | `AgentHomePage` | 助手对话首页（`ops` / `sales` / `procurement`） |
| `/workbench/:role/tasks` | `TaskListPage` | 任务清单 |
| `/workbench/:role/kpi/:kind` | `KpiDetailPage` | KPI 明细（`shortage` / `submitted` / `logistics`） |
| `/workbench/:role/sku/:sku` | `ProcurementSkuPage` | 采购 SKU 处理页 |
| `/workbench/:role/sku/:sku/details` | `ProcurementSkuPage` | 同上，酒店 PO 明细子视图 |

### 分层约定

- **`pages/`**：只放路由入口页面，负责组合组件、读取路由参数、触发导航。
- **`components/`**：可复用的展示与交互模块，不直接绑定路由。
- **`routes/`**：路由表、路径工具、导航 Hook。
- **`api/`**：HTTP 请求层，页面和 store 通过此处调用后端接口。
- **`store/` + `utils/`**：状态与业务逻辑，页面和组件均可调用。

## API 请求

基于 **axios** 封装，接口定义对齐 [`api-documentation.md`](../api-documentation.md)（项目上级目录）。

### 已封装接口

| 模块 | 函数 | 方法 | 路径 |
|------|------|------|------|
| 认证 | `login` | POST | `/api/auth/login` |
| 认证 | `getUserInfo` | POST | `/api/auth` |
| 采购 | `getBuyerTodo` | GET | `/api/buyer/todo` |
| 采购 | `getBuyerOa` | GET | `/api/buyer/oa` |
| 采购 | `createBuyerOrder` | POST | `/api/buyer/oa/createOrder` |

### 使用示例

```typescript
import {
  login,
  getBuyerTodo,
  ApiRequestError,
  setUnauthorizedHandler,
} from './api'

// 401 时跳转登录（可选，由应用层注册）
setUnauthorizedHandler(() => {
  window.location.href = '/login'
})

try {
  await login({ UserName: 'zhangsan', Password: 'password123' })
  const todos = await getBuyerTodo()
} catch (err) {
  if (err instanceof ApiRequestError) {
    console.error(err.message, err.status)
  }
}
```

### 请求层行为

- **Token 注入**：除登录外，请求拦截器自动附加 `Authorization: Bearer <Token>`（Token 存于 `localStorage`）。
- **响应解包**：拦截器直接返回 `response.data`，调用方无需再取 `.data`。
- **错误处理**：统一抛出 `ApiRequestError`，兼容字符串（401）与 `{ error: string }`（500）两种错误体。
- **未授权回调**：401 时自动清除 Token，并触发 `setUnauthorizedHandler` 注册的回调。

> 当前演示流程仍使用 `mocks/` 本地数据；接入真实后端时，在 store 或页面中替换为 `api/` 模块调用即可。

## 界面结构

- **顶部**：角色切换（运营 / 销售 / 采购）
- **履约 Pipeline**（四阶段，全员可见，统计按 **SKU 去重**）：
  1. 运营创建待履约任务并提供履约建议
  2. 销售确认产品履约方式（直发 / 正常补货 / 延期 / 当期到货 / 产品平替）
  3. 采购完成缺货产品采买（仅「当期到货」SKU）
  4. 完成履约任务（客户签收）
- **KPI 面板**：预计履约数量、实际履约数量、签收进度
- **任务中心**：按当前角色展示待办；点击 Pipeline「待完成」数字可筛选任务

## 演示流程

1. 进入 `/workbench/role-pick` 选择角色 → 加载今日缺货 mock 数据
2. **运营**：查看缺货品履约数据面板，推动各环节进度
3. **销售**：按酒店数据总览确认履约方式
4. **采购**：在 SKU 卡片列表中进入处理页，填写采购信息并提交 OA
5. 形成出库单或采购确认后 **预计履约数量** 增加；**模拟签收**（定时）后 **实际履约数量** 更新

## 技术栈

- Vite + React 18 + TypeScript
- React Router 7（页面路由与浏览器返回）
- Tailwind CSS
- Zustand（`shortageStore`）
- Axios（HTTP 请求封装）

## 构建与部署

```bash
npm run build
npm run preview
```

### Docker

```bash
npm run docker:build   # 构建镜像
npm run docker:run     # 启动容器（端口 8080）
npm run docker:up      # 构建并启动
npm run docker:stop    # 停止容器
```
