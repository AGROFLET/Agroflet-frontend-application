import {defineStore} from 'pinia';
import {computed,ref,watch} from 'vue';
import {IncidentsApi} from '../infrastructure/incidents-api.js';
import {NotificationAssembler} from '../infrastructure/notification.assembler.js';
import useIamStore from '../../iam/application/iam.store.js';
const api=new IncidentsApi();
const useNotificationsStore=defineStore('notifications',()=>{
    const iamStore=useIamStore(),notifications=ref([]),notificationsLoaded=ref(false),errors=ref([]);
    const unreadCount=computed(()=>notifications.value.filter(n=>!n.isRead).length);let timer=null,seq=0;
    async function fetchNotifications(){
        const actor=iamStore.currentUserId;if(!actor)return;const request=++seq;
        try{const res=await api.getNotifications({recipientId:actor});if(request===seq&&actor===iamStore.currentUserId)notifications.value=NotificationAssembler.toEntitiesFromResponse(res);}
        catch(e){if(request===seq)errors.value.push(e);}finally{if(request===seq)notificationsLoaded.value=true;}
    }
    async function markAsRead(n){if(n.isRead)return;const actor=iamStore.currentUserId;try{const updated=NotificationAssembler.toEntityFromResource((await api.markAsRead(n.id)).data);if(actor!==iamStore.currentUserId)return;seq++;const i=notifications.value.findIndex(x=>x.id===updated.id);if(i>=0)notifications.value[i]=updated;}catch(e){errors.value.push(e);}}
    async function markAllAsRead(){await Promise.all(notifications.value.filter(n=>!n.isRead).map(markAsRead));await fetchNotifications();}
    function stop(){if(timer!==null){clearInterval(timer);timer=null;}}
    function reset(){stop();seq++;notifications.value=[];notificationsLoaded.value=false;errors.value=[];}
    watch(()=>iamStore.currentUserId,id=>{reset();if(id){void fetchNotifications();timer=setInterval(()=>{if(typeof document==='undefined'||!document.hidden)void fetchNotifications();},30000);}} ,{immediate:true});
    return {notifications,notificationsLoaded,errors,unreadCount,fetchNotifications,markAsRead,markAllAsRead,reset};
});
export default useNotificationsStore;
