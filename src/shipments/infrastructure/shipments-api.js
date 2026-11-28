import {BaseApi} from '../../shared/infrastructure/base-api.js';
export class ShipmentsApi extends BaseApi {
    getShipments(params={}) {return this.http.get('/shipments',{params});}
    getShipmentById(id){return this.http.get(`/shipments/${id}`);}
    createShipment(resource){return this.http.post('/shipments',resource);}
    patchShipment(id,changes){return this.http.patch(`/shipments/${id}/status`,changes);}
    getStatusChanges(id){return this.http.get(`/shipments/${id}/status-history`);}
    getLocations(){return this.http.get('/locations');}
}
