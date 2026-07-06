import { getDmsPlusService, getTokenPlusFromRequest } from "@/server/utils/util";
import {
  buildSedoHistorySearchQuery,
  parseHistorySearchBody,
} from "@/server/utils/historySearchParams";
import { and, inArray, ne } from "drizzle-orm";
import { approvalPlans, shortageOrderItems } from "@/server/db/schema";
import { db } from "@/server/db";

/**
 * POST /api/ops/history
 * 运营角色查看履约历史 — 按酒店汇总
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
    const result = await service.searchSedoDetail(await buildSedoHistorySearchQuery(body, service));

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

    // 按酒店(CustName)汇总
    const hotelMap = new Map<string, any[]>();
    for (const d of result.Items) {
      const key = d.CustName || "未知";
      if (!hotelMap.has(key)) hotelMap.set(key, []);
      hotelMap.get(key)!.push(d);
    }

    const history = Array.from(hotelMap.entries()).map(([hotelName, items]) => {
      const totalQty = items.reduce((s, i) => s + (i.Quantity || 0), 0);
      const signedQty = items
        .filter((i) => i.State === "7")
        .reduce((s, i) => s + (i.Quantity || 0), 0);

      // 按 SKU 分组
      const skuMap = new Map<string, any[]>();
      for (const item of items) {
        const skuKey = item.ProdCode || `PROD-${item.ProdId}`;
        if (!skuMap.has(skuKey)) skuMap.set(skuKey, []);
        skuMap.get(skuKey)!.push(item);
      }

      const signed = (i: { State?: string }) => i.State === "7";
      return {
        hotelName,
        customerId: items[0]?.CustId ? String(items[0].CustId) : undefined,
        deliveryAddress: items[0]?.CustCode || "",
        city: items[0]?.BranchName || "",
        totalQty,
        signedQty,
        skuCount: skuMap.size,
        pos: items.map((i) => {
          const item = itemMap.get(i.Id + '');
          return {
            poNo: i.SedoBillNo || i.OrderBillNo || "",
            deliveryDate: i.ArrivalDate || "",
            qty: i.Quantity || 0,
            prodName: i.ProdName || "",
            unit: i.UnitName || "",
            sku: i.ProdCode || `PROD-${i.ProdId}`,
            spec: i.ProdSpecName || "",
            signed: signed(i),
            kind: item?.approvalPlan?.FulfillmentMode || (signed(i) ? "urgent" : "defer"),
            supplierName: item?.approvalPlan?.SupplierName || "",
            FulfillmentMode: item?.approvalPlan?.FulfillmentMode || (signed(i) ? "urgent" : "defer"),
            ...item,
          };
        }),
      };
    });

    return new Response(JSON.stringify(history));
  } catch (error: unknown) {
    return new Response(JSON.stringify({ error: "查询失败: " + error }), { status: 500 });
  }
}