import { drizzle } from "drizzle-orm/node-postgres";
import type { Logger } from "drizzle-orm";
import pg from "pg";
import * as schema from "./schema";
import { log } from "../utils/util";

// 扩展 BigInt 的 toJSON 方法，使 JSON.stringify 能正确处理 BigInt
(BigInt.prototype as any).toJSON = function() {
  return this.toString();
};


const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 5000,    // 获取连接的超时时间（毫秒），默认0（不超时）
});


/** 自定义日志记录器：仅在非生产环境打印 SQL 语句 */
class SqlLogger implements Logger {
  private readonly isProduction = process.env.NODE_ENV === "production";

  logQuery(query: string, params?: unknown[]) {
    // if (this.isProduction) return;

    let str = `\n========== SQL ==========\nQuery: ${query}\n`


    if (params && params.length > 0) {
      str += `Params: ${JSON.stringify(params)}\n` ;
      const finalSql = this.replaceParams(query, params);
      str += `Final SQL: ${finalSql}\n` ;
    }
    str += "=========================\n";
    log(str);
  }

  // 替换查询中的参数占位符为实际值（PostgreSQL 使用 $1, $2, ... 格式）
  private replaceParams(query: string, params: unknown[]): string {
    let result = query;
    let paramIndex = 0;
    result = result.replace(/\$(\d+)/g, (_, num) => {
      const param = params[parseInt(num) - 1];
      if (param === null) return "NULL";
      if (typeof param === "string") return `'${param.replace(/'/g, "''")}'`;
      if (typeof param === "boolean") return param ? "true" : "false";
      return String(param);
    });
    return result;
  }
}


export const db = drizzle(pool, { schema, logger: new SqlLogger() });
