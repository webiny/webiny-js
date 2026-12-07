import { ConsentAccess } from "./ConsentAccess.js";
import type { AuthorizationRequestDto } from "./types.js";

/**
 * A pending sign-in from a client with a loopback redirect (`webinyctl login`), waiting for the
 * person to allow or deny it.
 */
export class AuthorizationRequest {
    private constructor(
        public readonly id: string,
        public readonly redirectHost: string,
        public readonly access: ConsentAccess
    ) {}

    static fromDto(dto: AuthorizationRequestDto): AuthorizationRequest {
        const access = ConsentAccess.from({
            clientName: dto.clientName,
            tenant: dto.tenant,
            tenants: dto.tenants
        });
        return new AuthorizationRequest(dto.id, dto.redirectHost, access);
    }

    // Where the browser goes after Allow or Deny, so the person can tell it is their own terminal.
    describeReturn(): string {
        return `After you answer, your browser returns to ${this.access.clientName} at ${this.redirectHost}.`;
    }
}
