import {Vehicle} from '../domain/model/vehicle.entity.js';
import {extractCollection} from '../../shared/infrastructure/response.util.js';
export class VehicleAssembler {
    static toEntityFromResource(resource){return new Vehicle({...resource});}
    static toEntitiesFromResponse(response){return extractCollection(response,'vehicles').map(r=>this.toEntityFromResource(r));}
    static toResourceFromEntity(v){return {plate:v.plate,brand:v.brand.trim(),model:v.model.trim(),year:Number(v.year),capacityTons:Number(v.capacityTons),bodyType:v.bodyType,status:v.status};}
}
