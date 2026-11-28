import {defineStore} from 'pinia';
import {computed, ref} from 'vue';
import {ShipmentsApi} from '../infrastructure/shipments-api.js';
import {ShipmentAssembler} from '../infrastructure/shipment.assembler.js';
import {StatusChangeAssembler} from '../infrastructure/status-change.assembler.js';
import {LocationAssembler} from '../infrastructure/location.assembler.js';
import {ShipmentStatus} from '../domain/model/shipment-status.js';
import {ShipmentFilter} from '../domain/model/shipment-filter.js';
import useIamStore from '../../iam/application/iam.store.js';
import useFleetStore from '../../fleet/application/fleet.store.js';
import useNotificationsStore from '../../incidents/application/notifications.store.js';
import {apiErrorCode} from '../../shared/infrastructure/base-api.js';
const api=new ShipmentsApi();
const useShipmentsStore=defineStore('shipments',()=>{
    const iamStore=useIamStore(),fleetStore=useFleetStore(),notificationsStore=useNotificationsStore();
    const shipments=ref([]),locations=ref([]),vehiclePlates=ref({}),shipmentsLoaded=ref(false),errors=ref([]),filter=ref(new ShipmentFilter());
    const activeShipments=computed(()=>shipments.value.filter(s=>s.isActive));
    const filteredShipments=computed(()=>filter.value.hasInvertedRange?[]:shipments.value.filter(s=>filter.value.matches(s,vehiclePlates.value[s.vehicleId])));
    const countByStatus=computed(()=>shipments.value.reduce((c,s)=>{c[s.status]=(c[s.status]||0)+1;return c;},{}));
    function upsertLocal(s){const i=shipments.value.findIndex(x=>x.id===s.id);if(i<0)shipments.value.unshift(s);else shipments.value[i]=s;}
    async function fetchLocations(){if(locations.value.length)return;try{locations.value=LocationAssembler.toEntitiesFromResponse(await api.getLocations());}catch(e){errors.value.push(e);}}
    function getLocationById(id){return locations.value.find(x=>x.id===id);}
    let generation=0;
    async function fetchShipments(){
        const ticket=++generation, actor=iamStore.currentUserId;if(!actor)return;
        try{
            const scope=iamStore.isBuyer?{buyerId:actor}:{dispatcherId:actor};
            const all=new Map();let page=1,totalPages=1;
            do {const res=await api.getShipments({...scope,page,pageSize:100,_sort:'plannedDepartureAt',_order:'desc'});for(const s of ShipmentAssembler.toEntitiesFromResponse(res))all.set(s.id,s);totalPages=res.data.totalPages??1;page++;}while(page<=totalPages);
            if(ticket!==generation||actor!==iamStore.currentUserId)return;
            shipments.value=[...all.values()];
            const vehicles=await fleetStore.fetchVehiclesByIds(shipments.value.map(s=>s.vehicleId));
            if(ticket===generation&&actor===iamStore.currentUserId)vehiclePlates.value=Object.fromEntries(vehicles.map(v=>[v.id,v.plate]));
        }catch(e){errors.value.push(e);}finally{if(ticket===generation)shipmentsLoaded.value=true;}
    }
    async function fetchShipmentById(id){try{const s=ShipmentAssembler.toEntityFromResource((await api.getShipmentById(Number(id))).data);if(s.dispatcherId!==iamStore.currentUserId&&s.buyerId!==iamStore.currentUserId)return null;upsertLocal(s);return s;}catch(e){errors.value.push(e);return null;}}
    async function refreshEffects(){await Promise.allSettled([fleetStore.fetchVehicles(),fleetStore.fetchDrivers(),notificationsStore.fetchNotifications()]);}
    async function createShipment(draft){
        const vehicle=fleetStore.getVehicleById(draft.vehicleId),[firstError]=draft.validateForCreation(vehicle);if(firstError)return {ok:false,errorCode:firstError};
        try{const s=ShipmentAssembler.toEntityFromResource((await api.createShipment(ShipmentAssembler.toResourceFromEntity(draft))).data);upsertLocal(s);if(vehicle)vehiclePlates.value={...vehiclePlates.value,[s.vehicleId]:vehicle.plate};await refreshEffects();return {ok:true,shipment:s};}catch(e){errors.value.push(e);return {ok:false,errorCode:apiErrorCode(e)};}
    }
    async function applyTransition(s,status,reason=null){
        if(s.dispatcherId!==iamStore.currentUserId)return {ok:false,errorCode:'forbidden'};
        if(!Number.isInteger(s.version)){await fetchShipmentById(s.id);return {ok:false,errorCode:'concurrent-update-retry'};}
        try{const updated=ShipmentAssembler.toEntityFromResource((await api.patchShipment(s.id,{status,expectedVersion:s.version,...(reason===null?{}:{cancellationReason:reason.trim()})})).data);upsertLocal(updated);await refreshEffects();return {ok:true,shipment:updated};}
        catch(e){errors.value.push(e);if(e.response?.status===409)await fetchShipmentById(s.id);return {ok:false,errorCode:apiErrorCode(e)};}
    }
    const startTransit=s=>applyTransition(s,ShipmentStatus.IN_TRANSIT);
    const markAsDelivered=s=>applyTransition(s,ShipmentStatus.DELIVERED);
    const cancelShipment=(s,reason)=>reason?.trim()?applyTransition(s,ShipmentStatus.CANCELLED,reason):Promise.resolve({ok:false,errorCode:'reason-required'});
    // Compatibility methods only refresh; server owns ETA and audit timestamps.
    async function applyIncidentDelay(id){const s=await fetchShipmentById(id);return s?{ok:true,shipment:s}:{ok:false,errorCode:'not-found'};}
    async function touchShipment(id){await fetchShipmentById(id);}
    async function fetchStatusChanges(id){try{return StatusChangeAssembler.toEntitiesFromResponse(await api.getStatusChanges(id));}catch(e){errors.value.push(e);return [];}}
    function setFilter(criteria){filter.value=new ShipmentFilter(criteria);}
    function clearFilter(){filter.value=new ShipmentFilter();}
    function reset(){generation++;shipments.value=[];locations.value=[];vehiclePlates.value={};shipmentsLoaded.value=false;errors.value=[];clearFilter();}
    return {shipments,locations,vehiclePlates,shipmentsLoaded,errors,filter,activeShipments,filteredShipments,countByStatus,fetchLocations,getLocationById,fetchShipments,fetchShipmentById,createShipment,startTransit,markAsDelivered,cancelShipment,applyIncidentDelay,touchShipment,fetchStatusChanges,setFilter,clearFilter,reset};
});
export default useShipmentsStore;
