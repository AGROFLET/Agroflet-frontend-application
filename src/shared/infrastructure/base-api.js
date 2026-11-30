import axios from 'axios';
import {iamInterceptor} from '../../iam/infrastructure/iam.interceptor.js';
import {clearSession} from '../../iam/infrastructure/session.storage.js';
const platformApi=import.meta.env.VITE_AGROFLET_PLATFORM_API_URL;
export function apiErrorCode(error){
    const status=error?.response?.status;
    return error?.response?.data?.code || ({400:'validation-error',401:'invalid-credentials',403:'forbidden',404:'not-found',409:'concurrent-update-retry',429:'rate-limit',503:'network'}[status]) || 'network';
}
export class BaseApi {
    #http;
    constructor(){
        this.#http=axios.create({baseURL:platformApi,timeout:60000,paramsSerializer:{indexes:null},headers:{'Content-Type':'application/json'}});
        this.#http.interceptors.request.use(iamInterceptor);
        this.#http.interceptors.response.use(response=>response,error=>{
            error.code=apiErrorCode(error);
            const url=String(error.config?.url||'');
            const authorization=error.config?.headers?.Authorization||error.config?.headers?.authorization;
            if(error.response?.status===401 && authorization && !url.startsWith('/auth/') && typeof window!=='undefined'){
                clearSession();
                window.location.replace(`${import.meta.env.BASE_URL}iam/sign-in`);
            }
            return Promise.reject(error);
        });
    }
    get http(){return this.#http;}
}
