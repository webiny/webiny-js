import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ActorDescription } from "~/admin/domain/ActorDescription.js";
import type { TimelineActorDto } from "~/admin/domain/TimelineRecordDto.js";

/*
 * "Not everything is a person", which is the design's fifth screen and the subtlest requirement in
 * it: a reader must not have to guess whether someone was actually sitting there.
 *
 * The load-bearing case is a background task. Tasks impersonate whoever started them, so identity
 * alone cannot tell a scheduled publish from a hand-clicked one. That is exactly why the recorder
 * captures `source` separately, and exactly what these tests pin.
 */

const person: TimelineActorDto = { id: "u-1", type: "admin", displayName: "Nina Kovač" };

const redacted: TimelineActorDto = { id: "", type: "", displayName: "" };

// A signed-in person with this display name.
const personNamed = (displayName: string): ActorDescription => {
    const actor: TimelineActorDto = { id: "u-1", type: "admin", displayName };
    return ActorDescription.of({ actor, source: "admin" });
};

describe("initials", () => {
    it("takes the first and last name", () => {
        const nina = personNamed("Nina Kovač");
        const ada = personNamed("Ada Byron King");

        expect(nina.initials).toBe("NK");
        expect(ada.initials).toBe("AK");
    });

    it("takes two letters from a single word", () => {
        const actor = personNamed("webiny");

        expect(actor.initials).toBe("WE");
    });

    it("returns nothing for an empty name rather than a stray letter", () => {
        /*
         * A blank display name falls back to the id, so the blank name is reached through an id
         * that is itself only whitespace.
         */
        const actor = ActorDescription.of({
            actor: { id: "   ", type: "admin", displayName: "" },
            source: "admin"
        });

        expect(actor.initials).toBe("");
    });
});

describe("avatar colour", () => {
    it("gives one person one colour", () => {
        const first = personNamed("Nina Kovač");
        const second = personNamed("Nina Kovač");

        expect(first.color).toMatch(/^hsl\(\d+ 42% 50%\)$/);
        expect(first.color).toBe(second.color);
    });

    it("tells two people apart", () => {
        const nina = personNamed("Nina Kovač");
        const marko = personNamed("Marko Ilić");

        expect(nina.color).not.toBe(marko.color);
    });

    it("gives no colour to a machine or to someone the reader may not see", () => {
        /*
         * A machine isn't someone to recognise, and colouring a redacted actor would let a reader
         * tell two hidden people apart.
         */
        const key = ActorDescription.of({
            actor: { id: "key-1", type: "api-key", displayName: "content-sync" },
            source: "api-key"
        });
        const hidden = ActorDescription.of({ actor: redacted, source: "admin" });

        expect(key.color).toBeNull();
        expect(hidden.color).toBeNull();
    });
});

describe("a person at a keyboard", () => {
    it("gets initials and no qualifier", () => {
        const actor = ActorDescription.of({ actor: person, source: "admin" });

        expect(actor.kind).toBe("person");
        expect(actor.initials).toBe("NK");
        expect(actor.badge).toBeNull();
        /*
         * No badge and no second line: a person is the default, and badging it would put a label
         * on nearly every row.
         */
        expect(actor.via).toBeNull();
    });
});

describe("a background task", () => {
    it("keeps the person's name and says what actually ran", () => {
        /*
         * The case identity cannot answer. A scheduled publish and a hand-clicked publish arrive
         * with the same identity of the same type, because the task impersonates the initiator.
         */
        const actor = ActorDescription.of({
            actor: person,
            source: "task:cmsEntriesScheduledPublish"
        });

        expect(actor.kind).toBe("person");
        expect(actor.name).toBe("Nina Kovač");
        expect(actor.badge).toBe("Automated");
        expect(actor.via).toContain("background task");
        expect(actor.via).toContain("Nina Kovač");
        expect(actor.via).toContain("cms entries scheduled publish");
    });

    it("still qualifies the row when the task has no definition id", () => {
        const actor = ActorDescription.of({ actor: person, source: "task:" });

        expect(actor.badge).toBe("Automated");
        expect(actor.via).toBe("Ran as a background task on Nina Kovač's behalf");
    });
});

describe("an API key", () => {
    it("reads as a machine, and says the actor is the key", () => {
        // An agent using a token is indistinguishable from any other token holder, by design.
        const actor = ActorDescription.of({
            actor: { id: "key-1", type: "api-key", displayName: "content-sync" },
            source: "api-key"
        });

        expect(actor.kind).toBe("machine");
        expect(actor.machineIcon).toBe("key");
        expect(actor.badge).toBe("API key");
        expect(actor.via).toContain("key's name is recorded");
    });
});

describe("an internal write", () => {
    it("says there was no signed-in user", () => {
        const actor = ActorDescription.of({
            actor: { id: "system", type: "system", displayName: "" },
            source: "system"
        });

        expect(actor.kind).toBe("machine");
        expect(actor.machineIcon).toBe("system");
        expect(actor.badge).toBe("System");
        expect(actor.name).toBe("system");
    });
});

describe("a review step that was not a person", () => {
    it("marks an AI step as a machine, not as whoever started the review", () => {
        const actor = ActorDescription.of({
            actor: { id: "step-ai", type: "ai", displayName: "Content assistant" },
            source: "admin"
        });

        expect(actor.kind).toBe("machine");
        expect(actor.name).toBe("Content assistant");
        expect(actor.machineIcon).toBe("ai");
        expect(actor.badge).toBe("AI");
        expect(actor.via).toContain("not a person");
        expect(actor.initials).toBe("");
        expect(actor.color).toBeNull();
    });

    it("marks an automated step as a machine", () => {
        const actor = ActorDescription.of({
            actor: { id: "step-auto", type: "automation", displayName: "Spell check" },
            source: "admin"
        });

        expect(actor.kind).toBe("machine");
        expect(actor.name).toBe("Spell check");
        expect(actor.machineIcon).toBe("automation");
        expect(actor.badge).toBe("Automation");
        expect(actor.via).toContain("not a person");
        expect(actor.color).toBeNull();
    });

    it("marks an AI step as a machine even when it ran inside a background task", () => {
        // AI steps run as background tasks, whose source would otherwise read as a person's task.
        const actor = ActorDescription.of({
            actor: { id: "step-ai", type: "ai", displayName: "Content assistant" },
            source: "task:workflowsRunAiStep"
        });

        expect(actor.kind).toBe("machine");
        expect(actor.badge).toBe("AI");
    });
});

describe("an actor the reader may not see", () => {
    it("says Someone, not Unknown", () => {
        /*
         * The system knows who it was; the reader is not permitted to. Those are different
         * statements, and "Unknown" would claim the wrong one.
         */
        const actor = ActorDescription.of({ actor: redacted, source: "admin" });

        expect(actor.kind).toBe("redacted");
        expect(actor.name).toBe("Someone");
        expect(actor.initials).toBe("");
        expect(actor.badge).toBeNull();
    });

    it("stays redacted even for a task, which would otherwise name the person", () => {
        const actor = ActorDescription.of({ actor: redacted, source: "task:scheduledPublish" });

        expect(actor.kind).toBe("redacted");
        expect(actor.via).toBeNull();
    });
});

describe("an identity with no display name", () => {
    it("falls back to the id rather than rendering blank", () => {
        const actor = ActorDescription.of({
            actor: { id: "u-9", type: "admin", displayName: "" },
            source: "admin"
        });

        expect(actor.name).toBe("u-9");
    });
});
