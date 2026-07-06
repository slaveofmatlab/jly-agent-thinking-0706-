/** 登录请求 */
export interface LoginRequest {
  UserName: string
  Password: string
}

/** 登录响应 / 用户信息基础字段 */
export interface AuthUser {
  Id: number
  UserName: string
  Name: string
  CompanyId: number
  CompanyCode: string
  Role: string
}

/** 登录响应 */
export interface LoginResponse extends AuthUser {
  AccessToken: string
}

/** 获取用户信息响应 */
export interface UserInfoResponse extends AuthUser {
  RoleNames: string
  BranchId: number
  BranchName: string
}

/** 缺货单详情 */
export interface TodoDetail {
  Id: number
  SedoId: number
  SedoBillNo: string
  SedoDate: string
  OrderId: number
  OrderBillNo: string
  CompanyId: number
  CompanyCode: string
  BranchId: number
  BranchName: string
  CustId: number
  CustCode: string
  CustName: string
  BillDate: string
  CreateTime: string
  ArrivalDate: string
  Remark: string
  RefBillNo: string
  SourceSysType: string
  SourceSysTypeName: string
  DetailID: number
  SNo: number
  ItemType: string
  ItemTypeName: string
  ProdId: number
  ProdCode: string
  ProdName: string
  ProdSpecName: string
  ProdSapCode: string
  ProdSimpleName: string
  ProdBrandName: string
  ProdLineId: number
  ProdLineName: string
  ProdBreedName: string
  Price: number
  NoTaxPrice: number
  NoTaxAmount: number
  Amount: number
  DiscountRate: number
  DiscountAmount: number
  PayableAmount: number
  GiveAmount: number
  LastPrice: number
  MinUnitPrice: number
  PurchasePrice: number | null
  PriceType: string
  PriceCode: string
  UnitId: number
  UnitName: string
  Quantity: number
  TaxRateId: number
  TaxRate: number
  GrossRate: number
  Gross: number
  State: string
  ApprovalId?: number | null
}

/** 可用供应商 */
export interface TodoSupplier {
  Id: number
  DetailId: number
  SettingDimension: number
  CompanyId: number
  CityName: string
  ProductId: number
  ProductCode: string
  ProductName: string
  ProductCategoryLv1Id: number
  ProductCategoryLv1Name: string
  ProductCategoryLv2Id: number
  ProductCategoryLv2Name: string
  ProductCategoryLv3Id: number
  ProductCategoryLv3Name: string
  ProductCategoryLv4Id: number
  ProductCategoryLv4Name: string
  BrandId: number
  BrandName: string
  UnitId: number
  UnitName: string
  BuyerId: number
  BuyerName: string
  SupplierId: number
  SupplierCode: string
  SapCode: string
  SupplierName: string
  IsExistingSupplier: boolean
  LeadTimeDays: number
  MoqQty: number
  MoqAmount: number
  IsRegularStock: boolean
  Priority: number
  RelationStatus: number
  SupplierStatus: number
}

/** 待处理任务项 */
export interface TodoItem {
  ProdName: string
  ProdId: number
  UnitName: string
  PoCount: number
  TotalQuantity: number
  FirstArrivalDate: string
  Details: TodoDetail[]
  Suppliers: TodoSupplier[]
}

/** 创建采购订单明细 */
export interface CreateOrderDetailItem {
  SedoId: string
  DetailID: string
  SedoBillNo?: string
  SNo: number
  ProdId: string
  ProdName?: string
  ProdCode?: string
  UnitId?: number
  UnitName?: string
  Quantity: number
  Price: number
  Amount: number
  CustomerId?: string
  CustomerName?: string
  DeliveryAddress?: string
  ArrivalDate?: string
  GetGoodsDate?: string
}

/** 创建采购订单请求 */
export interface CreateOrderRequest {
  BranchId: string
  SupplierId: string
  SupplierName: string
  DeliveryDate: string
  Remark?: string
  /** 采购单价（元） */
  Price: number
  TotalQuantity: number
  DeliveryMethod: 'warehouse' | 'direct'
  FulfillmentMode: 'urgent' | 'defer'
  DetailIds: string[]
  Details: CreateOrderDetailItem[]
  /** 驳回 OA 重新提交时传入原审批计划 Id */
  SourceId?: string
}

/** 创建采购订单响应 */
export interface CreateOrderResponse {
  BillNo: string
  CompanyId: number
  BuyerId: number
  BranchId: number
  SupplierId: number
  SupplierName: string
  DeliveryDate: string
  Remark: string
  Price: number
  DeliveryMethod: string
  FulfillmentMode: string
  DetailIds: number[]
  FirstArrivalDate: string
  PoCount: number
  TotalQuantity: number
  TotalAmount: number
  State: string
  DoBillDate: string
  CreateTime: string
}

/** OA 列表查询参数（/api/buyer/oa?startDate=&endDate=） */
export interface BuyerOaSearchParams {
  startDate?: string
  endDate?: string
}

/** OA 审批进度项（/api/buyer/oa） */
export interface BuyerOaProgressItem {
  Id: number
  BillNo: string
  CompanyId: number
  BranchId: number
  SupplierId: string
  SupplierName: string
  BuyerId: number
  DeliveryDate: string
  Remark: string | null
  Price: number | string
  FirstArrivalDate: string
  PoCount: number
  TotalQuantity: number | string
  DeliveryMethod: string
  FulfillmentMode: string
  Status: string
  CreateTime: string
  details: TodoDetail[]
}

/** 履约历史查询参数（需求表：DistributorId / BranchIds / CatId / StartCreateDate / EndCreateDate） */
export interface HistorySearchParams {
  StartCreateDate?: string
  EndCreateDate?: string
  /** 品类 ID（采购历史） */
  CatId?: number
  /** 经销商（公司）ID；选「全部主体」时传此字段，服务端展开为全部户头 BranchIds */
  DistributorId?: string
  /** 户头 ID 列表；选具体户头时传 [户头Id]；全国时不传 */
  BranchIds?: string[]
}

/** 经销商查询 */
export interface DistributorSearchRequest {
  Keyword?: string
}

/** 经销商 */
export interface DistributorItem {
  Id: string
  Name: string
  ShortName: string
  Code: string
  CompanyId: string
}

/** 户头查询 */
export interface BranchSearchRequest {
  DistributorId?: string
}

/** 经销商户头 */
export interface BranchItem {
  Id: string
  Name: string
  ShortName: string
}

/** 酒店（客户）查询 */
export interface CustomerSearchRequest {
  BranchId?: string
  SaleEmployeeId?: number
}

/** 酒店（客户） */
export interface CustomerItem {
  Id: string
  Name: string
  ShortName: string
}

/** 品类查询 */
export interface CategoryLookupRequest {
  Hierarchy?: number
  IsValid?: boolean
}

/** 采购品类 */
export interface CategoryItem {
  Id: number
  Name: string
  ParentId: number
  Hierarchy: number
  IsValid: boolean
}

/** 供应商查询 */
export interface SupplierSearchRequest {
  ProductIds: number[]
  BuyerId?: number
}

/** 供应商（与 TodoSupplier 字段对齐，来自 supplyrelation 查询） */
export interface SupplierItem {
  Id: number | string
  DetailId?: number | string
  ProductId: number | string
  ProductCode?: string
  ProductName?: string
  SupplierId: number | string
  SupplierCode?: string
  SupplierName?: string
  CityName?: string
  MoqQty?: number
  MoqAmount?: number
  Priority?: number
  UnitId?: number | string
  UnitName?: string
  BuyerId?: number | string
  BuyerName?: string
  LeadTimeDays?: number
  IsExistingSupplier?: boolean
  IsRegularStock?: boolean
}

/** 供应商查询响应 */
export interface SupplierSearchResponse {
  items: SupplierItem[]
  grouped: Record<string, SupplierItem[]>
  totalCount: number
}

/** 按品项推荐供应商请求 */
export interface SupplierByProductRequest {
  ProductId: number
  ExpectedDeliveryDate: string
  PurchasePrice: number
  Quantity: number
}

/** 按品项推荐供应商响应 */
export interface SupplierByProductResponse {
  recommended: SupplierItem | null
  matched: SupplierItem[]
  all: SupplierItem[]
}

/** 关键词搜索供应商项（/api/buyer/suppliers/byKeyword） */
export interface SupplierKeywordItem {
  SupplierId: number | string
  SupplierName?: string
  SupplierCode?: string
  CityName?: string
  Id?: number | string
  Name?: string
  Code?: string
}

/** 采购历史 PO 明细 */
export interface BuyerHistoryPo {
  poNo: string
  deliveryDate: string
  qty: number
  signed?: boolean
  kind?: string
  supplierName?: string
}

/** 采购历史酒店分组 */
export interface BuyerHistoryHotel {
  hotelName: string
  customerId?: string
  city?: string
  qty: number
  pos: BuyerHistoryPo[]
}

/** 采购历史 SKU 汇总 */
export interface BuyerHistorySku {
  sku: string
  productName: string
  spec?: string
  unit: string
  totalQty: number
  poCount: number
  hotelCount: number
  hotels: BuyerHistoryHotel[]
}

/** 销售今日缺货行 */
export interface SalesTodayLine {
  lineId: string
  /** 关联 PO / 出库单号 */
  poNo: string
  sku: string
  productName: string
  spec: string
  gap: number
  unit: string
  quantity: number
  requiredDeliveryDate: string
  fulfillmentMethod: 'satisfied' | 'direct_ship' | 'pending'
  eta: string
  status: 'completed' | 'await_procurement'
}

/** 销售今日缺货（按酒店） */
export interface SalesTodayHotel {
  hotelName: string
  deliveryAddress: string
  lineCount: number
  shortageCount: number
  items: SalesTodayLine[]
}

/** 销售/运营历史 PO 明细 */
export interface RoleHistoryPo {
  poNo: string
  deliveryDate: string
  qty: number
  prodName: string
  unit: string
  sku?: string
  spec?: string
  signed?: boolean
  kind?: 'direct' | 'replenish' | 'urgent' | 'defer'
  supplierName?: string
}

/** 销售履约历史（按酒店） */
export interface SalesHistoryHotel {
  hotelName: string
  customerId?: string
  deliveryAddress: string
  city?: string
  totalQty: number
  signedQty: number
  pos: RoleHistoryPo[]
}

/** 运营履约历史（按酒店） */
export interface OpsHistoryHotel {
  hotelName: string
  customerId?: string
  deliveryAddress: string
  city?: string
  totalQty: number
  signedQty?: number
  skuCount: number
  pos: RoleHistoryPo[]
}

/** 外部通知请求 */
export interface NotifyRequest {
  type: 'oa_approved' | 'oa_rejected' | 'split_order' | string
  payload: Record<string, unknown>
}

/** 外部通知响应 */
export interface NotifyResponse {
  success: boolean
  message?: string
}

/** 接口错误体（500 等） */
export interface ApiErrorBody {
  success?: boolean
  error?: string
}
