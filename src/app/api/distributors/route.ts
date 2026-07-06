import { getDmsPlusService, getTokenPlusFromRequest } from "@/server/utils/util";
import { normalizeDistributorItem } from "@/server/utils/normalizeBasedata";

/**
 * POST /api/distributors
 * 需求表：经销商(公司)查询/采购
 * 调用 DMS-PLUS POST /api/basedata/distributor/_search
 * 返回: [{ Id, Name, ShortName, Code, CompanyId }]（Id 为字符串）
 */
export async function POST(request: Request) {
  try {
    const tokenPlus = getTokenPlusFromRequest(request);
    if (!tokenPlus) return new Response(JSON.stringify({ error: "未授权" }), { status: 401 });

    const service = getDmsPlusService(request);
    const body = await request.json().catch(() => ({})) as { Keyword?: string };

    const distributors = await service.searchDistributors({
      Keyword: body.Keyword,
      PageSize: 99999,
      PageNum: 1,
    });

    const normalized = (Array.isArray(distributors) ? distributors : []).map((item) =>
      normalizeDistributorItem(item as unknown as Record<string, unknown>),
    );

    return new Response(JSON.stringify(normalized));
  } catch (error: unknown) {
    return new Response(JSON.stringify({ error: "查询经销商失败: " + error }), { status: 500 });
  }
}
