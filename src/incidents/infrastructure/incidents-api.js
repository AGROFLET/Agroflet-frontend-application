import {BaseApi} from '../../shared/infrastructure/base-api.js';
export class IncidentsApi extends BaseApi {
    getIncidents(params){return this.http.get('/incidents',{params:{...params,_sort:'occurredAt',_order:'desc'}});}
    createIncident(resource){return this.http.post(`/shipments/${resource.shipmentId}/incidents`,resource);}
    getNotifications(params={}){return this.http.get('/notifications',{params:{...params,_sort:'createdAt',_order:'desc'}});}
    patchNotification(id,changes){return this.http.patch(`/notifications/${id}`,{isRead:changes.isRead});}
    markAsRead(id){return this.http.patch(`/notifications/${id}/read`);}
}
