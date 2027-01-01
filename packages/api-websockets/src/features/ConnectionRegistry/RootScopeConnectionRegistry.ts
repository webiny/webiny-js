import { TenantScopes } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { ConnectionRegistry } from "./abstractions.js";

/**
 * The connection registry of a scope that isn't on the default storage. The open connections of
 * every tenant are root's data, on root's storage, so each call runs in root's scope. That way the
 * server, which writes the rows as root, and every tenant's requests use the same list, and a
 * tenant that moves to another storage keeps the connections that are open.
 */
class RootScopeConnectionRegistryImpl implements ConnectionRegistry.Interface {
    public constructor(private readonly tenantScopes: TenantScopes.Interface) {}

    public register(params: ConnectionRegistry.RegisterParams): Promise<ConnectionRegistry.Data> {
        return this.inRoot(registry => registry.register(params));
    }

    public unregister(params: ConnectionRegistry.UnregisterParams): Promise<void> {
        return this.inRoot(registry => registry.unregister(params));
    }

    public listViaConnections(connections: string[]): Promise<ConnectionRegistry.Data[]> {
        return this.inRoot(registry => registry.listViaConnections(connections));
    }

    public listViaIdentity(identity: string): Promise<ConnectionRegistry.Data[]> {
        return this.inRoot(registry => registry.listViaIdentity(identity));
    }

    public listViaTenant(tenant: string): Promise<ConnectionRegistry.Data[]> {
        return this.inRoot(registry => registry.listViaTenant(tenant));
    }

    public listAll(): Promise<ConnectionRegistry.Data[]> {
        return this.inRoot(registry => registry.listAll());
    }

    public updateLastSeen(connectionId: string): Promise<void> {
        return this.inRoot(registry => registry.updateLastSeen(connectionId));
    }

    public listStale(olderThan: Date): Promise<ConnectionRegistry.Data[]> {
        return this.inRoot(registry => registry.listStale(olderThan));
    }

    private inRoot<T>(cb: (registry: ConnectionRegistry.Interface) => Promise<T>): Promise<T> {
        return this.tenantScopes.withRootTenant(scope => cb(scope.resolve(ConnectionRegistry)));
    }
}

export const RootScopeConnectionRegistry = ConnectionRegistry.createImplementation({
    implementation: RootScopeConnectionRegistryImpl,
    dependencies: [TenantScopes]
});
