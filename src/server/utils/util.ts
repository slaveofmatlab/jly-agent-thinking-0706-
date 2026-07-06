import z from "zod";
import { DmsPlusService } from "../integrations/plus-services";
import { UserInfo } from "../integrations/plus-types";
import util from 'util';

export class AuthError extends Error {
    constructor(message: string) {
        super(message);
    }
}

export function isDevelopment() {
    return process.env.NODE_ENV === 'development';
}

declare global {
    var __logArr: string[] | undefined;
}
// 确保全局单例
export const LogArr = global.__logArr || (global.__logArr = []);

export function log(...args: unknown[]) {
    const str = formatDate(new Date() , "[yyyy-MM-dd hh:mm:ss] ") +  util.format(...args);

    // 将 结果转成 字符串
    if(isDevelopment()){
        console.log(str);
    }
    // 只记录1000条最新的日志
    LogArr.unshift(str);

    if(LogArr.length > 1000){
        LogArr.pop();
    }

}


export function isSalesman(user: UserInfo): boolean {
    return !!user?.Roles.find(v => v.Name.includes('销售'));
}
export function isOperator(user: UserInfo): boolean {
    return !!user?.Roles.find(v => v.Name.includes('运营'));
}
export function isBuyer(user: UserInfo): boolean {
    return !!user?.Roles.find(v => v.Name.includes('采购'));
}




export function getTokenPlusFromRequest(request: Request) {
    const Authorization = request.headers.get('Authorization');
    if (!Authorization) return null;
    const tokenPlus = Authorization.replace('Bearer ', '');
    return tokenPlus;
}

export function getDmsPlusService(request: Request) {
    const tokenPlus = getTokenPlusFromRequest(request);
    if (!tokenPlus) throw new Error('用户未授权,请重新登录');

    return new DmsPlusService(tokenPlus);
}

export async function getUserInfoFromRequest(request: Request): Promise<UserInfo> {
    const tokenPlus = getTokenPlusFromRequest(request);
    if (!tokenPlus) throw new Error('用户未授权,请重新登录');
    const service = new DmsPlusService(tokenPlus);
    if (!service) throw new Error('无法获取DmsPlus服务');
    return service.getUser();
}

export function getToday(): string {
    return formatDate(new Date());
}

export function formatDate(date: Date , fmt: string = 'yyyy-MM-dd'): string {
    date = new Date(date.toLocaleString('en-US', {
        timeZone: 'Asia/Shanghai'
    }));

    const formatters: Record<string, number> = {
        'M+': date.getMonth() + 1,
        'd+': date.getDate(),
        'h+': date.getHours(),
        'm+': date.getMinutes(),
        's+': date.getSeconds(),
        'q+': Math.floor((date.getMonth() + 3) / 3),
        'S+': date.getMilliseconds(),
    };

    if (/(y+)/.test(fmt)) {
        fmt = fmt.replace(
            RegExp.$1,
            (date.getFullYear() + '').padStart(4, '0').substr(4 - RegExp.$1.length)
        );
    }

    for (const k in formatters) {
        if (new RegExp(`(${k})`).test(fmt)) {
            const value = formatters[k];
            fmt = fmt.replace(
                RegExp.$1,
                RegExp.$1.length === 1 ? value.toString() : value.toString().padStart(2, '0')
            );
        }
    }

    return fmt;
}

export function formatZodError(error: z.ZodError): string {
  return error.issues.map(issue => {
    return `${issue.path.join('.')}: ${issue.message}`;
  }).join(';   ');
}


export function formatError(error: unknown): string {
    if(error instanceof z.ZodError) {
        return formatZodError(error);
    }

    if(error instanceof AuthError) {
        return error.message;
    }
    
    if(error instanceof Error) {
        return error.message;
    }
    return String(error || '未知错误');
}


