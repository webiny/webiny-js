import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntryValues } from "@webiny/api-headless-cms/types/index.js";
import { DeviceAuthorization } from "~/api/domain/DeviceAuthorization.js";
import type { StoredDeviceAuthorizationDto } from "~/api/domain/types.js";

type DeviceAuthorizationValues = Omit<StoredDeviceAuthorizationDto, "deviceCodeHash">;

/** A device login to and from the CMS entry it is stored in, under the hash of its device code. */
export class DeviceAuthorizationEntryMapper {
    static toDeviceAuthorization(entry: CmsEntry): DeviceAuthorization {
        const values = entry.values as DeviceAuthorizationValues;
        return DeviceAuthorization.fromStored({ ...values, deviceCodeHash: entry.entryId });
    }

    static toValues(authorization: DeviceAuthorization): CmsEntryValues {
        const { deviceCodeHash: _deviceCodeHash, ...values } = authorization.toDto();
        return values;
    }
}
