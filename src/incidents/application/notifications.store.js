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
     * @param {Object} event - Domain event.
     * @param {string} event.type - Notification type.
     * @param {string} event.eventKey - Unique event key.
     * @param {number[]} event.recipientIds - Participants of the shipment.
     * @param {number} event.shipmentId - Shipment identifier.
     * @param {string} event.shipmentCode - Shipment code.
     * @param {Object} event.payload - Data for the translated message.
     * @returns {Promise<void>}
     */
    async function publish({type, eventKey, recipientIds, shipmentId, shipmentCode, payload}) {
        const uniqueRecipients = [...new Set(recipientIds.filter(id => id != null))];
        for (const recipientId of uniqueRecipients) {
            try {
                const existing = await incidentsApi.getNotifications({recipientId, eventKey});
                if (NotificationAssembler.toEntitiesFromResponse(existing).length) continue;
                const response = await incidentsApi.createNotification({
                    recipientId, shipmentId, shipmentCode, type, eventKey, payload,
                    createdAt: new Date().toISOString(), isRead: false, readAt: null
                });
                if (recipientId === iamStore.currentUserId) {
                    notifications.value.unshift(NotificationAssembler.toEntityFromResource(response.data));
                }
            } catch (error) {
                errors.value.push(error);
            }
        }
    }

    /** Clears cached notifications (on sign-out). */
    function reset() {
        notifications.value = [];
        notificationsLoaded.value = false;
        errors.value = [];
    }

    return {notifications, notificationsLoaded, errors, unreadCount, fetchNotifications, markAsRead, markAllAsRead, publish, reset};
});

export default useNotificationsStore;
