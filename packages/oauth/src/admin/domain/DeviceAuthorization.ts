import { ConsentAccess } from "./ConsentAccess.js";
import { ConsentClient } from "./ConsentClient.js";
import type { DeviceAuthorizationDto } from "./types.js";

/**
 * A login started on another device with no browser, found by the code it shows and waiting for the
 * person to allow or deny it.
 */
export class DeviceAuthorization {
    private constructor(
        // As the device shows it: `BDFG-HJKL`.
        public readonly userCode: string,
        public readonly client: ConsentClient,
        public readonly access: ConsentAccess
    ) {}

    static fromDto(dto: DeviceAuthorizationDto): DeviceAuthorization {
        const client = ConsentClient.fromDto(dto);
        const access = ConsentAccess.from({
            clientName: client.name,
            tenant: dto.tenant,
            tenants: dto.tenants
        });
        return new DeviceAuthorization(dto.userCode, client, access);
    }

    describeCode(): string {
        return `Make sure the device shows ${this.userCode}.`;
    }
}
