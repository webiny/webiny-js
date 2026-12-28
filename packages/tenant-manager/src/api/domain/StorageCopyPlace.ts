import type { TenantCopier } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";

/* Plain JSON. */
export type StorageCopyPlaceDto =
    | { stage: "prepare"; preparation: string; after: string }
    /* `null` before the first batch. */
    | { stage: "copy"; checkpoint: TenantCopier.Checkpoint | null };

interface PreparationPlace {
    /* The index of the preparation to go on with. */
    index: number;
    /* What that preparation answered last, or `null` to run it from its start. */
    after: string | null;
}

/* How far a copy's task got: it first runs the preparations one by one, then copies in batches. */
export class StorageCopyPlace {
    /* `null` when nothing was saved yet. */
    private constructor(private readonly dto: StorageCopyPlaceDto | null) {}

    static start(): StorageCopyPlace {
        return new StorageCopyPlace(null);
    }

    static preparing(preparationId: string, after: string): StorageCopyPlace {
        return new StorageCopyPlace({ stage: "prepare", preparation: preparationId, after });
    }

    /* Without a checkpoint, everything is prepared and nothing is copied yet. */
    static copying(checkpoint: TenantCopier.Checkpoint | null = null): StorageCopyPlace {
        return new StorageCopyPlace({ stage: "copy", checkpoint });
    }

    static fromStored(dto: StorageCopyPlaceDto | null): StorageCopyPlace {
        return new StorageCopyPlace(dto);
    }

    /* Where the copier goes on. `undefined` when it has to start. */
    get checkpoint(): TenantCopier.Checkpoint | undefined {
        return this.dto?.stage === "copy" ? (this.dto.checkpoint ?? undefined) : undefined;
    }

    isPreparing(): boolean {
        return this.dto?.stage !== "copy";
    }

    /* Starts over when the preparation it was at no longer exists: each is safe to repeat. */
    resumeFrom(preparationIds: string[]): PreparationPlace {
        if (this.dto?.stage !== "prepare") {
            return { index: 0, after: null };
        }
        const index = preparationIds.indexOf(this.dto.preparation);
        return index === -1 ? { index: 0, after: null } : { index, after: this.dto.after };
    }

    toDto(): StorageCopyPlaceDto | null {
        return this.dto;
    }
}
