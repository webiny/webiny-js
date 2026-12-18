import type { TimelineActorDto } from "./TimelineRecordDto.js";

/** Which glyph a non-human writer gets. The components map these to icons. */
export type MachineIcon = "key" | "system" | "ai" | "automation";

export type ActorKind = "person" | "machine" | "redacted";

export interface ActorDescriptionParams {
    actor: TimelineActorDto;
    source: string;
}

/**
 * Who or what made a change, and whether a person was actually present.
 *
 * Read from the identity and the `source` the API resolved at write time. `source` exists because
 * the identity can't tell: a scheduled publish and a hand-clicked one arrive with the same
 * identity, because the task runs as the person who started it.
 *
 * A background task is a `person`: the name on the record is a real human's. That the person wasn't
 * at their desk is what `via` says.
 */
export class ActorDescription {
    private static readonly TASK_PREFIX = "task:";

    private constructor(
        /** `person` shows initials, `machine` an icon, `redacted` neither. */
        readonly kind: ActorKind,
        readonly name: string,
        /** Up to two letters for the avatar. Empty unless `kind` is `person`. */
        readonly initials: string,
        readonly machineIcon: MachineIcon | null,
        /** Names the kind of writer when it wasn't a person at a keyboard. */
        readonly badge: string | null,
        /**
         * What actually ran, when something acted on a person's behalf. Says only what `source`
         * supports: who scheduled a publish, or which person owns an API key, isn't recorded.
         */
        readonly via: string | null,
        /**
         * The avatar colour, the same hash and `hsl` the comments drawer uses, so one person is one
         * colour in both panels. Only people get one: a machine isn't someone to recognise, and
         * colouring a redacted actor would let a reader tell two hidden people apart.
         */
        readonly color: string | null
    ) {}

    static of(params: ActorDescriptionParams): ActorDescription {
        const { actor, source } = params;

        if (actor.id === "") {
            // "Someone" rather than "Unknown": the system knows, this reader may not.
            return new ActorDescription("redacted", "Someone", "", null, null, null, null);
        }

        const displayName = actor.displayName ?? "";
        let name = displayName;
        if (displayName.trim() === "") {
            name = actor.id;
        }

        /*
         * An AI or automation review step is not an identity: its actor type says which it is. It
         * comes first, because such a step often runs inside a background task.
         */
        if (actor.type === "ai") {
            const via = "An AI review step, not a person.";
            return new ActorDescription("machine", name, "", "ai", "AI", via, null);
        }

        if (actor.type === "automation") {
            const via = "An automated review step, not a person.";
            return new ActorDescription("machine", name, "", "automation", "Automation", via, null);
        }

        if (source.startsWith(ActorDescription.TASK_PREFIX)) {
            const definitionId = source.slice(ActorDescription.TASK_PREFIX.length);
            return ActorDescription.task(name, definitionId);
        }

        if (source === "api-key") {
            // The actor is the key. Its name is recorded because a token holder isn't a person.
            const via = "Written with an API key. The key's name is recorded, not a person's.";
            return new ActorDescription("machine", name, "", "key", "API key", via, null);
        }

        if (source === "system") {
            const via = "No signed-in user. An internal or infrastructure write.";
            return new ActorDescription("machine", name, "", "system", "System", via, null);
        }

        // A signed-in person at a keyboard is the default, so it carries no badge and no via line.
        return ActorDescription.person(name, null, null);
    }

    private static task(name: string, definitionId: string): ActorDescription {
        const ranAs = `Ran as a background task on ${name}'s behalf`;

        if (definitionId === "") {
            return ActorDescription.person(name, "Automated", ranAs);
        }

        const taskName = ActorDescription.taskName(definitionId);
        return ActorDescription.person(name, "Automated", `${ranAs} · ${taskName}`);
    }

    private static person(
        name: string,
        badge: string | null,
        via: string | null
    ): ActorDescription {
        const initials = ActorDescription.initialsOf(name);
        const color = ActorDescription.colorOf(name);

        return new ActorDescription("person", name, initials, null, badge, via, color);
    }

    /**
     * "Nina Kovač" reads "NK", a single word its first two letters, and an empty name nothing: a
     * stray letter from an id would read as a real person's initial.
     */
    private static initialsOf(name: string): string {
        const words = name.trim().split(/\s+/).filter(Boolean);

        if (words.length === 0) {
            return "";
        }

        if (words.length === 1) {
            return words[0]!.slice(0, 2).toUpperCase();
        }

        const first = words[0]!.charAt(0);
        const last = words[words.length - 1]!.charAt(0);
        return `${first}${last}`.toUpperCase();
    }

    private static colorOf(name: string): string {
        let hash = 0;

        for (let index = 0; index < name.length; index++) {
            hash = (hash * 31 + name.charCodeAt(index)) % 360;
        }

        return `hsl(${hash} 42% 50%)`;
    }

    /** A task definition id such as `cmsEntriesScheduledPublish`, made readable. */
    private static taskName(definitionId: string): string {
        const spaced = definitionId
            .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
            .replace(/[_-]+/g, " ")
            .trim()
            .toLowerCase();

        if (spaced === "") {
            return definitionId;
        }

        return spaced;
    }
}
