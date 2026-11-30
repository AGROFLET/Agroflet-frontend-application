import {ACTIVE_SHIPMENT_STATUSES, ShipmentStatus, TERMINAL_SHIPMENT_STATUSES} from './shipment-status.js';
export class ShipmentTransitionError extends Error{constructor(code){super(code);this.name='ShipmentTransitionError';this.code=code;}}
export class Shipment {
    constructor({id=null,code='',dispatcherId=null,buyerId=null,cargoType='potato',cargoDescription='',weightTons=0,originId=null,destinationId=null,vehicleId=null,driverId=null,status=ShipmentStatus.PLANNED,plannedDepartureAt=null,estimatedArrivalAt=null,actualDepartureAt=null,deliveredAt=null,cancelledAt=null,cancellationReason=null,createdAt=null,updatedAt=null,version=null}){
        Object.assign(this,{id,code,dispatcherId,buyerId,cargoType,cargoDescription,weightTons:Number(weightTons),originId,destinationId,vehicleId,driverId,status,plannedDepartureAt,estimatedArrivalAt,actualDepartureAt,deliveredAt,cancelledAt,cancellationReason,createdAt,updatedAt,version});
    }
    get isActive(){return ACTIVE_SHIPMENT_STATUSES.includes(this.status);}
    get isTerminal(){return TERMINAL_SHIPMENT_STATUSES.includes(this.status);}
    get canStartTransit(){return this.status===ShipmentStatus.PLANNED;}
    get canBeDelivered(){return this.status===ShipmentStatus.IN_TRANSIT;}
    get canBeCancelled(){return this.isActive;}
    get acceptsTravelEvents(){return this.status===ShipmentStatus.IN_TRANSIT;}
    validateForCreation(vehicle){
        const errors=[];
        if(!this.buyerId)errors.push('buyer-required');if(!this.originId)errors.push('origin-required');if(!this.destinationId)errors.push('destination-required');
        if(this.originId&&this.originId===this.destinationId)errors.push('same-origin-destination');
        if(!(this.weightTons>0))errors.push('weight-positive');if(vehicle&&this.weightTons>vehicle.capacityTons)errors.push('weight-exceeds-capacity');
        if(!this.vehicleId)errors.push('vehicle-required');if(!this.driverId)errors.push('driver-required');if(!this.plannedDepartureAt)errors.push('departure-required');if(!this.estimatedArrivalAt)errors.push('arrival-required');
        if(this.plannedDepartureAt&&this.estimatedArrivalAt&&new Date(this.estimatedArrivalAt)<=new Date(this.plannedDepartureAt))errors.push('arrival-before-departure');
        return errors;
    }
    startTransit(at=new Date()){if(!this.canStartTransit)throw new ShipmentTransitionError('invalid-transition');this.status=ShipmentStatus.IN_TRANSIT;this.actualDepartureAt=this.updatedAt=at.toISOString();}
    markAsDelivered(at=new Date()){if(!this.canBeDelivered)throw new ShipmentTransitionError('invalid-transition');this.status=ShipmentStatus.DELIVERED;this.deliveredAt=this.updatedAt=at.toISOString();}
    cancel(reason,at=new Date()){if(!this.canBeCancelled)throw new ShipmentTransitionError('invalid-transition');if(!reason?.trim())throw new ShipmentTransitionError('reason-required');this.status=ShipmentStatus.CANCELLED;this.cancellationReason=reason.trim();this.cancelledAt=this.updatedAt=at.toISOString();}
    applyDelay(minutes,at=new Date()){if(!this.acceptsTravelEvents)throw new ShipmentTransitionError('not-in-transit');this.estimatedArrivalAt=new Date(new Date(this.estimatedArrivalAt||at).getTime()+Math.max(0,Number(minutes)||0)*60000).toISOString();this.updatedAt=at.toISOString();}
}
