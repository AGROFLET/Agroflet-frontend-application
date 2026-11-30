const SESSION_KEY='agroflet.session';
export function saveSession(session){localStorage.setItem(SESSION_KEY,JSON.stringify(session));}
export function clearSession(){localStorage.removeItem(SESSION_KEY);}
export function loadSession(){
    try {
        const s=JSON.parse(localStorage.getItem(SESSION_KEY)||'null');
        if(!s)return null;
        if(typeof s.accessToken!=='string'||s.accessToken.split('.').length!==3||!Number.isFinite(s.expiresAt)||s.expiresAt<=Date.now()){clearSession();return null;}
        return s;
    }catch{clearSession();return null;}
}
