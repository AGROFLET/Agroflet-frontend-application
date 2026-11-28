import {Driver} from '../domain/model/driver.entity.js';
import {extractCollection} from '../../shared/infrastructure/response.util.js';
export class DriverAssembler {
    static toEntityFromResource(resource){return new Driver({...resource});}
    static toEntitiesFromResponse(response){return extractCollection(response,'drivers').map(r=>this.toEntityFromResource(r));}
    static toResourceFromEntity(v){return {firstName:v.firstName.trim(),lastName:v.lastName.trim(),dni:v.dni,licenseNumber:v.licenseNumber,licenseCategory:v.licenseCategory,phone:v.phone,status:v.status};}
}
