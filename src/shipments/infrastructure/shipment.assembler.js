import {Shipment} from '../domain/model/shipment.entity.js';
import {extractCollection} from '../../shared/infrastructure/response.util.js';
export class ShipmentAssembler {
    static toEntityFromResource(resource){return new Shipment({...resource});}
    static toEntitiesFromResponse(response){return extractCollection(response,'shipments').map(resource=>this.toEntityFromResource(resource));}
    static toResourceFromEntity(s){return {buyerId:s.buyerId,cargoType:s.cargoType,cargoDescription:(s.cargoDescription||'').trim(),weightTons:Number(s.weightTons),originId:s.originId,destinationId:s.destinationId,vehicleId:s.vehicleId,driverId:s.driverId,plannedDepartureAt:s.plannedDepartureAt,estimatedArrivalAt:s.estimatedArrivalAt};}
}
