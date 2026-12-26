import { Route } from "@webiny/app-admin";
import { ConsentLink } from "~/admin/domain/ConsentLink.js";

export const Routes = {
    // Where the API's `/oauth/authorize` sends the browser.
    Authorize: new Route({
        name: "OAuth/Authorize",
        path: ConsentLink.AUTHORIZE_PATH,
        params: zod => ({
            request: zod.string().optional()
        })
    }),
    // The signed-in user's own connections, from the user menu.
    ConnectedApps: new Route({
        name: "OAuth/ConnectedApps",
        path: "/connected-apps"
    }),
    // A tenant's connections, in Settings, for whoever holds `oauth.connection` there.
    TenantConnections: new Route({
        name: "OAuth/TenantConnections",
        path: "/access-management/connected-apps"
    }),
    // The `verification_uri` a device login points the person to.
    Device: new Route({
        name: "OAuth/Device",
        path: ConsentLink.DEVICE_PATH,
        params: zod => ({
            user_code: zod.string().optional()
        })
    })
};
