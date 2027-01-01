import { ContentFingerprint } from "@webiny/api-core/domain/tenancy/ContentFingerprint.js";
import { TenantCopyAccessPlace } from "@webiny/api-core/domain/tenancy/TenantCopyAccessPlace.js";
import { TenantCopyProgress } from "@webiny/api-core/domain/tenancy/TenantCopyProgress.js";
import type { TenantCopyProgressData } from "@webiny/api-core/domain/tenancy/TenantCopyProgress.js";
import type { TenantCopier } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import type { TenantMoveStepName } from "~/shared/TenantMoveRecord.js";

/* Plain JSON. */
export type TenantMovePlaceDto =
    | { stage: "prepare"; preparation: string; after: string }
    /* `null` before the first batch. */
    | { stage: "copy"; checkpoint: TenantCopier.Checkpoint | null };

interface PreparationPlace {
    /* The index of the preparation to go on with. */
    index: number;
    /* What that preparation answered last, or `null` to run it from its start. */
    after: string | null;
}

const STEPS: Record<TenantCopier.Checkpoint["stage"], TenantMoveStepName> = {
    check: "check",
    count: "check",
    copy: "copy",
    verify: "verify",
    report: "verify",
    access: "access"
};

/* How far a move's task got before the switch: it first runs the preparations one by one, then copies in batches. */
export class TenantMovePlace {
    /* `null` when nothing was saved yet. */
    private constructor(private readonly dto: TenantMovePlaceDto | null) {}

    static start(): TenantMovePlace {
        return new TenantMovePlace(null);
    }

    static preparing(preparationId: string, after: string): TenantMovePlace {
        return new TenantMovePlace({ stage: "prepare", preparation: preparationId, after });
    }

    /* Without a checkpoint, everything is prepared and nothing is copied yet. */
    static copying(checkpoint: TenantCopier.Checkpoint | null = null): TenantMovePlace {
        return new TenantMovePlace({ stage: "copy", checkpoint });
    }

    static fromStored(dto: TenantMovePlaceDto | null): TenantMovePlace {
        return new TenantMovePlace(dto);
    }

    /* Where the copier goes on. `undefined` when it has to start. */
    get checkpoint(): TenantCopier.Checkpoint | undefined {
        return this.dto?.stage === "copy" ? (this.dto.checkpoint ?? undefined) : undefined;
    }

    get step(): TenantMoveStepName {
        return this.checkpoint ? STEPS[this.checkpoint.stage] : "check";
    }

    get copied(): TenantCopyProgressData[] {
        return this.checkpoint ? TenantCopyProgress.from(this.checkpoint).toData() : [];
    }

    /*
     * The same for the same place, also once it was read from a database. Comparing who has access is one
     * place, however far it is: it's done again before each try to switch, so it gets a move no further.
     */
    get fingerprint(): string {
        return ContentFingerprint.of(this.withoutAccess().toDto());
    }

    /* Who has access may have changed since it was compared, however short ago. */
    withoutAccess(): TenantMovePlace {
        const { checkpoint } = this;
        if (checkpoint?.stage !== "access") {
            return this;
        }
        const place = TenantCopyAccessPlace.fromStored(checkpoint.place).restart();
        return TenantMovePlace.copying({ ...checkpoint, place: place.toData() });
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

    toDto(): TenantMovePlaceDto | null {
        return this.dto;
    }
}
