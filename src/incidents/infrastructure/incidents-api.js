import {BaseApi} from '../../shared/infrastructure/base-api.js';
export class IncidentsApi extends BaseApi {
    getIncidents(params){return this.http.get('/incidents',{params:{...params,_sort:'occurredAt',_order:'desc'}});}
    createIncident(resource){return this.http.post(`/shipments/${resource.shipmentId}/incidents`,resource);}
     * @param {Object} resource - Incident resource.
     * @returns {Promise<import('axios').AxiosResponse>} Created incident response.
     */
    createIncident(resource) {
        return this.#incidentsEndpoint.create(resource);
    }

    /**
     * @param {Object} params - Filters (recipientId, eventKey).
     * @returns {Promise<import('axios').AxiosResponse>} Notifications response sorted by createdAt desc.
     */
    getNotifications(params) {
        return this.#notificationsEndpoint.getAll({...params, _sort: 'createdAt', _order: 'desc'});
    }

    /**
     * @param {Object} resource - Notification resource.
     * @returns {Promise<import('axios').AxiosResponse>} Created notification response.
     */
    createNotification(resource) {
        return this.#notificationsEndpoint.create(resource);
    }

    /**
     * @param {number} id - Notification identifier.
     * @param {Object} changes - Partial resource.
     * @returns {Promise<import('axios').AxiosResponse>} Updated notification response.
     */
    patchNotification(id, changes) {
        return this.#notificationsEndpoint.patch(id, changes);
    }
}
