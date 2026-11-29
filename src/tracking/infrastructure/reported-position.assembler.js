import {ReportedPosition} from '../domain/model/reported-position.entity.js';
import {extractCollection} from '../../shared/infrastructure/response.util.js';
export class ReportedPositionAssembler {
    static toEntityFromResource(resource){return new ReportedPosition({...resource});}
    static toEntitiesFromResponse(response){return extractCollection(response,'positions').map(r=>this.toEntityFromResource(r));}
    static toResourceFromEntity(p){return {shipmentId:p.shipmentId,latitude:p.latitude,longitude:p.longitude,reportedAt:p.reportedAt,source:p.source,isDemo:false,note:(p.note||'').trim(),eventId:p.eventId};}
}
