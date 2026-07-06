import { getDmsPlusService, getTokenPlusFromRequest } from "@/server/utils/util";

/**
 * POST /api/buyer/categories
 * 需求表：采购品类查询/采购
 * 调用 DMS-PLUS POST /rsm/api/rsmbasedata/rsmproductcategory/lookup
 * 参数: { Hierarchy: 1, IsValid: true }
 * 返回品类列表
 */
export async function POST(request: Request) {
  try {
    const tokenPlus = getTokenPlusFromRequest(request);
    if (!tokenPlus) return new Response(JSON.stringify({ error: "未授权" }), { status: 401 });

    const service = getDmsPlusService(request);
    const body = await request.json().catch(() => ({})) as {
      Hierarchy?: number;
      IsValid?: boolean;
    };

    const categories = await service.lookupProductCategories({
      Hierarchy: body.Hierarchy ?? 1,
      IsValid: body.IsValid ?? true,
    });

    return new Response(JSON.stringify(categories));
  } catch (error: unknown) {
    return new Response(JSON.stringify({ error: "查询品类失败: " + error }), { status: 500 });
  }
}
