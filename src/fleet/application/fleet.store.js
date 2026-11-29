import {defineStore} from 'pinia';
import {computed,ref} from 'vue';
import {FleetApi} from '../infrastructure/fleet-api.js';
import {VehicleAssembler} from '../infrastructure/vehicle.assembler.js';
import {DriverAssembler} from '../infrastructure/driver.assembler.js';
import useIamStore from '../../iam/application/iam.store.js';
import {apiErrorCode} from '../../shared/infrastructure/base-api.js';
const api=new FleetApi();
const useFleetStore=defineStore('fleet',()=>{
    const iamStore=useIamStore(),vehicles=ref([]),drivers=ref([]),vehiclesLoaded=ref(false),driversLoaded=ref(false),errors=ref([]);let generation=0;
    const availableVehicles=computed(()=>vehicles.value.filter(v=>v.isAvailable)),availableDrivers=computed(()=>drivers.value.filter(d=>d.isAvailable));
                return {ok: false, errorCode: 'capacity-locked'};
            }
            if (current.plate !== vehicle.plate) {
                const duplicated = await fleetApi.getVehicles({dispatcherId: iamStore.currentUserId, plate: vehicle.plate});
                if (VehicleAssembler.toEntitiesFromResponse(duplicated).length) return {ok: false, errorCode: 'plate-duplicated'};
            }
            const response = await fleetApi.patchVehicle(vehicle.id, VehicleAssembler.toResourceFromEntity(vehicle));
            const updated = VehicleAssembler.toEntityFromResource(response.data);
            const index = vehicles.value.findIndex(item => item.id === updated.id);
            if (index !== -1) vehicles.value[index] = updated;
            return {ok: true};
        } catch (error) {
            errors.value.push(error);
            return {ok: false, errorCode: 'network'};
        }
    }

    /**
     * Loads the drivers of the signed-in dispatcher (TS11).
     * @returns {Promise<void>}
     */
    async function fetchDrivers() {
        try {
            const response = await fleetApi.getDrivers({dispatcherId: iamStore.currentUserId});
            drivers.value = DriverAssembler.toEntitiesFromResponse(response);
            driversLoaded.value = true;
        } catch (error) {
            errors.value.push(error);
            driversLoaded.value = true;
        }
    }

    /**
     * Registers a driver (US07). Rejects duplicated DNI in the dispatcher scope.
     * @param {import('../domain/model/driver.entity.js').Driver} driver - New driver.
     * @returns {Promise<FleetResult>} Result.
     */
    async function addDriver(driver) {
        const [firstError] = driver.validate();
        if (firstError) return {ok: false, errorCode: firstError};
        try {
            const duplicated = await fleetApi.getDrivers({dispatcherId: iamStore.currentUserId, dni: driver.dni});
            if (DriverAssembler.toEntitiesFromResponse(duplicated).length) return {ok: false, errorCode: 'dni-duplicated'};
            driver.dispatcherId = iamStore.currentUserId;
            driver.status = DriverStatus.AVAILABLE;
            const response = await fleetApi.createDriver(DriverAssembler.toResourceFromEntity(driver));
            drivers.value.push(DriverAssembler.toEntityFromResource(response.data));
            return {ok: true};
        } catch (error) {
            errors.value.push(error);
            return {ok: false, errorCode: 'network'};
        }
    }

    /**
     * Fetches a driver by id (used by shipment details).
     * @param {number} id - Driver identifier.
     * @returns {Promise<?import('../domain/model/driver.entity.js').Driver>} Driver or null.
     */
    async function findDriverById(id) {
        try {
            const response = await fleetApi.getDriverById(id);
            return DriverAssembler.toEntityFromResource(response.data);
        } catch {
            return null;
        }
    }

    /**
     * Fetches a vehicle by id (used by shipment details).
     * @param {number} id - Vehicle identifier.
     * @returns {Promise<?import('../domain/model/vehicle.entity.js').Vehicle>} Vehicle or null.
     */
    async function findVehicleById(id) {
        try {
            const response = await fleetApi.getVehicleById(id);
            return VehicleAssembler.toEntityFromResource(response.data);
        } catch {
            return null;
        }
    }

    /**
     * Re-reads both resources to confirm they are still available right before a reservation (US08, US09).
     * @param {number} vehicleId - Vehicle identifier.
     * @param {number} driverId - Driver identifier.
     * @returns {Promise<FleetResult>} Result with resource-unavailable when one is taken.
     */
    async function checkAvailability(vehicleId, driverId) {
        const [vehicle, driver] = await Promise.all([findVehicleById(vehicleId), findDriverById(driverId)]);
        if (!vehicle || !vehicle.isAvailable) return {ok: false, errorCode: 'vehicle-unavailable'};
        if (!driver || !driver.isAvailable) return {ok: false, errorCode: 'driver-unavailable'};
        return {ok: true};
    }

    /**
     * Sets the operational status of the resources held by a shipment and refreshes local state.
     * @param {number} vehicleId - Vehicle identifier.
     * @param {string} vehicleStatus - New vehicle status.
     * @param {number} driverId - Driver identifier.
     * @param {string} driverStatus - New driver status.
     * @returns {Promise<void>}
     */
    async function setResourcesStatus(vehicleId, vehicleStatus, driverId, driverStatus) {
        const updatedAt = new Date().toISOString();
        const [vehicleResponse, driverResponse] = await Promise.all([
            fleetApi.patchVehicle(vehicleId, {status: vehicleStatus, updatedAt}),
            fleetApi.patchDriver(driverId, {status: driverStatus, updatedAt})
        ]);
        const vehicle = VehicleAssembler.toEntityFromResource(vehicleResponse.data);
        const driver = DriverAssembler.toEntityFromResource(driverResponse.data);
        const vehicleIndex = vehicles.value.findIndex(item => item.id === vehicle.id);
        if (vehicleIndex !== -1) vehicles.value[vehicleIndex] = vehicle;
        const driverIndex = drivers.value.findIndex(item => item.id === driver.id);
        if (driverIndex !== -1) drivers.value[driverIndex] = driver;
    }

    /** Reserves vehicle and driver for a planned shipment. */
    const reserveResources = (vehicleId, driverId) =>
        setResourcesStatus(vehicleId, VehicleStatus.RESERVED, driverId, DriverStatus.ASSIGNED);
    /** Marks resources as in route when the shipment starts. */
    const lockResourcesInRoute = (vehicleId, driverId) =>
        setResourcesStatus(vehicleId, VehicleStatus.IN_ROUTE, driverId, DriverStatus.ASSIGNED);
    /** Releases resources when the shipment is delivered or cancelled. */
    const releaseResources = (vehicleId, driverId) =>
        setResourcesStatus(vehicleId, VehicleStatus.AVAILABLE, driverId, DriverStatus.AVAILABLE);

    /** Clears the cached fleet (on sign-out). */
    function reset() {
        vehicles.value = [];
        drivers.value = [];
        vehiclesLoaded.value = false;
        driversLoaded.value = false;
        errors.value = [];
    }

    return {
        vehicles,
        drivers,
        vehiclesLoaded,
        driversLoaded,
        errors,
        availableVehicles,
        availableDrivers,
        fetchVehicles,
        fetchVehiclesByIds,
        getVehicleById,
        addVehicle,
        updateVehicle,
        fetchDrivers,
        addDriver,
        findDriverById,
        findVehicleById,
        checkAvailability,
        reserveResources,
        lockResourcesInRoute,
        releaseResources,
        reset
    };
});

export default useFleetStore;
