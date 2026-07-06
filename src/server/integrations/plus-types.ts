// ── 登录响应 ──
export type LoginResponse = {
  AccessToken: string;
  IdentityToken: null | string;
  TokenType: string;
  RefreshToken: string;
  ErrorDescription: null | string;
  ExpiresIn: number;
  UserId: string;
  IsEnableMall: boolean;
  IsUsePlatform: boolean;
  IsProvincial: boolean;
  MdpToken: null | string;
  PrivacyAgreementList: null | unknown[];
  UserKey: null | string;
  PhoneNumber: string;
  IsFirstLogin: string;
  CacheKey: string;
}

// ── 职员查询 ──
export type EmployeeLookUpDto = {
  Id: string;
  Code: string;
  Name: string;
  DeptName: string;
  DistributorName: string;
  IsValid: boolean;
}

export type EmployeeQueryDto = {
  IsValid: boolean;
  TypeList?: number[];
  CompanyId?: string;
  BranchId?: string;
  BranchIds?: string[];
  Keyword?: string;
  Name?: string;
  Code?: string;
  Ids?: string[];
}

// ── 角色 / 用户 ──
export type RoleDto = {
  Id: string;
  Name: string;
}

export type UserInfo = {
  Id: string;
  UserName: string;
  Email: string;
  Name: string;
  Surname: string | null;
  PhoneNumber: string;
  CompanyId: string;
  CompanyName: string;
  IsAdmin: boolean;
  BelongType: number;
  EmployeeId: string;
  EmployeeName: string | null;
  EmployeeCode: string | null;
  EmployeeRemark: string | null;
  DepartmentId: string;
  DepartmentName: string | null;
  OrgDistributorId: string;
  OrgDistributorName: string | null;
  OrgId: string;
  OrgName: string | null;
  SubsidiaryId: string;
  SubsidiaryName: string | null;
  IsDefaultPassword: boolean;
  IsNeedModifyPassword: boolean;
  EmployeeType: number;
  EmployeeBelongType: number;
  IsEnableDomainLogin: boolean;
  EmployeeTypeList: null;
  AppCustTypeList: null;
  DefaultBranchId: string;
  DefaultBranchName: string;
  IsMvpBranch: boolean;
  IsEnableMall: boolean;
  IsManageCoach: boolean;
  IsUsePlatform: boolean;
  UsableSystems: number[];
  PlatformType: null;
  IsSales: boolean;
  IsLogistics: boolean;
  CompassDefaultPage: number;
  IsSFAActivityDisable: boolean;
  DomainName: string;
  RoleNames: string;
  Roles: RoleDto[];
}

// ── 出库单明细查询 ──
export interface SedoDetailSearchRequest {
  IsOutOfStock: boolean;
  BillTypeIds: number[];
  BillStatuss: number[];
  CreateBeginTime?: string;
  CreateEndTime?: string;
  StartCreateDate?: string;
  EndCreateDate?: string;
  DistributorId?: string;
  BranchIds?: string[];
  CatId?: string ;
  PageSize?: number;
  PageNum?: number;
  Fields?: string;
  IsStockoutSplit?: boolean;
}

export interface SedoDetailDto {
  Id: string;
  SedoId: string;
  SedoBillNo: string;
  SedoDate: string;
  OrderId: string;
  OrderBillNo: string;
  CompanyId: string;
  CompanyCode: string;
  BranchId: string;
  BranchName: string;
  CustId: string;
  CustCode: string;
  CustName: string;
  BillDate: string;
  CreateTime: string;
  ArrivalDate: string;
  Remark: string;
  RefBillNo: string;
  SourceSysType: string;
  SourceSysTypeName: string;
  DetailID: string;
  SNo: number;
  ItemType: string;
  ItemTypeName: string;
  ProdId: string;
  ProdCode: string;
  ProdName: string;
  ProdSpecName: string;
  ProdSapCode: string;
  ProdSimpleName: string;
  ProdBrandName: string;
  ProdLineId: string;
  ProdLineName: string;
  ProdBreedName: string;
  Price: number;
  NoTaxPrice: number;
  NoTaxAmount: number;
  Amount: number;
  DiscountRate: number;
  DiscountAmount: number;
  PayableAmount: number;
  GiveAmount: number;
  LastPrice: number;
  MinUnitPrice: number;
  PurchasePrice: number | null;
  PriceType: string;
  PriceCode: string;
  UnitId: string;
  UnitName: string;
  Quantity: number;
  TaxRateId: string;
  TaxRate: number;
  GrossRate: number;
  Gross: number;
  State: string;
  ApprovalId: string | null;
}

export interface SedoDetailSearchResponse {
  Items: SedoDetailDto[];
  totalCount: number;
}

// ── 供应商查询 ──
export interface SupplyRelationSearchRequest {
  BuyerId?: string;
  ProductIds: string[];
  RelationStatus?: number;
  PageSize?: number;
  PageNum?: number;
}

export interface SupplyRelationDto {
  Id: string;
  DetailId: string;
  SettingDimension: number;
  CompanyId: string;
  CityName: string;
  ProductId: string;
  ProductCode: string;
  ProductName: string;
  ProductCategoryLv1Id: string;
  ProductCategoryLv1Name: string;
  ProductCategoryLv2Id: string;
  ProductCategoryLv2Name: string;
  ProductCategoryLv3Id: string;
  ProductCategoryLv3Name: string;
  ProductCategoryLv4Id: string;
  ProductCategoryLv4Name: string;
  BrandId: string;
  BrandName: string;
  UnitId: string;
  UnitName: string;
  BuyerId: string;
  BuyerName: string;
  SupplierId: string;
  SupplierCode: string;
  SapCode: string;
  SupplierName: string;
  IsExistingSupplier: boolean;
  LeadTimeDays: number;
  MoqQty: number;
  MoqAmount: number;
  IsRegularStock: boolean;
  Priority: number;
  RelationStatus: number;
  SupplierStatus: number;
}

export interface SupplyRelationSearchResponse {
  Items: SupplyRelationDto[];
  totalCount: number;
}

// ── 采购订单创建 ──
export interface RsmPurchaseOrderDetailExtDto {
  AssistMode: string;
  SNo: number;
  ProductId: string;
  ProductName?: string;
  UnitId: string;
  Quantity: number;
  Price: number;
  GetGoodsDate: string;
}

export interface CreatePurchaseOrderRequest {
  AssistMode: string;
  BranchId: string;
  SupplierId: string;
  EmployeeId: string;
  DoBillDate: string;
  DeliveryDate: string;
  Remark?: string;
  /** 驳回 OA 重新提交时传入原审批计划 Id */
  SourceId?: string;
  RsmPurchaseOrderDetailExtDtos: RsmPurchaseOrderDetailExtDto[];
}

export interface CreatePurchaseOrderResponse {
  IsSuccess?: boolean;
  BillNo: string;
  OrderId: string;
  Message: string;
}

// ── 经销商公司查询 ──
export interface DistributorSearchRequest {
  PageSize?: number;
  PageNum?: number;
  Keyword?: string;
}

export interface DistributorDto {
  Id: string;
  Name: string;
  ShortName: string;
  Code: string;
  CompanyId: string;
}

// ── 经销商户头查询 ──
export interface BranchSearchRequest {
  DistributorId?: string;
  PageSize?: number;
  PageNum?: number;
}

export interface BranchDto {
  Id: string;
  Name: string;
  ShortName: string;
}

// ── 客户/酒店查询 ──
export interface CustomerGroupSearchRequest {
  BranchId?: string;
  SaleEmployeeId?: string;
  IsValid?: boolean;
  IsGetSap?: boolean;
  PageSize?: number;
  PageNum?: number;
}

export interface CustomerGroupDto {
  Id: string;
  Name: string;
}

// ── 品类查询 ──
export interface ProductCategoryLookupRequest {
  Hierarchy?: number;
  IsValid?: boolean;
}

export interface ProductCategoryDto {
  Id: string;
  Name: string;
  ParentId: string;
  Hierarchy: number;
  IsValid: boolean;
}

// ── 采购订单查询 ──
export interface PurchaseOrderSearchRequest {
  BillNo?: string;
  SupplierId?: string;
  BuyerId?: string;
  Status?: string;
  PageSize?: number;
  PageNum?: number;
}

export interface PurchaseOrderDto {
  Id: string;
  BillNo: string;
  SupplierId: string;
  SupplierName: string;
  BuyerId: string;
  BuyerName: string;
  BranchId: string;
  BranchName: string;
  DoBillDate: string;
  DeliveryDate: string;
  Remark: string;
  State: string;
  TotalQuantity: number;
  TotalAmount: number;
  CreateTime: string;
}

// ── 出库单拆单 ──
export interface SplitSedoOrderRequest {
  sedoId: string;
  sedoDetailIds: string[];
}

// ── 供应商关键词查询 ──
export interface SupplierSearchRequest {
  Keyword?: string;
  PageSize?: number;
  PageNum?: number;
}

export interface SupplierSearchDto {
  SupplierId: string;
  SupplierCode: string;
  SupplierName: string;
}

export interface SupplierSearchResponse {
  Items: SupplierSearchDto[];
  totalCount: number;
}


export interface SimpleSupplierDto {
  Id: string;
  Name: string;
  Code: string;
  CompanyId: string;
  Address?: string;
  Remark?: string;
}
