import { ConsentAccess } from "./ConsentAccess.js";
import { ConsentClient } from "./ConsentClient.js";
import type { AuthorizationRequestDto } from "./types.js";

/**
 * A pending sign-in from an app that sends the browser back to it (an MCP client, a desktop or web
 * app), waiting for the person to allow or deny it.
 */
export class AuthorizationRequest {
    private constructor(
        public readonly id: string,
        public readonly redirectHost: string,
        public readonly client: ConsentClient,
        public readonly access: ConsentAccess
    ) {}

    static fromDto(dto: AuthorizationRequestDto): AuthorizationRequest {
        const client = ConsentClient.fromDto(dto);
        const access = ConsentAccess.from({
            clientName: client.name,
            tenant: dto.tenant,
            tenants: dto.tenants
        });
        return new AuthorizationRequest(dto.id, dto.redirectHost, client, access);
    }

    // Where the browser goes after Allow or Deny, so the person can tell it is the app they expect.
    describeReturn(): string {
        return `After you answer, your browser returns to ${this.access.clientName} at ${this.redirectHost}.`;
    }
}
