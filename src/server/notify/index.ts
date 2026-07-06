import {OaOrderAudited} from "./oa-order-audited" ;

export class NotifyResult {
    success!: boolean;
    message!: string;
    data?: any;
}

export function notifySuccess(message: string, data?: any) {
    return {
        success: true,
        message,
        data,
    }
}

export function notifyFailed(message: string, data?: any) {
    return {
        success: false,
        message,
        data,
    }
}

export { 
    OaOrderAudited , 
};
