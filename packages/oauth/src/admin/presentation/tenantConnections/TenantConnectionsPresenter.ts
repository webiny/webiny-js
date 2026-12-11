import { makeAutoObservable } from "mobx";
import { Notifications } from "@webiny/app-admin/features/notifications/abstractions.js";
import { TenantContext } from "@webiny/app-admin/features/tenancy/abstractions.js";
import type { Connection } from "~/admin/domain/Connection.js";
import type { ConnectionRevocationDto } from "~/admin/domain/types.js";
import { ListTenantConnectionsUseCase } from "~/admin/features/connections/abstractions.js";
import { RevokeTenantConnectionUseCase } from "~/admin/features/connections/abstractions.js";
import { ConnectionListModel } from "~/admin/presentation/connections/ConnectionListModel.js";
import { TenantConnectionsPresenter as Abstraction } from "./abstractions.js";

class TenantConnectionsPresenterImpl implements Abstraction.Interface {
    private readonly list: ConnectionListModel;

    constructor(
        listConnections: ListTenantConnectionsUseCase.Interface,
        revokeConnection: RevokeTenantConnectionUseCase.Interface,
        private tenantContext: TenantContext.Interface,
        notifications: Notifications.Interface
    ) {
        this.list = new ConnectionListModel(
            {
                emptyMessage: "No apps are connected in this tenant.",
                showsUser: true,
                load: () => listConnections.execute(),
                revoke: id => revokeConnection.execute(id),
                describeRow: connection => ({
                    id: connection.id,
                    appName: connection.clientName,
                    returnsTo: connection.describeReturnsTo(),
                    user: connection.describeUser(),
                    tenants: connection.describeTenants(),
                    approved: connection.describeApproved(),
                    lastUsed: connection.describeLastUsed(),
                    expiry: connection.describeExpiry()
                }),
                describeRevoke: connection => this.describeRevoke(connection),
                describeRevoked: (connection, revocation) => {
                    return this.describeRevoked(connection, revocation);
                }
            },
            notifications
        );
        makeAutoObservable<TenantConnectionsPresenterImpl, "list" | "tenantContext">(this, {
            list: false,
            tenantContext: false
        });
    }

    get vm(): Abstraction.ViewModel {
        return this.list.vm;
    }

    async init(): Promise<void> {
        await this.list.load();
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

    private get tenantId(): string {
        return this.tenantContext.getCurrentTenant() ?? "root";
    }

    // Only this tenant is taken off: a connection that covers others keeps working there.
    private describeRevoke(connection: Connection) {
        const tenant = connection.tenantName(this.tenantId);
        const user = connection.describeUser();
        if (connection.coversOtherThan(this.tenantId)) {
            return {
                title: `Remove ${tenant} from ${connection.clientName}?`,
                description: `${connection.clientName} loses access in ${tenant} right away. It keeps working for ${user} in its other tenants, which their admins manage.`,
                confirmLabel: "Remove"
            };
        }
        return {
            title: `Revoke ${connection.clientName}?`,
            description: `${tenant} is its only tenant, so the connection ends for ${user} right away.`,
            confirmLabel: "Revoke"
        };
    }

    private describeRevoked(connection: Connection, revocation: ConnectionRevocationDto) {
        if (revocation.result === "removed") {
            const tenant = connection.tenantName(this.tenantId);
            return `${connection.clientName} no longer has access in ${tenant}.`;
        }
        return `${connection.clientName} was disconnected.`;
    }
}

export const TenantConnectionsPresenter = Abstraction.createImplementation({
    implementation: TenantConnectionsPresenterImpl,
    dependencies: [
        ListTenantConnectionsUseCase,
        RevokeTenantConnectionUseCase,
        TenantContext,
        Notifications
    ]
});
