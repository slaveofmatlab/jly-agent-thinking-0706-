import { fastCache, slowCache } from "../redis/cache";
import { log , AuthError } from "../utils/util";
import {
  UserInfo, LoginResponse,
  EmployeeQueryDto, EmployeeLookUpDto,
  SedoDetailSearchRequest, SedoDetailSearchResponse,
  SupplyRelationSearchRequest, SupplyRelationSearchResponse,
  CreatePurchaseOrderRequest, CreatePurchaseOrderResponse,
  DistributorSearchRequest, DistributorDto,
  BranchSearchRequest, BranchDto,
  CustomerGroupSearchRequest, CustomerGroupDto,
  ProductCategoryLookupRequest, ProductCategoryDto,
  PurchaseOrderSearchRequest, PurchaseOrderDto,
  SplitSedoOrderRequest,
  SimpleSupplierDto,
  SupplierSearchRequest, SupplierSearchResponse,
} from "./plus-types";

export class DmsPlusService {
  tokenPlus: string;
  dmsPlusUrl: string;

  constructor(tokenPlus: string) {
    this.tokenPlus = tokenPlus;
    this.dmsPlusUrl = process.env.DMSPLUS_URL || 'https://dms-plus-api-uat.wilmar.cn';
  }

  private async request(method: string, path: string, body?: unknown) {
    const url = this.dmsPlusUrl + path;
    log('DMS-PLUS:', method, url, "\n" , JSON.stringify(body));

    // return ;
    const res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.tokenPlus}`,
      },
      body: body ? JSON.stringify(body) : undefined,
    })

    log('DMS-PLUS Resp:', res.status, res.statusText);
    
    if(res.status === 401) throw new AuthError('DMS-PLUS API error: 用户认证已失效');

    if (!res.ok) throw new Error(`DMS-PLUS API error: ${method} ${path}: ${res.status} ${res.statusText}`);

    return await res.json()
  }

  // ────────── 认证 ──────────
  async login(UserName: string, Password: string): Promise<LoginResponse> {
    const url = this.dmsPlusUrl + '/api/sso/identity/account/login';
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ UserName, Password }),
    })
    return await res.json() as LoginResponse;
  }

  // ────────── 用户信息 ──────────
  async getUserIndirect(): Promise<UserInfo> {
    let profile = await this.request('GET', '/api/sso/identity/profile');
    let roles = profile ? await this.request('GET', `/api/sso/identity/users/${profile.Id}`) : null;
    let RoleNames = (roles?.Roles?.map((v: any) => v.Name) || []).join(',');
    return {  ...roles, RoleNames  , ...profile};
  }
  async getUser(): Promise<UserInfo> {
    return await slowCache.getCacheMethod('cache:user', undefined, this.getUserIndirect.bind(this))(this.tokenPlus);
  }

  // ────────── 接口一：职员查询 ──────────
  async lookupEmployees(query: EmployeeQueryDto): Promise<EmployeeLookUpDto[]> {
    const data = await this.request('POST', '/api/basedata/employees/lookup', query);
    return Array.isArray(data) ? data : data?.Items ?? data?.result ?? [];
  }

  // ────────── 接口八：查询出库单明细 ──────────
  async searchSedoDetailFields(query: SedoDetailSearchRequest): Promise<SedoDetailSearchResponse> {
    const pageSize = query.PageSize ?? 99999;
    const pageNum = query.PageNum ?? 1;
    const data = await this.request('POST', `/api/analysis/sedotable/detail/fieldsearch?pageSize=${pageSize}&pageNum=${pageNum}`, query);
    const Items = data?.Items ?? data?.result ?? data ?? [];
    const totalCount = data?.totalCount ?? data?.total ?? (Array.isArray(Items) ? Items.length : 0);
    return { Items: Array.isArray(Items) ? Items : [], totalCount };
  }

  async searchSedoDetail(query: SedoDetailSearchRequest): Promise<SedoDetailSearchResponse> {
    const pageSize = query.PageSize ?? 99999;
    const pageNum = query.PageNum ?? 1;
    const data = await this.request('POST', `/api/analysis/sedotable/detail/search?pageSize=${pageSize}&pageNum=${pageNum}`, query);
    const Items = data?.Items ?? data?.result ?? data ?? [];
    const totalCount = data?.totalCount ?? data?.total ?? (Array.isArray(Items) ? Items.length : 0);
    return { Items: Array.isArray(Items) ? Items : [], totalCount };
  }

  // 接口6 
  async searchAllSuppliers(body?: unknown) : Promise<{Items: SimpleSupplierDto[]}> {
    return await  this.request("POST" , '/rsm/api/rsmbasedata/rsmsupplier/search' , body);
  }

  // ────────── 接口十五：供应商关键词查询 ──────────
  async searchSuppliersByKeyword(query: SupplierSearchRequest): Promise<SupplierSearchResponse> {
    const pageSize = query.PageSize ?? 99999;
    const pageNum = query.PageNum ?? 1;
    const data = await this.request('POST', `/rsm/api/rsmbasedata/rsmsupplier/search?pageSize=${pageSize}&pageNum=${pageNum}`, query);
    const Items = data?.Items ?? data?.result ?? data ?? [];
    const totalCount = data?.totalCount ?? data?.total ?? (Array.isArray(Items) ? Items.length : 0);
    return { Items: Array.isArray(Items) ? Items : [], totalCount };
  }

  // ────────── 接口六 / 需求6：供应商信息查询 ──────────
  async searchSuppliersIndirect(query?: SupplyRelationSearchRequest): Promise<SupplyRelationSearchResponse> {
    const pageSize = query?.PageSize ?? 99999;
    const pageNum = query?.PageNum ?? 1;
    const data = await this.request('POST', `/api/purchase/supplyrelation/_search?pageSize=${pageSize}&pageNum=${pageNum}`, query);
    const Items = data?.Items ?? data?.result ?? data ?? [];
    const totalCount = data?.totalCount ?? data?.total ?? (Array.isArray(Items) ? Items.length : 0);
    return { Items: Array.isArray(Items) ? Items : [], totalCount };
  }


  async searchSuppliers(query: SupplyRelationSearchRequest): Promise<SupplyRelationSearchResponse> {
    return await fastCache.getCacheMethod('cache:supplier', undefined, this.searchSuppliersIndirect.bind(this)) (query);
  }


  // ────────── 接口七：采购订单创建 ──────────
  async createPurchaseOrder(order: CreatePurchaseOrderRequest): Promise<CreatePurchaseOrderResponse> {
    return await this.request('POST', '/rsm/api/rsmpurchase/order/stockout-agent/create', order) as CreatePurchaseOrderResponse;
  }

  // ────────── 接口十一：经销商公司查询 ──────────
  async searchDistributors(query: DistributorSearchRequest): Promise<DistributorDto[]> {
    const pageSize = query.PageSize ?? 99999;
    const pageNum = query.PageNum ?? 1;
    const data = await this.request('POST', `/api/basedata/distributor/_search?pageSize=${pageSize}&pageNum=${pageNum}`, query);
    return data?.Items ?? data?.result ?? data ?? [];
  }

  // ────────── 接口十二：经销商户头查询 ──────────
  async searchBranches(query: BranchSearchRequest): Promise<BranchDto[]> {
    const pageSize = query.PageSize ?? 99999;
    const pageNum = query.PageNum ?? 1;
    const data = await this.request('POST', `/api/basedata/branch/_search?pageSize=${pageSize}&pageNum=${pageNum}`, query);
    return data?.Items ?? data?.result ?? data ?? [];
  }

  // ────────── 酒店（客户信息）查询 ──────────
  async searchCustomers(query: CustomerGroupSearchRequest): Promise<CustomerGroupDto[]> {
    const pageSize = query.PageSize ?? 99999;
    const pageNum = query.PageNum ?? 1;
    const data = await this.request('POST', `/rsm/api/rsmbasedata/rsmcustomer/search?pageSize=${pageSize}&pageNum=${pageNum}`, query);
    return data?.Items ?? data?.result ?? data ?? [];
  }

  // ────────── 接口三：品类清单查询 ──────────
  async lookupProductCategories(query: ProductCategoryLookupRequest): Promise<ProductCategoryDto[]> {
    const data = await this.request('POST', '/rsm/api/rsmbasedata/rsmproductcategory/lookup', query);
    return data?.Items ?? data?.result ?? data ?? [];
  }

  // ────────── 接口九：采购订单查询 ──────────
  async searchPurchaseOrders(query: PurchaseOrderSearchRequest): Promise<PurchaseOrderDto[]> {
    const pageSize = query.PageSize ?? 99999;
    const pageNum = query.PageNum ?? 1;
    const data = await this.request('POST', `/rsm/api/rsmpurchase/order/search?pageSize=${pageSize}&pageNum=${pageNum}`, query);
    return data?.Items ?? data?.result ?? data ?? [];
  }

  // ────────── 接口十三：出库单拆单 ──────────
  async splitSedoOrder(request: SplitSedoOrderRequest): Promise<any> {
    return await this.request('POST', '/rsm/api/rsmsale/rsmsedo/detail/split', request);
  }

  // ────────── 接口十四：批量拆单 ──────────
   async batchSplitSedoOrders(items: any): Promise<any> {
    return await this.request('POST', '/rsm/api/rsmsale/rsmsedo/detail/batch-split', {items});
  }
}
