import { db } from "@/server/db";
import { formatError, LogArr } from "@/server/utils/util";

/**
 * 仅用于黑盒测试作用
 * 不可用于生产环境
 * !important
 * 除进行调试外
 * 一定不可以发布到生产环境
 * @param req
 * @constructor
 */
export async function GET(req: Request) {
    const logString = LogArr.join('\n');
    // 返回纯文本
    return new Response(logString, {
        headers: {
            'Content-Type': 'text/plain; charset=utf-8'
        }
    });
}