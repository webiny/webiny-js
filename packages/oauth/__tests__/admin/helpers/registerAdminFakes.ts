import type { Container } from "@webiny/di";
import { IdentityContext } from "@webiny/app-admin/features/security/IdentityContext/index.js";
import { TenantContext } from "@webiny/app-admin/features/tenancy/abstractions.js";
import { Notifications } from "@webiny/app-admin/features/notifications/abstractions.js";
import { BrowserLocationGateway } from "~/admin/features/browser/abstractions.js";

export interface AdminFakes {
    // Every URL the browser was sent to outside Admin.
    leftTo: string[];
    // Every tenant switch: the tenant and where Admin reopens.
    tenantSwitches: { tenantId: string | null; redirectTo: string | undefined }[];
    // The title of every success toast.
    successToasts: string[];
    // The title of every error toast.
    errorToasts: string[];
}

/*
 * What the OAuth screens use from Admin itself: the signed-in identity, the tenant switch, the
 * browser's address bar and toasts.
 */
export const registerAdminFakes = (container: Container): AdminFakes => {
    const fakes: AdminFakes = {
        leftTo: [],
        tenantSwitches: [],
        successToasts: [],
        errorToasts: []
    };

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

    container.registerInstance(Notifications, {
        notify: () => undefined,
        success: notification => {
            fakes.successToasts.push(notification.title);
        },
        warning: () => undefined,
        error: notification => {
            fakes.errorToasts.push(notification.title);
        },
        getNotifications: () => [],
        remove: () => undefined
    });

    return fakes;
};
