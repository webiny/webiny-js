import { TenantMoveSource } from "./TenantMoveSource.js";
import { TenantMoveTarget } from "./TenantMoveTarget.js";

interface MovableStorage {
    id: string;
    type: string;
    retired: boolean;
}

/* The storages that a deploy declares, as far as moving tenants between them goes. */
export class MovableStorages {
    private constructor(private readonly storages: readonly MovableStorage[]) {}

    static from(storages: readonly MovableStorage[]): MovableStorages {
        return new MovableStorages(storages);
    }

    /* Whether a tenant can be moved from any of them to another one. */
    allowMoves(): boolean {
        const sources = this.storages.filter(storage =>
            TenantMoveSource.from(storage).isAccepted()
        );
        return sources.some(source => this.hasTargetFor(source));
    }

    private hasTargetFor(source: MovableStorage): boolean {
        return this.storages.some(storage => {
            return storage.id !== source.id && TenantMoveTarget.from(storage).isAccepted();
        });
    }
}
