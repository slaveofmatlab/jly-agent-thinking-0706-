import { getDmsPlusService, getTokenPlusFromRequest, getToday } from "@/server/utils/util";

/**
 * GET /api/sales/today
 * 销售查询今日缺货单
 * 调 DMS-PLUS POST /api/analysis/sedotable/detail/search
 * 参数: IsOutOfStock=true, BillTypeIds=[7,28], BillStatuss=[2,3,7]
 *       CreateBeginTime=今日, CreateEndTime=今日
 * 按酒店(CustName)汇总，展示今日所有缺货/部分履约/已履约的明细
 */
export async function GET(request: Request) {
  try {
    const tokenPlus = getTokenPlusFromRequest(request);
    if (!tokenPlus) return new Response(JSON.stringify({ error: "未授权" }), { status: 401 });

    const service = getDmsPlusService(request);
    const today = getToday();

    const result = await service.searchSedoDetail({
      IsOutOfStock: true,
      BillTypeIds: [7, 28],
      BillStatuss: [2, 3, 7],
      CreateBeginTime: today,
      CreateEndTime: today,
      PageSize: 99999,
      PageNum: 1,
    });

    // 按酒店汇总
    const hotelMap = new Map<string, any[]>();
    for (const d of result.Items || []) {
      const key = d.CustName || "未知";
      if (!hotelMap.has(key)) hotelMap.set(key, []);
      hotelMap.get(key)!.push(d);
    }

    const data = Array.from(hotelMap.entries()).map(([hotelName, items]) => {
      const first = items[0];
      // 按品（SKU）再分组
      const skuMap = new Map<string, any[]>();
      for (const item of items) {
        const skuKey = item.ProdCode || `PROD-${item.ProdId}`;
        if (!skuMap.has(skuKey)) skuMap.set(skuKey, []);
        skuMap.get(skuKey)!.push(item);
      }

      return {
        hotelName,
        deliveryAddress: first.CustCode || "",
        lineCount: items.length,
        shortageCount: items.filter((i) => i.State === "2" || !i.State).length,
        items: items.map((d: any) => ({
          lineId: `L-${d.DetailID || d.Id}`,
          poNo: d.SedoBillNo || d.OrderBillNo || "",
          sku: d.ProdCode || `PROD-${d.ProdId}`,
          productName: d.ProdName || "",
          spec: d.ProdSpecName || "",
          gap: d.Quantity || 0,
          unit: d.UnitName || "",
          quantity: d.Quantity || 0,
          requiredDeliveryDate: d.ArrivalDate || "",
          fulfillmentMethod: d.State === "7" ? "satisfied" : d.State === "3" ? "direct_ship" : "pending",
          eta: d.ArrivalDate || "",
          status: d.State === "7" ? "completed" : "await_procurement",
        })),
      };
    });

    return new Response(JSON.stringify(data));
  } catch (error: unknown) {
    return new Response(JSON.stringify({ error: "查询失败: " + error }), { status: 500 });
  }
}
