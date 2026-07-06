import { getDmsPlusService, getTokenPlusFromRequest, getUserInfoFromRequest } from "@/server/utils/util";

/**
 * GET /api/buyer/suppliers/byKeyword
 * 使用关键词查询供应商, 支持模糊查询供应商名字和代码
 * 
 * 查询参数:
 * - keyword: string  // 搜索关键词
 * 
 * 调用 DMS-PLUS POST /rsm/api/rsmbasedata/rsmsupplier/search
 */
export async function GET(request: Request) {
  try {
    const tokenPlus = getTokenPlusFromRequest(request);
    if (!tokenPlus) return new Response(JSON.stringify({ error: "未授权" }), { status: 401 });

    const user = await getUserInfoFromRequest(request);
    const service = getDmsPlusService(request);

    // 从 URL 参数中获取关键词
    const { searchParams } = new URL(request.url);
    const keyword = searchParams.get('keyword') || '';

    // 调用供应商搜索接口
    const result = await service.searchSuppliersByKeyword({
      Keyword: keyword,
      PageSize: 99999,
      PageNum: 1,
    });

    return new Response(JSON.stringify({
      items: result.Items,
      totalCount: result.totalCount,
    }));
  } catch (error: unknown) {
    return new Response(JSON.stringify({ error: "查询供应商失败: " + error }), { status: 500 });
  }
}
