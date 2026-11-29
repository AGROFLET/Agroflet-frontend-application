import {defineStore} from 'pinia';
import {computed,ref} from 'vue';
import {FleetApi} from '../infrastructure/fleet-api.js';
import {VehicleAssembler} from '../infrastructure/vehicle.assembler.js';
import {DriverAssembler} from '../infrastructure/driver.assembler.js';
import useIamStore from '../../iam/application/iam.store.js';
import {apiErrorCode} from '../../shared/infrastructure/base-api.js';
const api=new FleetApi();
const useFleetStore=defineStore('fleet',()=>{
    const iamStore=useIamStore(),vehicles=ref([]),drivers=ref([]),vehiclesLoaded=ref(false),driversLoaded=ref(false),errors=ref([]);let generation=0;
    const availableVehicles=computed(()=>vehicles.value.filter(v=>v.isAvailable)),availableDrivers=computed(()=>drivers.value.filter(d=>d.isAvailable));
    const getVehicleById=id=>vehicles.value.find(v=>v.id===Number(id));
    function upsert(list,item){const i=list.value.findIndex(x=>x.id===item.id);if(i<0)list.value.push(item);else list.value[i]=item;}
    async function fetchVehicles(){const g=generation;try{const res=await api.getVehicles({dispatcherId:iamStore.currentUserId});if(g===generation)vehicles.value=VehicleAssembler.toEntitiesFromResponse(res);}catch(e){errors.value.push(e);}finally{if(g===generation)vehiclesLoaded.value=true;}}
    async function fetchDrivers(){const g=generation;try{const res=await api.getDrivers({dispatcherId:iamStore.currentUserId});if(g===generation)drivers.value=DriverAssembler.toEntitiesFromResponse(res);}catch(e){errors.value.push(e);}finally{if(g===generation)driversLoaded.value=true;}}
    async function fetchVehiclesByIds(ids){const unique=[...new Set(ids.filter(id=>id!=null))];if(!unique.length)return [];try{const chunks=[];for(let i=0;i<unique.length;i+=50)chunks.push(unique.slice(i,i+50));return (await Promise.all(chunks.map(async id=>VehicleAssembler.toEntitiesFromResponse(await api.getVehicles({id}))))).flat();}catch(e){errors.value.push(e);return [];}}
    async function findVehicleById(id){try{return VehicleAssembler.toEntityFromResource((await api.getVehicleById(id)).data);}catch{return null;}}
    async function findDriverById(id){try{return DriverAssembler.toEntityFromResource((await api.getDriverById(id)).data);}catch{return null;}}
    async function addVehicle(v){const [first]=v.validate();if(first)return {ok:false,errorCode:first};try{if(VehicleAssembler.toEntitiesFromResponse(await api.getVehicles({dispatcherId:iamStore.currentUserId,plate:v.plate})).length)return {ok:false,errorCode:'plate-duplicated'};const body=VehicleAssembler.toResourceFromEntity(v);delete body.status;const item=VehicleAssembler.toEntityFromResource((await api.createVehicle(body)).data);upsert(vehicles,item);return {ok:true};}catch(e){errors.value.push(e);return {ok:false,errorCode:apiErrorCode(e)};}}
    async function updateVehicle(v){const [first]=v.validate();if(first)return {ok:false,errorCode:first};try{const duplicates=VehicleAssembler.toEntitiesFromResponse(await api.getVehicles({dispatcherId:iamStore.currentUserId,plate:v.plate}));if(duplicates.some(x=>x.id!==v.id))return {ok:false,errorCode:'plate-duplicated'};const item=VehicleAssembler.toEntityFromResource((await api.patchVehicle(v.id,VehicleAssembler.toResourceFromEntity(v))).data);upsert(vehicles,item);return {ok:true};}catch(e){errors.value.push(e);if(e.response?.status===409)await fetchVehicles();return {ok:false,errorCode:apiErrorCode(e)};}}
    async function addDriver(d){const [first]=d.validate();if(first)return {ok:false,errorCode:first};try{if(DriverAssembler.toEntitiesFromResponse(await api.getDrivers({dispatcherId:iamStore.currentUserId,dni:d.dni})).length)return {ok:false,errorCode:'dni-duplicated'};const body=DriverAssembler.toResourceFromEntity(d);delete body.status;const item=DriverAssembler.toEntityFromResource((await api.createDriver(body)).data);upsert(drivers,item);return {ok:true};}catch(e){errors.value.push(e);return {ok:false,errorCode:apiErrorCode(e)};}}
    async function checkAvailability(vehicleId,driverId){const [v,d]=await Promise.all([findVehicleById(vehicleId),findDriverById(driverId)]);if(!v?.isAvailable)return {ok:false,errorCode:'vehicle-unavailable'};if(!d?.isAvailable)return {ok:false,errorCode:'driver-unavailable'};return {ok:true};}
    /** Marks resources as in route when the shipment starts. */
    const lockResourcesInRoute = (vehicleId, driverId) =>
        setResourcesStatus(vehicleId, VehicleStatus.IN_ROUTE, driverId, DriverStatus.ASSIGNED);
    /** Releases resources when the shipment is delivered or cancelled. */
    const releaseResources = (vehicleId, driverId) =>
        setResourcesStatus(vehicleId, VehicleStatus.AVAILABLE, driverId, DriverStatus.AVAILABLE);

    /** Clears the cached fleet (on sign-out). */
    function reset() {
        vehicles.value = [];
        drivers.value = [];
        vehiclesLoaded.value = false;
        driversLoaded.value = false;
        errors.value = [];
    }

    return {
        vehicles,
        drivers,
        vehiclesLoaded,
        driversLoaded,
        errors,
        availableVehicles,
        availableDrivers,
        fetchVehicles,
        fetchVehiclesByIds,
        getVehicleById,
        addVehicle,
        updateVehicle,
        fetchDrivers,
        addDriver,
        findDriverById,
        findVehicleById,
        checkAvailability,
        reserveResources,
        lockResourcesInRoute,
        releaseResources,
        reset
    };
});

export default useFleetStore;
