import type { Container } from "@webiny/di";
import { IdentityContext } from "@webiny/app-admin/features/security/IdentityContext/index.js";
import { TenantContext } from "@webiny/app-admin/features/tenancy/abstractions.js";
import { BrowserLocationGateway } from "~/admin/features/browser/abstractions.js";

export interface AdminFakes {
    // Every URL the browser was sent to outside Admin.
    leftTo: string[];
    // Every tenant switch: the tenant and where Admin reopens.
    tenantSwitches: { tenantId: string | null; redirectTo: string | undefined }[];
}

/*
 * What the consent screens use from Admin itself: the signed-in identity, the tenant switch and the
 * browser's address bar.
 */
export const registerAdminFakes = (container: Container): AdminFakes => {
    const fakes: AdminFakes = { leftTo: [], tenantSwitches: [] };

    container.registerInstance(IdentityContext, {
        getIdentity: () => ({ displayName: "Ada Lovelace" })
    } as unknown as IdentityContext.Interface);

    container.registerInstance(TenantContext, {
        getCurrentTenant: () => "root",
        setTenant: (tenantId, options) => {
            fakes.tenantSwitches.push({ tenantId, redirectTo: options?.redirectTo });
        },
        onTenantChange: () => () => undefined
    });

    container.registerInstance(BrowserLocationGateway, {
        current: () => ({ pathname: "/", search: "" }),
        leaveTo: url => {
            fakes.leftTo.push(url);
        }
    });

    return fakes;
};
