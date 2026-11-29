import {defineStore} from 'pinia';
import {ref} from 'vue';
import {IncidentsApi} from '../infrastructure/incidents-api.js';
import {IncidentAssembler} from '../infrastructure/incident.assembler.js';
import useShipmentsStore from '../../shipments/application/shipments.store.js';
import useNotificationsStore from './notifications.store.js';
import {apiErrorCode} from '../../shared/infrastructure/base-api.js';
const api=new IncidentsApi();
const useIncidentsStore=defineStore('incidents',()=>{
    const incidentsByShipment=ref({}),errors=ref([]);let generation=0;
    async function fetchIncidents(id){const g=generation;try{const list=IncidentAssembler.toEntitiesFromResponse(await api.getIncidents({shipmentId:id}));if(g===generation)incidentsByShipment.value={...incidentsByShipment.value,[id]:list};return list;}catch(e){errors.value.push(e);return [];}}
    async function registerIncident(shipment,incident){
        if(!shipment.acceptsTravelEvents)return {ok:false,errorCode:'not-in-transit'};
        const [first]=incident.validate();if(first)return {ok:false,errorCode:first};
        incident.shipmentId=shipment.id;
        try{
            const {data}=await api.createIncident(IncidentAssembler.toResourceFromEntity(incident));
            const created=IncidentAssembler.toEntityFromResource(data.incident);const current=incidentsByShipment.value[shipment.id]||[];const duplicated=current.some(x=>x.id===created.id);
            incidentsByShipment.value={...incidentsByShipment.value,[shipment.id]:[created,...current.filter(x=>x.id!==created.id)].sort((a,b)=>Date.parse(b.occurredAt)-Date.parse(a.occurredAt))};
            // Server already updated ETA and generated notifications. Never reapply the delay.
            await Promise.allSettled([useShipmentsStore().fetchShipmentById(shipment.id),useNotificationsStore().fetchNotifications()]);
            return {ok:true,incident:created,duplicated};
        }catch(e){errors.value.push(e);return {ok:false,errorCode:apiErrorCode(e)};}
    }
        const notificationsStore = useNotificationsStore();
        if (!shipment.acceptsTravelEvents) return {ok: false, errorCode: 'not-in-transit'};
        const [firstError] = incident.validate();
        if (firstError) return {ok: false, errorCode: firstError};
        try {
            const existingResponse = await incidentsApi.getIncidents({idempotencyKey: incident.idempotencyKey});
            const [existing] = IncidentAssembler.toEntitiesFromResponse(existingResponse);
            if (existing) return {ok: true, incident: existing, duplicated: true};
            incident.shipmentId = shipment.id;
            incident.reportedBy = iamStore.currentUserId;
            const response = await incidentsApi.createIncident(IncidentAssembler.toResourceFromEntity(incident));
            const created = IncidentAssembler.toEntityFromResource(response.data);
            await shipmentsStore.applyIncidentDelay(shipment.id, created.estimatedDelayMinutes);
            await notificationsStore.publish({
                type: NotificationType.INCIDENT,
                eventKey: `incident-${created.id}`,
                recipientIds: [shipment.buyerId, shipment.dispatcherId],
                shipmentId: shipment.id,
                shipmentCode: shipment.code,
                payload: {incidentType: created.type, estimatedDelayMinutes: created.estimatedDelayMinutes}
            });
            const current = incidentsByShipment.value[shipment.id] || [];
            incidentsByShipment.value = {...incidentsByShipment.value, [shipment.id]: [created, ...current]};
            return {ok: true, incident: created, duplicated: false};
        } catch (error) {
            errors.value.push(error);
            return {ok: false, errorCode: 'network'};
        }
    }

    /** Clears cached data when the session is closed. */
    function reset() {
        incidentsByShipment.value = {};
        errors.value = [];
    }

    return {incidentsByShipment, errors, fetchIncidents, registerIncident, reset};
});

export default useIncidentsStore;
