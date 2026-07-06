import { formatError, log } from "@/server/utils/util";
import {OaOrderAudited, notifySuccess, notifyFailed, NotifyResult} from "@/server/notify/index";
import {formatZodError} from "../../../server/utils/util";
import {z} from "zod"
/**
 * POST /api/notify
 * 需求表：外部通知接口
 * 根据 type 路由到不同的业务处理逻辑
 */

type NotifyHandler = (request: Request, payload: any) => Promise<NotifyResult>;

const notifyMap: Record<string, NotifyHandler> = {
  'oa.order.audited': OaOrderAudited,
}
export async function POST(request: Request) {
  try {
    const {type, payload} = await request.json() as {
      type: string;
      payload: any;
    };

    if (!type) {
      return new Response(JSON.stringify(notifyFailed("缺少 type 参数")), { status: 400 });
    }

    log("收到外部通知:", type, payload);

    const handle = notifyMap[type];

    if(!handle) return new Response(JSON.stringify(notifyFailed("未处理的type类型:" + type)), { status: 400 });

    if (handle) {
      const result = await handle(request , payload);
      return new Response(JSON.stringify(result));
    }

  } catch (error: unknown) {
    let errorMessage = formatError(error);
    return new Response(JSON.stringify(notifyFailed("处理通知失败: " + errorMessage)), { status: 500 });
  }
}
