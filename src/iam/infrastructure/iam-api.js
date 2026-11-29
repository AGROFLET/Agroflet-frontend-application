import {BaseApi} from '../../shared/infrastructure/base-api.js';
import {SignInResource} from './sign-in.resource.js';
import {UserAssembler} from './user.assembler.js';
export class IamError extends Error {
    constructor(code) { super(code); this.name = 'IamError'; this.code = code; }
}
export class IamApi extends BaseApi {
    async signIn(command) {
        const {data} = await this.http.post('/auth/login', {email: command.email, password: command.password});
        return new SignInResource(data);
    }
    async signUp(command) {
        const {data} = await this.http.post('/auth/register', {...command});
        return UserAssembler.toEntityFromResource(data);
    }
    async getUserById(id) { return UserAssembler.toEntityFromResource((await this.http.get(`/users/${id}`)).data); }
    async getProfile() { return UserAssembler.toEntityFromResource((await this.http.get('/users/profile')).data); }
    async getUsersByType(userType) { return UserAssembler.toEntitiesFromResponse(await this.http.get('/users', {params:{userType}})); }
    async updateProfile(id, command) { return UserAssembler.toEntityFromResource((await this.http.put('/users/profile', {...command})).data); }
    async changePassword(id, command) { await this.http.put('/users/password', {currentPassword:command.currentPassword, newPassword:command.newPassword}); }
    async requestPasswordReset(email) { const {data} = await this.http.post('/auth/password-reset-requests', {email:email.trim().toLowerCase()}); return import.meta.env.DEV ? data.token ?? null : null; }
    async resetPassword(token, newPassword) { await this.http.post('/auth/password-resets', {token,newPassword}); }
    async signOut() { await this.http.post('/auth/logout'); }
}
