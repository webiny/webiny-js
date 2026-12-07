import { ConsentAccess } from "./ConsentAccess.js";
import type { DeviceAuthorizationDto } from "./types.js";

/**
 * A login started on another device (`webinyctl login --device`), found by the code it shows and
 * waiting for the person to allow or deny it.
 */
export class DeviceAuthorization {
    private constructor(
        // As the device shows it: `BDFG-HJKL`.
        public readonly userCode: string,
        public readonly access: ConsentAccess
    ) {}

    static fromDto(dto: DeviceAuthorizationDto): DeviceAuthorization {
        const access = ConsentAccess.from({
            clientName: dto.clientName,
            tenant: dto.tenant,
            tenants: dto.tenants
        });
        return new DeviceAuthorization(dto.userCode, access);
    }

    describeCode(): string {
        return `Make sure the device shows ${this.userCode}.`;
    }
}
