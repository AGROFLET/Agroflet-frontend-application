import {useRouter} from 'vue-router';
import useIamStore from '../../application/iam.store.js';
import useFleetStore from '../../../fleet/application/fleet.store.js';
import useShipmentsStore from '../../../shipments/application/shipments.store.js';
import useTrackingStore from '../../../tracking/application/tracking.store.js';
import useIncidentsStore from '../../../incidents/application/incidents.store.js';
import useNotificationsStore from '../../../incidents/application/notifications.store.js';
export function useSignOut(){
    const router=useRouter(), iamStore=useIamStore(), fleetStore=useFleetStore(), shipmentsStore=useShipmentsStore(), trackingStore=useTrackingStore(), incidentsStore=useIncidentsStore(), notificationsStore=useNotificationsStore();
    async function signOut(){
        await iamStore.signOut();
        await router.push({name:'iam-sign-in'});
        fleetStore.reset();shipmentsStore.reset();trackingStore.reset();incidentsStore.reset();notificationsStore.reset();
    }
    return {signOut};
}
