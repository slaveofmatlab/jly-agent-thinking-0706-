import { getDmsPlusService, getToday, getTokenPlusFromRequest, getUserInfoFromRequest } from "@/server/utils/util";
import { db } from "@/server/db";
import { shortageOrderItems } from "@/server/db/schema";
import type { TodoItem, TodoDetail } from "@/types/api";
import {inArray, ne, and} from "drizzle-orm";

/**
 * GET /api/buyer/todo
 * 需求表：成功查询缺货单
 * 调 DMS-PLUS POST /api/analysis/sedotable/detail/search
 * 按 ProdId 聚合，排除已提交 OA 的明细
 */
export async function GET(request: Request) {
  try {
    const tokenPlus = getTokenPlusFromRequest(request);
    if (!tokenPlus) {
      return new Response(JSON.stringify({ error: "未授权" }), { status: 401 });
    }
    
    
    const service = getDmsPlusService(request);
    const today = getToday();

    /*
    const result = await service.searchSedoDetailFields({
      IsOutOfStock: true,
      BillTypeIds: [7, 28],
      BillStatuss: [2],
      CreateBeginTime: process.env.DMSPLUS_STARTDATE,
      CreateEndTime: today,
      PageSize: 99999,
      PageNum: 1,
      // 为了减少传输的数据量,这里 fields 保存需要的字段 , 用逗号拼接的字符串
      Fields: 'Id,SedoId,SedoBillNo,SedoDate,OrderId,OrderBillNo,CompanyId,CompanyCode,BranchId,BranchNameCustId,CustCode,CustName,BillDate,' +
              'CreateTime,ArrivalDate,Remark,RefBillNo,SourceSysType,SourceSysTypeName,DetailID,SNo,ItemType,' + 
              'ItemTypeName,ProdId,ProdCode,ProdName,ProdSpecName,ProdSapCode,ProdSimpleName,ProdBrandName,' + 
              'ProdLineId,ProdLineName,ProdBreedName,Price,NoTaxPrice,NoTaxAmount,Amount,DiscountRate,' +
              'DiscountAmount,GiveAmount,LastPrice,MinUnitPrice,PurchasePrice,PriceType,PriceCode,UnitId,' + 
              'UnitName,Quantity,TaxRateId,TaxRate,GrossRate,Gross',
    });
    */


    const result = await service.searchSedoDetail({
      IsOutOfStock: true,
      BillTypeIds: [7, 28],
      BillStatuss: [2],
      StartCreateDate: process.env.DMSPLUS_STARTDATE,
      EndCreateDate: today,
      IsStockoutSplit : false ,
      PageSize: 99999,
      PageNum: 1,
    });
    //


    // 排除已提交 OA 的明细
    const resultItems = result.Items || [];
    const submittedIds = await db
      .select({ DetailID: shortageOrderItems.DetailID })
      .from(shortageOrderItems)
        .where(
          and(
            ne(shortageOrderItems.State, 'deleted'),
            inArray(shortageOrderItems.DetailID , resultItems.map((d: any) => d.Id))
          )
        )

    // 将 BigInt 转换为字符串进行比较
    const excludedSet = new Set(submittedIds.map((r) => String(r.DetailID)));

    const rawItems = resultItems.filter((d: any) => !excludedSet.has(String(d.Id)));

    const details: TodoDetail[] = rawItems.map((d: any) => ({
      Id: d.Id,
      SedoId: d.SedoBillId,
      SedoBillNo: d.SedoBillNo,
      SedoDate: d.SedoDate,
      OrderId: d.OrderId,
      OrderBillNo: d.OrderBillNo,
      CompanyId: d.CompanyId,
      CompanyCode: d.CompanyCode,
      BranchId: d.BranchId,
      BranchName: d.BranchName,
      CustId: d.CustId,
      CustCode: d.CustCode,
      CustName: d.CustName,
      BillDate: d.BillDate,
      CreateTime: d.CreateTime,
      ArrivalDate: d.ArrivalDate,
      Remark: d.Remark,
      RefBillNo: d.RefBillNo,
      SourceSysType: d.SourceSysType,
      SourceSysTypeName: d.SourceSysTypeName,
      DetailID: d.DetailID,
      SNo: d.SNo,
      ItemType: d.ItemType,
      ItemTypeName: d.ItemTypeName,
      ProdId: d.ProdId,
      ProdCode: d.ProdCode,
      ProdName: d.ProdName,
      ProdSpecName: d.ProdSpecName,
      ProdSapCode: d.ProdSapCode,
      ProdSimpleName: d.ProdSimpleName,
      ProdBrandName: d.ProdBrandName,
      ProdLineId: d.ProdLineId,
      ProdLineName: d.ProdLineName,
      ProdBreedName: d.ProdBreedName,
      Price: d.Price,
      NoTaxPrice: d.NoTaxPrice,
      NoTaxAmount: d.NoTaxAmount,
      Amount: d.Amount,
      DiscountRate: d.DiscountRate,
      DiscountAmount: d.DiscountAmount,
      PayableAmount: d.PayableAmount,
      GiveAmount: d.GiveAmount,
      LastPrice: d.LastPrice,
      MinUnitPrice: d.MinUnitPrice,
      PurchasePrice: d.PurchasePrice,
      PriceType: d.PriceType,  
      PriceCode: d.PriceCode,
      UnitId: d.UnitId,
      UnitName: d.UnitName,
      Quantity: d.Quantity,
      TaxRateId: d.TaxRateId,
      TaxRate: d.TaxRate,
      GrossRate: d.GrossRate,
      Gross: d.Gross,
      State: 'new',
    }));


    // 按 ProdId 聚合
    const prodMap = new Map<number, TodoDetail[]>();
    for (const d of details) {
      const key = d.ProdId;
      if (!prodMap.has(key)) prodMap.set(key, []);
      prodMap.get(key)!.push(d);
    }



    const todoItems: TodoItem[] = Array.from(prodMap.entries()).map(([prodId, items]) => {
      const first = items[0];
      const totalQty = items.reduce((sum, d) => sum + (d.Quantity || 0), 0);
      const sorted = [...items].sort((a, b) => (a.ArrivalDate || "").localeCompare(b.ArrivalDate || ""));
      return {
        ProdName: first.ProdName,
        ProdId: prodId,
        UnitName: first.UnitName,
        PoCount: items.length,
        TotalQuantity: totalQty,
        FirstArrivalDate: sorted[0]?.ArrivalDate || "",
        Details: sorted,
        Suppliers: [],
      };
    });



    return new Response(JSON.stringify(todoItems));
  } catch (error: unknown) {
    return new Response(JSON.stringify({ error: "查询缺货单失败: " + error }), { status: 500 });
  }
}
