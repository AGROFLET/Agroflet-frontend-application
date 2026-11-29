import {defineStore} from 'pinia';
import {computed, ref} from 'vue';
import {IamApi} from '../infrastructure/iam-api.js';
import {clearSession, loadSession, saveSession} from '../infrastructure/session.storage.js';
import {UserType} from '../domain/model/user-type.js';
import {setLocale} from '../../i18n.js';
const iamApi = new IamApi();
const useIamStore = defineStore('iam', () => {
    const currentUser=ref(null), accessToken=ref(null), errors=ref([]), sessionRestored=ref(false), buyers=ref([]);
    const isSignedIn=computed(()=>!!currentUser.value && !!accessToken.value);
    const isDispatcher=computed(()=>currentUser.value?.userType===UserType.DISPATCHER);
    const isBuyer=computed(()=>currentUser.value?.userType===UserType.BUYER);
    const currentUserId=computed(()=>currentUser.value?.id ?? null);
    let restoring;
    function clearLocal() { currentUser.value=null; accessToken.value=null; buyers.value=[]; clearSession(); }
    async function restoreSession() {
        if (restoring) return restoring;
        if (sessionRestored.value) return;
        restoring=(async()=>{
            const session=loadSession();
            try { if (session) { const user=await iamApi.getProfile(); currentUser.value=user; accessToken.value=session.accessToken; if(user.preferredLanguage) setLocale(user.preferredLanguage); } }
            catch(error){ clearLocal(); errors.value.push(error); }
            finally { sessionRestored.value=true; }
        })();
        try { await restoring; } finally { restoring=null; }
    }
    async function signIn(command) {
        errors.value=[]; clearLocal();
        try {
            const resource=await iamApi.signIn(command);
            saveSession({userId:resource.id, accessToken:resource.accessToken, expiresAt:Date.now()+resource.expiresIn*1000});
            currentUser.value=await iamApi.getProfile(); accessToken.value=resource.accessToken;
            if(currentUser.value.preferredLanguage) setLocale(currentUser.value.preferredLanguage);
            return true;
        } catch(error) { clearLocal(); errors.value.push(error); return false; }
    }
    async function signUp(command) { errors.value=[]; try { await iamApi.signUp(command); return true; } catch(e){errors.value.push(e);return false;} }
    async function signOut() { try { if(loadSession()) await iamApi.signOut(); } catch(e){errors.value.push(e);} finally {clearLocal();} }
    async function updateProfile(command) { errors.value=[];try { currentUser.value=await iamApi.updateProfile(currentUserId.value,command); setLocale(currentUser.value.preferredLanguage);return true;}catch(e){errors.value.push(e);return false;} }
    async function savePreferredLanguage(locale) { if(!isSignedIn.value||currentUser.value.preferredLanguage===locale)return;try{currentUser.value=await iamApi.updateProfile(currentUserId.value,{preferredLanguage:locale});}catch(e){errors.value.push(e);} }
    async function changePassword(command){errors.value=[];try{await iamApi.changePassword(currentUserId.value,command);return true;}catch(e){errors.value.push(e);return false;} }
    async function requestPasswordReset(email){errors.value=[];try{return await iamApi.requestPasswordReset(email);}catch(e){errors.value.push(e);return null;} }
    async function resetPassword(token,newPassword){errors.value=[];try{await iamApi.resetPassword(token,newPassword);return true;}catch(e){errors.value.push(e);return false;} }
    async function fetchBuyers(){try{buyers.value=await iamApi.getUsersByType(UserType.BUYER);}catch(e){errors.value.push(e);} }
    async function findUserById(id){try{return await iamApi.getUserById(id);}catch{return null;} }
    return {currentUser,accessToken,errors,buyers,sessionRestored,isSignedIn,isDispatcher,isBuyer,currentUserId,restoreSession,signIn,signUp,signOut,updateProfile,savePreferredLanguage,changePassword,requestPasswordReset,resetPassword,fetchBuyers,findUserById};
});
export default useIamStore;
