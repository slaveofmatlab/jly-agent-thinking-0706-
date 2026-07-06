import { getDmsPlusService, getTokenPlusFromRequest } from "@/server/utils/util";
import {getUserInfoFromRequest} from "../../../../server/utils/util";

/**
 * POST /api/buyer/suppliers
 * 需求表：成功查询供应商
 * 请求参数: { ProductIds: string[], BuyerId?: string }
 * 调用 DMS-PLUS POST /api/purchase/supplyrelation/_search
 */
export async function POST(request: Request) {
  try {
    const tokenPlus = getTokenPlusFromRequest(request);
    if (!tokenPlus) return new Response(JSON.stringify({ error: "未授权" }), { status: 401 });

    const user = await getUserInfoFromRequest(request);

    const service = getDmsPlusService(request);
    const body = await request.json() as { ProductIds: string[]; BuyerId?: string };

    if (!body.ProductIds || body.ProductIds.length === 0) {
      return new Response(JSON.stringify({ error: "缺少 ProductIds" }), { status: 400 });
    }

    const result = await service.searchSuppliers({
      BuyerId: user.EmployeeId ,
      ProductIds: body.ProductIds,
      RelationStatus: 1,
      PageSize: 99999,
      PageNum: 1,
    });

    // 按 ProductId 分组，每组按 Priority 排序
    const grouped = new Map<string, any[]>();
    for (const item of result.Items) {
      if (!grouped.has(item.ProductId)) grouped.set(item.ProductId, []);
      grouped.get(item.ProductId)!.push(item);
    }
    for (const [, items] of grouped) {
      items.sort((a, b) => (a.Priority ?? 999) - (b.Priority ?? 999));
    }

    return new Response(JSON.stringify({
      items: result.Items,
      grouped: Object.fromEntries(grouped),
      totalCount: result.totalCount,
    }));
  } catch (error: unknown) {
    return new Response(JSON.stringify({ error: "查询供应商失败: " + error }), { status: 500 });
  }
}
