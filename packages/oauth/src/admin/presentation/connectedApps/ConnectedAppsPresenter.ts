import { makeAutoObservable } from "mobx";
import { Notifications } from "@webiny/app-admin/features/notifications/abstractions.js";
import type { Connection } from "~/admin/domain/Connection.js";
import type { ConnectionEndpointDto } from "~/admin/domain/types.js";
import { ListConnectionEndpointsUseCase } from "~/admin/features/connections/abstractions.js";
import { ListMyConnectionsUseCase } from "~/admin/features/connections/abstractions.js";
import { RevokeMyConnectionUseCase } from "~/admin/features/connections/abstractions.js";
import { ConnectionListModel } from "~/admin/presentation/connections/ConnectionListModel.js";
import { ConnectedAppsPresenter as Abstraction } from "./abstractions.js";

class ConnectedAppsPresenterImpl implements Abstraction.Interface {
    private readonly list: ConnectionListModel;
    private endpoints: ConnectionEndpointDto[] = [];

    constructor(
        listConnections: ListMyConnectionsUseCase.Interface,
        revokeConnection: RevokeMyConnectionUseCase.Interface,
        private listEndpoints: ListConnectionEndpointsUseCase.Interface,
        notifications: Notifications.Interface
    ) {
        this.list = new ConnectionListModel(
            {
                emptyMessage:
                    "No apps are connected to your account. Apps you allow on the consent screen show up here.",
                showsUser: false,
                load: () => listConnections.execute(),
                revoke: id => revokeConnection.execute(id),
                describeRow: connection => ({
                    id: connection.id,
                    appName: connection.clientName,
                    returnsTo: connection.describeReturnsTo(),
                    user: null,
                    tenants: connection.describeTenants(),
                    approved: connection.describeApproved(),
                    lastUsed: connection.describeLastUsed(),
                    expiry: connection.describeExpiry()
                }),
                describeRevoke: (connection: Connection) => ({
                    title: `Revoke ${connection.clientName}?`,
                    description: `${connection.clientName} loses access in ${connection.describeTenants()} right away. To use it again, connect it again.`,
                    confirmLabel: "Revoke"
                }),
                describeRevoked: connection => `${connection.clientName} was disconnected.`
            },
            notifications
        );
        makeAutoObservable<ConnectedAppsPresenterImpl, "list" | "listEndpoints">(this, {
            list: false,
            listEndpoints: false
        });
    }

    get vm(): Abstraction.ViewModel {
        return { ...this.list.vm, endpoints: this.endpoints };
    }

    async init(): Promise<void> {
        await Promise.all([this.list.load(), this.loadEndpoints()]);
    }

    requestRevoke(id: string): void {
        this.list.requestRevoke(id);
    }

    confirmRevoke(): Promise<void> {
        return this.list.confirmRevoke();
    }

    cancelRevoke(): void {
        this.list.cancelRevoke();
    }

    // Without the endpoints the page still lists the connections: they're only shown when known.
    private async loadEndpoints(): Promise<void> {
        const result = await this.listEndpoints.execute();
        this.setEndpoints(result.isOk() ? result.value : []);
    }

    private setEndpoints(endpoints: ConnectionEndpointDto[]): void {
        this.endpoints = endpoints;
    }
}

export const ConnectedAppsPresenter = Abstraction.createImplementation({
    implementation: ConnectedAppsPresenterImpl,
    dependencies: [
        ListMyConnectionsUseCase,
        RevokeMyConnectionUseCase,
        ListConnectionEndpointsUseCase,
        Notifications
    ]
});
