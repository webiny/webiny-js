import { makeAutoObservable } from "mobx";
import { runInAction } from "mobx";
import { TenantContext as Abstraction } from "./abstractions.js";
import { LocalStorage } from "@webiny/app/features/localStorage";
import { ROOT_TENANT_ID } from "./rootTenant.js";

const LOCAL_STORAGE_KEY = "tenantId";

class TenantContextImpl implements Abstraction.Interface {
    private currentTenant: string | null = null;
    private changeCallbacks = new Set<Abstraction.ChangeCallback>();

    constructor(private localStorage: LocalStorage.Interface) {
        makeAutoObservable(this, {}, { autoBind: true });
        this.initialize();
    }

    private initialize(): void {
        const storedTenant = this.localStorage.get<string>(LOCAL_STORAGE_KEY) || ROOT_TENANT_ID;
        this.currentTenant = storedTenant;
        this.localStorage.set(LOCAL_STORAGE_KEY, storedTenant);
    }

    getCurrentTenant(): string | null {
        return this.currentTenant;
    }

    setTenant(tenantId: string | null, options: Abstraction.SetTenantOptions = {}): void {
        const previousTenant = this.currentTenant;

        runInAction(() => {
            this.currentTenant = tenantId;
        });

        if (tenantId) {
            this.localStorage.set(LOCAL_STORAGE_KEY, tenantId);
        } else {
            this.localStorage.remove(LOCAL_STORAGE_KEY);
        }

        // Only notify if tenant actually changed
        if (previousTenant !== tenantId) {
            this.notifyListeners(tenantId, options);
        }
    }

    onTenantChange(callback: Abstraction.ChangeCallback): () => void {
        this.changeCallbacks.add(callback);
        return () => {
            this.changeCallbacks.delete(callback);
        };
    }

    private notifyListeners(tenantId: string | null, options: Abstraction.SetTenantOptions): void {
        this.changeCallbacks.forEach(callback => {
            try {
                callback(tenantId, options);
            } catch (error) {
                console.error("Tenant change callback error:", error);
            }
        });
    }
}

export const TenantContext = Abstraction.createImplementation({
    implementation: TenantContextImpl,
    dependencies: [LocalStorage]
});
