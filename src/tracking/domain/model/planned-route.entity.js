export class PlannedRoute {
    constructor({origin,destination,status='loading',geometry=null,distanceMeters=null,durationSeconds=null,reason=null}){Object.assign(this,{origin,destination,status,geometry,distanceMeters,durationSeconds,reason});}
    get isAvailable(){const valid=p=>p&&Number.isFinite(p.latitude)&&Number.isFinite(p.longitude);return valid(this.origin)&&valid(this.destination);}
    get hasRoadRoute(){return this.status==='available'&&this.geometry?.type==='LineString'&&this.geometry.coordinates?.length>=2;}
    get straightDistanceKm(){if(!this.isAvailable)return 0;const r=v=>v*Math.PI/180;const a=Math.sin(r(this.destination.latitude-this.origin.latitude)/2)**2+Math.cos(r(this.origin.latitude))*Math.cos(r(this.destination.latitude))*Math.sin(r(this.destination.longitude-this.origin.longitude)/2)**2;return Math.round(6371*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a)));}
}
