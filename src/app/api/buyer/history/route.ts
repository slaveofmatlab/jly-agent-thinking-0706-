import { getDmsPlusService, getTokenPlusFromRequest } from "@/server/utils/util";
import {
  buildSedoHistorySearchQuery,
  parseHistorySearchBody,
} from "@/server/utils/historySearchParams";
import { and, inArray, ne } from "drizzle-orm";
import { approvalPlans, shortageOrderItems } from "@/server/db/schema";
import { db } from "@/server/db";

/**
 * POST /api/buyer/history
 * 采购角色查看履约历史 — 按 SKU 汇总
 * 调 DMS-PLUS POST /api/analysis/sedotable/detail/search
 * BillStatuss=[2,3,7]（状态7为已履约）
 * 请求体：DistributorId / BranchIds / CatId / StartCreateDate / EndCreateDate
 */
export async function POST(request: Request) {
  try {
    const tokenPlus = getTokenPlusFromRequest(request);
    if (!tokenPlus) return new Response(JSON.stringify({ error: "未授权" }), { status: 401 });

    const service = getDmsPlusService(request);
    const body = await parseHistorySearchBody(request);
    const params = await buildSedoHistorySearchQuery(body, service);
    const result = await service.searchSedoDetail(params);


    // 拿到 result 后, 查询 shortageOrderItems 表 
    const items = await db.select().from(shortageOrderItems).where(
      and(
        inArray(shortageOrderItems.DetailID, result.Items.map(i => BigInt(i.Id))),
        ne(shortageOrderItems.State, "deleted"),
      ),
    );
   
    // 拿到 items 后, 查询 plan 
    const plan = await db.select().from(approvalPlans)
        .where(
      and(
        inArray(approvalPlans.Id, items.map(i => i.ApprovalId).filter((id): id is bigint => id !== null)),
        ne(approvalPlans.Status, "deleted"),
      ),
    );

    // 拿到 items 后转成map 
    const itemMap = new Map<string, any>();
    for (const item of items) {
      itemMap.set(item.DetailID + '', {...item , approvalPlan: plan.find(p => p.Id === item.ApprovalId)});
    }

    // 
    // 按 SKU (ProdCode/ProdId) 汇总
    const skuMap = new Map<string, any[]>();
    for (const d of result.Items) {
      const key = d.ProdCode || `PROD-${d.ProdId}`;
      if (!skuMap.has(key)) skuMap.set(key, []);
      skuMap.get(key)!.push(d);
    }

    const history = Array.from(skuMap.entries()).map(([sku, items]) => {
      const totalQty = items.reduce((s, i) => s + (i.Quantity || 0), 0);
      const first = items[0];

      // 按酒店分组
      const hotelMap = new Map<string, any[]>();
      for (const item of items) {
        const hKey = item.CustName || "未知";
        if (!hotelMap.has(hKey)) hotelMap.set(hKey, []);
        hotelMap.get(hKey)!.push(item);
      }

      return {
        sku,
        productName: first.ProdName || "",
        spec: first.ProdSpecName || "",
        unit: first.UnitName || "",
        totalQty,
        poCount: items.length,
        hotelCount: hotelMap.size,
        hotels: Array.from(hotelMap.entries()).map(([hotelName, hotelItems]) => ({
          hotelName,
          customerId: hotelItems[0]?.CustId ? String(hotelItems[0].CustId) : undefined,
          city: hotelItems[0]?.BranchName || "",
          qty: hotelItems.reduce((s, i) => s + (i.Quantity || 0), 0),
          pos: hotelItems.map((i) => {
            // 
            const item = itemMap.get(i.Id + '');
            return {
              poNo: i.SedoBillNo || i.OrderBillNo || "",
              deliveryDate: i.ArrivalDate || "",
              qty: i.Quantity || 0,
              kind: item?.approvalPlan?.FulfillmentMode || "defer",
              supplierName: item?.approvalPlan?.SupplierName || "",
              FulfillmentMode: item?.approvalPlan?.FulfillmentMode || "defer",
              ...item ,
            };
          }),
        })),
      };
    });

    return new Response(JSON.stringify(history));
  } catch (error: unknown) {
    return new Response(JSON.stringify({ error: "查询失败: " + error }), { status: 500 });
  }
}


