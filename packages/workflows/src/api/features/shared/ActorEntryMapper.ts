import type { Actor } from "~/api/domain/review/types.js";
import type { ActorType } from "~/shared/review/ActorType.js";

export interface ActorEntryValues {
    type: string;
    id: string;
    displayName: string;
    identityType: string | null;
}

export class ActorEntryMapper {
    public static toEntry(actor: Actor): ActorEntryValues {
        return {
            type: actor.type,
            id: actor.id,
            displayName: actor.displayName,
            identityType: actor.identityType ?? null
        };
    }

    public static fromEntry(value: ActorEntryValues | null | undefined): Actor | null {
        if (!value?.id) {
            return null;
        }
        const actor: Actor = {
            type: value.type as ActorType,
            id: value.id,
            displayName: value.displayName ?? ""
        };
        if (value.identityType) {
            actor.identityType = value.identityType;
        }
        return actor;
    }
}
