/*** 
 * 健康检查接口
 * 返回当前数据库时间,确保数据库连接正常
 */

import { db } from "@/server/db";
import {formatDate , log} from "../../../server/utils/util";

export async function GET() {
    try {
    // 查询数据库当前时间
    const now = await db.execute('select now()');
    const dbTime = now.rows?.[0]?.now;
    return new Response(JSON.stringify({
        status: "healthy",
        serverTime: formatDate(new Date(), 'yyyy-MM-dd hh:mm:ss'),
        dbTime: formatDate(new Date(dbTime?.toString() || '') , 'yyyy-MM-dd hh:mm:ss') ,
        message: dbTime ? "数据库连接正常" : "数据库连接异常",
    }));
    } catch (error: unknown) {
        log(error)
        return new Response(JSON.stringify({
            status: "unhealthy",
            serverTime: formatDate(new Date(), 'yyyy-MM-dd hh:mm:ss'),
            dbTime: null,
            message: "数据库连接失败: " + String(error),
        }), { status: 503 });
    }
}