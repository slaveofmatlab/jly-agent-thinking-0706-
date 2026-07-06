import { and, eq, inArray , ne} from "drizzle-orm";
import { db } from "@/server/db";
import { approvalPlans, shortageOrderItems } from "@/server/db/schema";
import { formatDate, formatError, getDmsPlusService, getTokenPlusFromRequest, getUserInfoFromRequest } from "@/server/utils/util";
import type { CreateOrderRequest } from "@/types/api";
import { z } from "zod";

// Zod 验证 Schema - 所有字段不能为空，不能使用默认值（除了 BillNo 和 Status）
const createOrderDetailItemSchema = z.object({
  SedoId: z.string().min(1),
  DetailID: z.string().min(1),
  SedoBillNo: z.string().optional(),
  SNo: z.number().int(),
  ProdId: z.string().min(1),
  ProdName: z.string().optional(),
  ProdCode: z.string().optional(),
  UnitId: z.string().optional(),
  UnitName: z.string().optional(),
  Quantity: z.number().positive(),
  Price: z.number().positive(),
  Amount: z.number().positive(),
  CustomerId: z.string().optional(),
  CustomerName: z.string().optional(),
  DeliveryAddress: z.string().optional(),
  ArrivalDate: z.string().optional(),
  GetGoodsDate: z.string().optional(),
});

const createOrderRequestSchema = z.object({
  SourceId: z.string().optional(),
  BranchId: z.string().min(1),
  SupplierId: z.string().min(1),
  SupplierName: z.string().min(1),
  DeliveryDate: z.string().min(1),
  Price: z.number().positive(),
  TotalQuantity: z.number().positive(),
  Remark: z.string().optional(),
  DeliveryMethod: z.enum(['warehouse', 'direct']),
  FulfillmentMode: z.enum(['urgent', 'defer']),
  DetailIds: z.array(z.string().min(1)).min(1),
  Details: z.array(createOrderDetailItemSchema).min(1),
});

/**
 * POST /api/buyer/oa/createOrder
 * 需求表：成功提交订单
 * 先保存到本地数据库，再调用 DMS-PLUS 创建采购订单
 * 提交成功后，将返回的 BillNo 保存到数据库
 */
export async function POST(request: Request) {
  try {
    const tokenPlus = getTokenPlusFromRequest(request);
    if (!tokenPlus) {
      return new Response(JSON.stringify({ error: "未授权" }), { status: 401 });
    }


    const user = await getUserInfoFromRequest(request);
    const service = getDmsPlusService(request);
    const body = await request.json() as CreateOrderRequest;

    const payload = createOrderRequestSchema.parse(body);


    if (!payload.BranchId || !payload.SupplierId || !payload.DetailIds || payload.DetailIds.length === 0) {
      return new Response(JSON.stringify({ error: "缺少必要参数: BranchId / SupplierId / DetailIds" }), { status: 400 });
    }


    const employeeId = user.EmployeeId;
    const branchId = payload.BranchId;

    const DeliveryMethod = payload.DeliveryMethod + '';
     if (DeliveryMethod !== 'warehouse' && DeliveryMethod !== 'direct') {
      return new Response(JSON.stringify({ error: "DeliveryMethod 必须为 warehouse | direct" }), { status: 400 });
    }



    const today = formatDate(new Date());

    
    // 使用事务包装所有数据库操作，异常时自动回滚
    const result = await db.transaction(async (tx) => {
      
      // 判断是否重新提交的驳回单
      if (payload.SourceId) {
        const SourceId = BigInt(payload.SourceId);
        // 标记原订单 和 明细 状态为删除
        await tx.update(approvalPlans)
          .set({ Status: "deleted" })
          .where(eq(approvalPlans.Id, SourceId));
        await tx.update(shortageOrderItems)
          .set({ State: "deleted" })
          .where(eq(shortageOrderItems.ApprovalId, SourceId));
      }


      // 查询该明细是否已处理过
      const existingItems = await tx.select().from(shortageOrderItems).where(
        and(
          inArray(shortageOrderItems.DetailID, payload.Details.map(detail => BigInt(detail.DetailID))),
          ne(shortageOrderItems.State, "deleted")
        ),
      );
      if (existingItems.length > 0) {
        const existingProdNames = existingItems.map(item => item.ProdName).join(",");
        return new Response(JSON.stringify({ error: existingProdNames + " 已被提交过"}), { status: 400 });
      }



      // 1. 先保存到数据库
      const [plan] = await tx.insert(approvalPlans).values({
        BillNo: "",
        Status: "pending",
        SupplierId: BigInt(payload.SupplierId),
        SupplierName: payload.SupplierName,
        BuyerId: BigInt(user.EmployeeId),
        BranchId: BigInt(payload.BranchId),
        DeliveryDate: payload.DeliveryDate,
        Remark: payload.Remark || "",
        Price: String(payload.Price),
        DoBillDate: '',
        FirstArrivalDate: payload.DeliveryDate,
        PoCount: payload.DetailIds.length,
        TotalQuantity: String(payload.TotalQuantity),
        DeliveryMethod: payload.DeliveryMethod,
        FulfillmentMode: payload.FulfillmentMode,
      }).returning();

      // 2. 保存缺货明细关联（含完整明细数据）
      let SNo = 1;
      for (const detail of payload.Details) {
        await tx.insert(shortageOrderItems).values({
          ApprovalId: plan.Id,
          SedoId: BigInt(detail.SedoId),
          DetailID: BigInt(detail.DetailID),
          SedoBillNo: detail.SedoBillNo,
          SNo: SNo++,
          ProdId: BigInt(detail.ProdId),
          ProdName: detail.ProdName,
          ProdCode: detail.ProdCode,

          UnitId: detail.UnitId,
          UnitName: detail.UnitName,
          Quantity: String(detail.Quantity),
          Price: String(detail.Price),
          Amount: String(detail.Amount),
          CustomerId: detail.CustomerId,
          CustomerName: detail.CustomerName,
          Address: detail.DeliveryAddress,
          ArrivalDate: detail.ArrivalDate,
          GetGoodsDate: detail.GetGoodsDate,
          State: "new",
        } as any);
      }



      // 直接转供应商直送就是待配送，送大仓 就代分拣;   "1"	代分拣    "2"	代配送 "3"	仅供货
      const DeliveryMethodMap = { "warehouse" : "1" , "direct" : "2"} ;
      const AssistMode = DeliveryMethodMap[DeliveryMethod]; 

      // 3. 调用 DMS-PLUS 创建采购订单（使用前端传递的明细数据）
      const detailExtDtos = payload.Details.map((detail, index) => ({
        AssistMode , 
        SedoDetailId: detail.DetailID,
        SNo: index + 1,
        ProductId: String(detail.ProdId),
        UnitId: String(detail.UnitId ?? 0),
        Quantity: detail.Quantity,
        Price: detail.Price,
        GetGoodsDate: detail.GetGoodsDate || payload.DeliveryDate,
      }));

      const orderData = {
        AssistMode, 
        BranchId: branchId,
        SupplierId: payload.SupplierId,
        EmployeeId: employeeId,
        DoBillDate: today,
        DeliveryDate: payload.DeliveryDate,
        Remark: payload.Remark || "",
        ...(payload.SourceId ? { SourceId: payload.SourceId } : {}),
        RsmPurchaseOrderDetailExtDtos: detailExtDtos,
      };


      const { IsSuccess, BillNo, OrderId } = await service.createPurchaseOrder(orderData);

      if (!IsSuccess) {
        // 抛出异常会触发事务回滚
        throw new Error("DMS-PLUS 创建采购订单失败");
      }

      // 4. 更新 BillNo
      await tx.update(approvalPlans)
        .set({ BillNo, OrderId: OrderId ? BigInt(OrderId) : null })
        .where(eq(approvalPlans.Id, plan.Id));

      return { ...plan, BillNo, OrderId };
    });

    return new Response(JSON.stringify(result));
  } catch (error: unknown) {
    return new Response(JSON.stringify({ error: formatError(error) }), { status: 500 });
  }
}
