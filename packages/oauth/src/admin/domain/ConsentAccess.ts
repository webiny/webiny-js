import type { ConsentTenantDto } from "./types.js";

/**
 * What a person grants on a consent screen: the client gets everything they can do, in one tenant.
 * There are no scopes, so this is the whole of it.
 */
export class ConsentAccess {
    private constructor(
        public readonly clientName: string,
        public readonly tenant: ConsentTenantDto,
        private readonly tenants: ConsentTenantDto[]
    ) {}

    static from(params: {
        clientName: string;
        tenant: ConsentTenantDto;
        tenants: ConsentTenantDto[];
    }): ConsentAccess {
        return new ConsentAccess(params.clientName, params.tenant, params.tenants);
    }

    // The consent sentence the screen shows above Allow and Deny.
    describe(): string {
        return `${this.clientName} will be able to do everything you can do in ${this.tenant.name}.`;
    }

    // The tenants to pick from, the current one first even when the user's list leaves it out.
    tenantChoices(): ConsentTenantDto[] {
        const others = this.tenants.filter(tenant => tenant.id !== this.tenant.id);
        return [this.tenant, ...others];
    }

    canSwitchTenant(): boolean {
        return this.tenantChoices().length > 1;
    }

    offersTenant(tenantId: string): boolean {
        return this.tenantChoices().some(tenant => tenant.id === tenantId);
    }
}
