import { getDmsPlusService, getTokenPlusFromRequest } from "@/server/utils/util";
import { normalizeBranchItem } from "@/server/utils/normalizeBasedata";

/**
 * POST /api/branches
 * 需求表：经销商户头查询/采购
 * 请求参数: { DistributorId?: string }
 * 调用 DMS-PLUS POST /api/basedata/branch/_search
 * 返回: [{ Id, Name, ShortName }]（Id 为字符串）
 */
export async function POST(request: Request) {
  try {
    const tokenPlus = getTokenPlusFromRequest(request);
    if (!tokenPlus) return new Response(JSON.stringify({ error: "未授权" }), { status: 401 });

    const service = getDmsPlusService(request);
    const body = await request.json().catch(() => ({})) as { DistributorId?: string };

    const branches = await service.searchBranches({
      DistributorId: body.DistributorId,
      PageSize: 99999,
      PageNum: 1,
    });

    const normalized = (Array.isArray(branches) ? branches : []).map((item) =>
      normalizeBranchItem(item as unknown as Record<string, unknown>),
    );

    return new Response(JSON.stringify(normalized));
  } catch (error: unknown) {
    return new Response(JSON.stringify({ error: "查询户头失败: " + error }), { status: 500 });
  }
}
