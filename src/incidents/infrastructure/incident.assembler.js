import {Incident} from '../domain/model/incident.entity.js';
import {extractCollection} from '../../shared/infrastructure/response.util.js';
export class IncidentAssembler {
    static toEntityFromResource(resource){return new Incident({...resource});}
    static toEntitiesFromResponse(response){return extractCollection(response,'incidents').map(r=>this.toEntityFromResource(r));}
    static toResourceFromEntity(i){return {shipmentId:i.shipmentId,type:i.type,description:i.description.trim(),estimatedDelayMinutes:i.estimatedDelayMinutes,occurredAt:i.occurredAt,idempotencyKey:i.idempotencyKey};}
}
