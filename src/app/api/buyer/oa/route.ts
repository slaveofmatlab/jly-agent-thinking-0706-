import { eq, desc, inArray, gte, lte, and , not , ne } from "drizzle-orm";
import { db } from "@/server/db";
import { approvalPlans, shortageOrderItems } from "@/server/db/schema";
import { getTokenPlusFromRequest, getUserInfoFromRequest, isBuyer } from "@/server/utils/util";

/**
 * GET /api/buyer/oa
 * 需求表：成功查询OA
 * 查询本地数据库存储的 OA 审批记录
 */
export async function GET(request: Request) {
  try {
    const tokenPlus = getTokenPlusFromRequest(request);
    if(!tokenPlus) return new Response(JSON.stringify({ error: "用户未授权" }), { status: 401 });

    const userInfo = await getUserInfoFromRequest(request);
    if(!isBuyer(userInfo)) return new Response(JSON.stringify({ error: "只有采购才能查询" }), { status: 403 });

    // 从请求 URL 中获取时间范围参数
    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get('startDate') ?? searchParams.get('beginDate');
    const endDate = searchParams.get('endDate');

    // 构建查询条件
    const conditions = [eq(approvalPlans.BuyerId, BigInt(userInfo.EmployeeId)) , ne(approvalPlans.Status , "deleted")];

    if (startDate) {
      conditions.push(gte(approvalPlans.CreatedAt, new Date(startDate + ' 00:00:00')));
    }
    if (endDate) {
      conditions.push(lte(approvalPlans.CreatedAt, new Date(endDate + ' 23:59:59')));
    }
    const plans = await db.select().from(approvalPlans)
      .orderBy(desc(approvalPlans.CreatedAt))
      .where(and(...conditions));


    // 收集所有 plan 的 Id，用于批量查询明细
    const planIds = plans.map(p => p.Id);
    
    // 一次查询所有明细，按 ApprovalId 分组
    const allItems = await db.select().from(shortageOrderItems)
      .where(inArray(shortageOrderItems.ApprovalId, planIds));


    // 在内存中将明细按 ApprovalId 分组
    const itemsByApprovalId = new Map<bigint, typeof allItems>();
    for (const item of allItems) {
      const key = BigInt(item.ApprovalId || 0);
      if (!itemsByApprovalId.has(key)) {
        itemsByApprovalId.set(key, []);
      }
      itemsByApprovalId.get(key)!.push(item);
    }

    const result = plans.map((plan) => {
      const items = itemsByApprovalId.get(plan.Id) || [];
      return {
        Id: plan.Id,
        BillNo: plan.BillNo,
        BranchId: plan.BranchId,
        SupplierId: plan.SupplierId,
        SupplierName: plan.SupplierName,
        BuyerId: plan.BuyerId,
        DeliveryDate: plan.DeliveryDate,
        Remark: plan.Remark,
        Price: plan.Price,
        FirstArrivalDate: plan.FirstArrivalDate,
        PoCount: plan.PoCount,
        TotalQuantity: plan.TotalQuantity,
        DeliveryMethod: plan.DeliveryMethod,
        FulfillmentMode: plan.FulfillmentMode,
        Status: plan.Status,
        CreateTime: plan.CreatedAt?.toISOString(),
        details: items.map((item) => ({
          Id: item.Id,
          SedoId: item.SedoId,
          SedoBillNo: item.SedoBillNo,
          DetailID: item.DetailID,
          SNo: item.SNo,
          ProdId: item.ProdId,
          ProdName: item.ProdName,
          ProdCode: item.ProdCode,
          UnitId: item.UnitId,
          UnitName: item.UnitName,
          Quantity: Number(item.Quantity),
          Price: Number(item.Price),
          Amount: Number(item.Amount),
          CustomerId: item.CustomerId,
          CustomerName: item.CustomerName,
          ArrivalDate: item.ArrivalDate,
          Address: item.Address,
          State: item.State,
          GetGoodsDate: item.GetGoodsDate,
        })),
      };
    });

    return new Response(JSON.stringify(result));
  } catch (error: unknown) {
    return new Response(JSON.stringify({ error: "查询OA记录失败: " + error }), { status: 500 });
  }
}
