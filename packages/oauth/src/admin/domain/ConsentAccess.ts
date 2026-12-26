import { TenantSelection } from "./TenantSelection.js";
import type { ConsentTenantDto } from "./types.js";

/**
 * What a person grants on a consent screen: the client gets everything they can do, in each tenant
 * they tick. There are no scopes, so this is the whole of it.
 */
export class ConsentAccess {
    private constructor(
        public readonly clientName: string,
        // The tenant Admin is in, ticked at first.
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

    // The consent sentence the screen shows above Allow and Deny, for the tenants ticked.
    describe(selection: TenantSelection): string {
        if (selection.isEmpty()) {
            return `Pick the tenants ${this.clientName} may work in.`;
        }
        return `${this.clientName} will be able to do everything you can do in ${selection.describeNames()}.`;
    }

    // The tenants to pick from, the current one first even when the user's list leaves it out.
    tenantChoices(): ConsentTenantDto[] {
        const others = this.tenants.filter(tenant => tenant.id !== this.tenant.id);
        return [this.tenant, ...others];
    }

    // What the screen starts with: the tenant Admin is in.
    initialSelection(): TenantSelection {
        const choices = this.tenantChoices();
        return TenantSelection.of(choices, [this.tenant.id]);
    }
}
