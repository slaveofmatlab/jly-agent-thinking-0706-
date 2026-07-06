import { getDmsPlusService, getTokenPlusFromRequest } from "@/server/utils/util";
import { normalizeCustomerItem } from "@/server/utils/normalizeBasedata";
import {getUserInfoFromRequest, isSalesman} from "../../../server/utils/util";

/**
 * POST /api/customers
 * 需求表：酒店(客户信息)查询/运营
 * 请求参数: { BranchId?: string, SaleEmployeeId?: string }
 * 调用 DMS-PLUS POST /rsm/api/rsmbasedata/rsmcustomer/search
 * 返回: [{ Id, Name }]（Id 为字符串）
 */
export async function POST(request: Request) {
  try {
    const tokenPlus = getTokenPlusFromRequest(request);
    if (!tokenPlus) return new Response(JSON.stringify({ error: "未授权" }), { status: 401 });

    const user = await getUserInfoFromRequest(request);
    const SaleEmployeeId = isSalesman(user) ? user.EmployeeId : undefined ;

    const service = getDmsPlusService(request);
    const body = await request.json().catch(() => ({})) as {
      BranchId?: string;
      SaleEmployeeId?: string;
    };

    const customers = await service.searchCustomers({
      BranchId: body.BranchId,
      SaleEmployeeId: SaleEmployeeId || undefined,
      IsValid: true,
      IsGetSap: false,
      PageSize: 99999,
      PageNum: 1,
    });

    const normalized = (Array.isArray(customers) ? customers : []).map((item) =>
      normalizeCustomerItem(item as unknown as Record<string, unknown>),
    );

    return new Response(JSON.stringify(normalized));
  } catch (error: unknown) {
    return new Response(JSON.stringify({ error: "查询酒店失败: " + error }), { status: 500 });
  }
}
