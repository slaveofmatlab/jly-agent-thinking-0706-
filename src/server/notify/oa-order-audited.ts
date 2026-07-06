import { eq } from "drizzle-orm";
import z from "zod";
import { db } from "../db";
import { approvalPlans, shortageOrderItems } from "../db/schema";
import { DmsPlusService } from "../integrations/plus-services";
import { notifyFailed, NotifyResult, notifySuccess } from "./index";
import { systemConfigs } from "../db/schema/system-config";
import {formatDate, log} from "../utils/util";

const OaApprovedSchema = z.object({
  BillNo: z.string().min(1),
  ApprovalState: z.string().min(1),
  Remark: z.string().optional(),
  TokenPlus: z.string().min(1).optional(),
});

/**
 * OA审批结果回调处理
 * @param payload - 回调数据
 * @param tokenPlus - 调用 DMS-PLUS API 所需的 token（来自回调请求的 Authorization header）
 */
export async function OaOrderAudited(request: Request, payload: any): Promise<NotifyResult> {
  // 验证ak
  let apiKey = request.headers.get("Authorization");
  if (!apiKey) return notifyFailed("缺少 Authorization header");
  apiKey = apiKey.replace("Bearer ", "");


 if (apiKey !== process.env.DMSPLUS_API_KEY) return notifyFailed("非DMS-PLUS调用");


  // 
  if (!payload) return notifyFailed("payload 不能为空", payload);

  const parsed = OaApprovedSchema.parse(payload);

  const { BillNo, ApprovalState, TokenPlus, Remark } = parsed;

  if (!ApprovalState ||(ApprovalState !== "approved" && ApprovalState !== "rejected"))
    return notifyFailed("ApprovalState必须是 approved | rejected, 当前值:" + ApprovalState);


  const [approvalPlan] = await db.select().from(approvalPlans)
    .where(eq(approvalPlans.BillNo, BillNo)).limit(1);
  if (!approvalPlan) {
    return notifyFailed("未找到对应采购单", parsed);
  }

  if (ApprovalState === "approved") {
    await db.update(approvalPlans)
      .set({ Status: "approved" , DoBillDate : formatDate(new Date() , 'yyyy-MM-dd HH:mm:ss') })
      .where(eq(approvalPlans.Id, approvalPlan.Id));
    await db.update(shortageOrderItems)
      .set({ State: "completed" })
      .where(eq(shortageOrderItems.ApprovalId, approvalPlan.Id));


    // 审批通过后调用 DMS-PLUS 拆单
    if (TokenPlus) {
      const items = await db.select({
        SedoId: shortageOrderItems.SedoId,
        DetailID: shortageOrderItems.DetailID,
      }).from(shortageOrderItems)
        .where(eq(shortageOrderItems.ApprovalId, approvalPlan.Id));

      await splitApprovedSedoOrders(items, TokenPlus);

      return notifySuccess("处理成功");
    } else {

    }
  }

  if (ApprovalState === "rejected") {
    await db.update(approvalPlans)
      .set({ Status: "rejected", Remark: Remark })
      .where(eq(approvalPlans.Id, approvalPlan.Id));

    return notifySuccess("处理成功");
  }

  return notifyFailed("ApprovalState必须是 approved | rejected, 当前值:" + ApprovalState);
}

async function splitApprovedSedoOrders(
  items: Array<{ SedoId: bigint | null; DetailID: bigint | null }>,
  tokenPlus: string
) {
  const service = new DmsPlusService(tokenPlus);

  const groups = new Map<bigint, bigint[]>();
  for (const item of items) {
    if (item.SedoId == null || item.DetailID == null) continue;
    const list = groups.get(item.SedoId) || [];
    list.push(item.DetailID);
    groups.set(item.SedoId, list);
  }

  const arr = [];
  for (const [sedoId, detailIds] of groups.entries()) {
    arr.push({ sedoId, sedoDetailIds: detailIds });
  }

  // 该方法为异步方法, 所以不需要处理异常
  try {
    const result = await service.batchSplitSedoOrders(arr);
    log("DMS拆单: " , result) ;
  } catch (err) {

  }
}

