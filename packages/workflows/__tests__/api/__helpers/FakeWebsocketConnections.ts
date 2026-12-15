import { Result } from "@webiny/feature/api";
import { WebsocketsListConnectionsUseCase } from "@webiny/api-websockets/exports/api.js";
import type { WebsocketsError } from "@webiny/api-websockets/features/shared/errors.js";
import { FakeWebsocketFailure } from "./FakeWebsocketFailure.js";

export type WebsocketFakeMode = "ok" | "fail" | "throw";

export class FakeWebsocketConnections implements WebsocketsListConnectionsUseCase.Interface {
    public readonly calls: WebsocketsListConnectionsUseCase.Params[] = [];
    public mode: WebsocketFakeMode = "ok";
    public onlyFor: string | null = null;
    public failureMessage = "The connection list failed.";
    public holdMs = 0;
    public inFlight = 0;
    public maxInFlight = 0;
    private readonly rows = new Map<string, WebsocketsListConnectionsUseCase.RegistryData[]>();

    public connect(
        identityId: string,
        tenant: string,
        connectionId = `${identityId}:${tenant}`
    ): this {
        const rows = this.rows.get(identityId) ?? [];
        rows.push({
            connectionId,
            identity: { id: identityId, displayName: identityId, type: "admin" },
            tenant,
            connectedOn: new Date().toISOString(),
            endpoint: "wss://websockets.test"
        });
        this.rows.set(identityId, rows);
        return this;
    }

    public async execute(
        params?: WebsocketsListConnectionsUseCase.Params
    ): Promise<Result<WebsocketsListConnectionsUseCase.RegistryData[], WebsocketsError>> {
        this.calls.push(structuredClone(params ?? {}));
        this.inFlight += 1;
        this.maxInFlight = Math.max(this.maxInFlight, this.inFlight);
        try {
            if (this.holdMs > 0) {
                await new Promise<void>(resolve => setTimeout(resolve, this.holdMs));
            }
            const identityId = params?.where?.identityId;
            const applies = this.onlyFor === null || this.onlyFor === identityId;
            if (applies && this.mode === "throw") {
                throw new Error(this.failureMessage);
            }
            if (applies && this.mode === "fail") {
                return Result.fail(new FakeWebsocketFailure(this.failureMessage) as never);
            }
            let rows = [...this.rows.values()].flat();
            if (identityId) {
                rows = this.rows.get(identityId) ?? [];
            }
            return Result.ok(rows.map(row => ({ ...row, identity: { ...row.identity } })));
        } finally {
            this.inFlight -= 1;
        }
    }
}
