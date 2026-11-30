import {defineStore} from 'pinia';
import {ref} from 'vue';
import {TrackingApi} from '../infrastructure/tracking-api.js';
import {ReportedPositionAssembler} from '../infrastructure/reported-position.assembler.js';
import {PlannedRoute} from '../domain/model/planned-route.entity.js';
import useIamStore from '../../iam/application/iam.store.js';
import useShipmentsStore from '../../shipments/application/shipments.store.js';
import {apiErrorCode} from '../../shared/infrastructure/base-api.js';
const api=new TrackingApi();
const useTrackingStore=defineStore('tracking',()=>{
    const iamStore=useIamStore(),positionsByShipment=ref({}),routes=ref({}),errors=ref([]);
    const routeRequests=new Map(),pendingEvents=new Map();let generation=0;
    async function fetchRoute(id){
        if(routeRequests.has(id))return routeRequests.get(id);
        const g=generation;const p=(async()=>{try{const {data}=await api.getPlannedRoute(id);if(g===generation)routes.value={...routes.value,[id]:data};}catch(e){if(g===generation){errors.value.push(e);routes.value={...routes.value,[id]:{status:'unavailable',reason:'network'}};}}finally{if(g===generation)routeRequests.delete(id);}})();routeRequests.set(id,p);return p;
    }
    async function fetchPositions(shipmentIds){
        const ids=[...new Set(shipmentIds)];if(!ids.length)return;const g=generation,actor=iamStore.currentUserId;
        try{const response=await api.getPositions(ids);if(g!==generation||actor!==iamStore.currentUserId)return;const grouped=Object.fromEntries(ids.map(id=>[id,[]]));for(const p of ReportedPositionAssembler.toEntitiesFromResponse(response))grouped[p.shipmentId]?.push(p);positionsByShipment.value={...positionsByShipment.value,...grouped};}catch(e){if(g===generation)errors.value.push(e);}
        if(g===generation)await Promise.allSettled(ids.filter(id=>!routes.value[id]||routes.value[id].status==='unavailable').map(fetchRoute));
    }
    function getLastPosition(id){return (positionsByShipment.value[id]||[]).at(-1)||null;}
    function getPlannedRoute(s){const store=useShipmentsStore();const toPoint=l=>l?{latitude:l.latitude,longitude:l.longitude,label:l.label}:null;return new PlannedRoute({origin:toPoint(store.getLocationById(s.originId)),destination:toPoint(store.getLocationById(s.destinationId)),...routes.value[s.id]});}
    async function registerPosition(s,p){
        if(!s.acceptsTravelEvents)return {ok:false,errorCode:'not-in-transit'};const [first]=p.validate();if(first)return {ok:false,errorCode:first};
        p.shipmentId=s.id;const key=JSON.stringify([iamStore.currentUserId,s.id,p.latitude,p.longitude,p.reportedAt,p.source,(p.note||'').trim()]);
        if(!pendingEvents.has(key))pendingEvents.set(key,globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`);
        p.eventId=pendingEvents.get(key);
        try{const created=ReportedPositionAssembler.toEntityFromResource((await api.createPosition(ReportedPositionAssembler.toResourceFromEntity(p))).data);const current=(positionsByShipment.value[s.id]||[]).filter(x=>x.id!==created.id);positionsByShipment.value={...positionsByShipment.value,[s.id]:[...current,created].sort((a,b)=>Date.parse(a.reportedAt)-Date.parse(b.reportedAt)||a.id-b.id)};pendingEvents.delete(key);await useShipmentsStore().fetchShipmentById(s.id);return {ok:true};}catch(e){errors.value.push(e);return {ok:false,errorCode:apiErrorCode(e)};}
    }
    function reset(){generation++;positionsByShipment.value={};routes.value={};errors.value=[];routeRequests.clear();pendingEvents.clear();}
    return {positionsByShipment,routes,errors,fetchPositions,getLastPosition,getPlannedRoute,registerPosition,reset};
});
export default useTrackingStore;
