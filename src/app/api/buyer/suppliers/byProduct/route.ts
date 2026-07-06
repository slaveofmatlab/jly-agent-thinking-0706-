import { getDmsPlusService, getTokenPlusFromRequest, getUserInfoFromRequest, getToday } from "@/server/utils/util";
import type { SupplyRelationDto } from "@/server/integrations/plus-types";

/**
 * POST /api/buyer/suppliers/byProduct
 * 对某一个具体产品给出供应商信息
 *
 * 请求参数:
 * {
 *   ProductId: string,               // 产品ID
 *   ExpectedDeliveryDate: string,   // 预计交货日期 "yyyy-MM-dd"
 *   PurchasePrice: number,          // 采购价格
 *   Quantity: number,               // 采购数量
 * }
 *
 * 匹配规则:
 * 1. 优先现有供应商
 * 2. 满足起订量 (MoqQty) 和起订金额 (MoqAmount)
 * 3. 当前日期 + 供应商交期 <= 预计交货日期
 * 4. 满足以上条件, 按优先级 (Priority) 排序
 *
 * 参考: /api/buyer/suppliers 获取供应商列表
 */
export async function POST(request: Request) {
  try {
    const tokenPlus = getTokenPlusFromRequest(request);
    if (!tokenPlus) return new Response(JSON.stringify({ error: "未授权" }), { status: 401 });

    const user = await getUserInfoFromRequest(request);
    const service = getDmsPlusService(request);
    const body = await request.json() as {
      ProductId: string;
      ExpectedDeliveryDate: string;
      PurchasePrice: number;
      Quantity: number;
    };

    const { ProductId, ExpectedDeliveryDate, PurchasePrice, Quantity } = body;

    if (!ProductId) {
      return new Response(JSON.stringify({ error: "缺少 ProductId" }), { status: 400 });
    }
    if (!ExpectedDeliveryDate) {
      return new Response(JSON.stringify({ error: "缺少 ExpectedDeliveryDate" }), { status: 400 });
    }
    if (PurchasePrice == null || PurchasePrice <= 0) {
      return new Response(JSON.stringify({ error: "缺少有效的 PurchasePrice" }), { status: 400 });
    }
    if (Quantity == null || Quantity <= 0) {
      return new Response(JSON.stringify({ error: "缺少有效的 Quantity" }), { status: 400 });
    }


    // 获取该产品的所有供应商
    const result = await service.searchSuppliers({
      BuyerId: user.EmployeeId,
      ProductIds: [ProductId],
      RelationStatus: 1,
      PageSize: 99999,
      PageNum: 1,
    });



    const allSuppliers: SupplyRelationDto[] = result.Items || [];
    const todayStr = getToday();

    // 解析日期（统一用 yyyy-MM-dd 格式比较）
    const todayDate = new Date(todayStr + "T00:00:00");
    const deliveryDate = new Date(ExpectedDeliveryDate + "T00:00:00");

    // 规则 1-3: 过滤满足条件的供应商
    const matched = allSuppliers.filter((s) => {
      // 规则 1: 优先现有供应商
      if (!s.IsExistingSupplier) return false;

      // 规则 2: 满足起订量和起订金额
      if (Quantity < s.MoqQty) return false;
      if (Quantity * PurchasePrice < s.MoqAmount) return false;

      // 规则 3: 当前日期 + 供应商交期 <= 预计交货日期
      const earliestDelivery = new Date(todayDate);
      earliestDelivery.setDate(earliestDelivery.getDate() + s.LeadTimeDays);
      if (earliestDelivery > deliveryDate) return false;

      return true;
    });

    // 规则 4: 按优先级排序（Priority 越小优先级越高）
    matched.sort((a, b) => (a.Priority ?? 999) - (b.Priority ?? 999));

    // 规则 5: 最优推荐放第一个, 无匹配则为 null
    const recommended: SupplyRelationDto | null = matched.length > 0 ? matched[0] : null;

    return new Response(JSON.stringify({
      recommended,
      matched,
      all: allSuppliers,
    }));
  } catch (error: unknown) {
    return new Response(JSON.stringify({ error: "查询供应商推荐失败: " + error }), { status: 500 });
  }
}
