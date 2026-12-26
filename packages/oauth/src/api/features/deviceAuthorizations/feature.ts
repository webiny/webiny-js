import { createFeature } from "@webiny/feature/api";
import { DeviceAuthorizationModelProvider } from "./shared/DeviceAuthorizationModelProvider.js";
import { CreateDeviceAuthorizationFeature } from "./createDeviceAuthorization/feature.js";
import { GetDeviceAuthorizationByDeviceCodeFeature } from "./getDeviceAuthorizationByDeviceCode/feature.js";
import { GetDeviceAuthorizationByUserCodeFeature } from "./getDeviceAuthorizationByUserCode/feature.js";
import { UpdateDeviceAuthorizationFeature } from "./updateDeviceAuthorization/feature.js";
import { DeleteDeviceAuthorizationFeature } from "./deleteDeviceAuthorization/feature.js";

/**
 * Device logins (RFC 8628), stored under the hash of the device code. Every operation reads and
 * writes them in the root tenant.
 */
export const DeviceAuthorizationsFeature = createFeature({
    name: "OAuth/DeviceAuthorizations",
    register(container) {
        container.register(DeviceAuthorizationModelProvider).inSingletonScope();
        CreateDeviceAuthorizationFeature.register(container);
        GetDeviceAuthorizationByDeviceCodeFeature.register(container);
        GetDeviceAuthorizationByUserCodeFeature.register(container);
        UpdateDeviceAuthorizationFeature.register(container);
        DeleteDeviceAuthorizationFeature.register(container);
    }
});
