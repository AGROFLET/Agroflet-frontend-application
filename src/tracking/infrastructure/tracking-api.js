import {BaseApi} from '../../shared/infrastructure/base-api.js';
export class TrackingApi extends BaseApi {
    getPositions(shipmentId){return this.http.get('/positions',{params:{shipmentId,_sort:'reportedAt',_order:'asc'}});}
    createPosition(resource){return this.http.post(`/shipments/${resource.shipmentId}/positions`,resource);}
    getPlannedRoute(id){return this.http.get(`/shipments/${id}/planned-route`);}
}
