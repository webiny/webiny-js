import type { ActivitySource } from "./ActivitySource.js";
import { EntryValues } from "./EntryValues.js";
import type { FreeTextFields } from "./FreeTextFields.js";
import { SummaryValues } from "./SummaryValues.js";
import type { ChangesetEntry } from "./types.js";
import type { SummarySkipReason } from "./types.js";

/** The settings a route is decided by. All of them are in the summary config. */
export interface SummaryRouteRules {
    /** Off means no content is sent to a model. Saves are still described mechanically. */
    enabled: boolean;
    /** Above this many changed paths, a sentence adds nothing over a count. */
    maxPaths: number;
    /** How many free-text paths make a save worth a model on their own. */
    minFreeTextPaths: number;
    /** With exactly one free-text path, how many changed paths in all it takes to qualify. */
    singleFreeTextMinPaths: number;
    /** Serialised bundle ceiling in bytes. Above it, nothing is stored or sent. */
    maxValueBytes: number;
}

export interface SummaryRouteParams {
    changeset: ChangesetEntry[];
    /** The entry as it was, when the event carries one. */
    before: Record<string, unknown> | undefined;
    after: Record<string, unknown>;
    /** Where the write came from. */
    source: ActivitySource;
    /**
     * Whether a model can be reached at all. Asked last, only of a save every other check would send
     * to a model: finding out reads settings and decrypts keys, and most saves are settled without it.
     */
    isAiAvailable: () => Promise<boolean>;
    freeTextFields: FreeTextFields;
    rules: SummaryRouteRules;
}

/**
 * How a save is described: written by a model (`ai`), rendered from its values (`deterministic`),
 * or not at all (`none`).
 *
 * The same change always takes the same route. The order is the point: everything that survives the
 * first two checks is described, and the caps after them decide only whether a model is worth it.
 * The caps bound what is stored on a record and sent to a provider, and a mechanical render does
 * neither.
 *
 * Every route carries a reason, even one with a sentence, so "why is there no AI summary on this
 * row" stays answerable.
 */
export class SummaryRoute {
    private constructor(
        readonly kind: "ai" | "deterministic" | "none",
        /** The changed paths' values. Empty on the `none` route. */
        readonly values: SummaryValues,
        /** Why a model is not used. Absent on the `ai` route. */
        readonly reason: SummarySkipReason | undefined
    ) {}

    static async decide(params: SummaryRouteParams): Promise<SummaryRoute> {
        const { changeset, rules } = params;

        // Only a person in the admin is described.
        if (!params.source.isInteractive()) {
            return SummaryRoute.none("not-interactive");
        }

        // No before means no diff: a publish, a move or a trashing changes no field values.
        if (!params.before || changeset.length === 0) {
            return SummaryRoute.none("structural-only");
        }

        // Blocks added, removed or moved: the operation and the block name say it all.
        if (changeset.every(change => Boolean(change.operation))) {
            return SummaryRoute.none("structural-only");
        }

        const values = SummaryValues.between({
            changeset,
            before: EntryValues.from(params.before),
            after: EntryValues.from(params.after)
        });

        if (!rules.enabled) {
            return SummaryRoute.deterministic(values, "disabled");
        }

        if (changeset.length > rules.maxPaths) {
            return SummaryRoute.deterministic(values, "too-many-paths");
        }

        const freeTextPaths = values.entries.filter(entry =>
            params.freeTextFields.isFreeText(entry)
        ).length;

        /*
         * Two prose fields is a reworked section. One is described well enough by naming it, unless
         * it sits amid a busy save: a body rewritten while several headings were retouched is the
         * change a sentence captures and a list of field names does not.
         */
        const busyWithOne = freeTextPaths === 1 && changeset.length >= rules.singleFreeTextMinPaths;

        if (freeTextPaths < rules.minFreeTextPaths && !busyWithOne) {
            return SummaryRoute.deterministic(values, "too-few-text-fields");
        }

        if (values.byteSize() > rules.maxValueBytes) {
            return SummaryRoute.deterministic(values, "values-too-large");
        }

        // Last: the only check that leaves memory, asked only of a save a model would write.
        const aiAvailable = await params.isAiAvailable();

        if (!aiAvailable) {
            return SummaryRoute.deterministic(values, "ai-unavailable");
        }

        return new SummaryRoute("ai", values, undefined);
    }

    private static none(reason: SummarySkipReason): SummaryRoute {
        return new SummaryRoute("none", SummaryValues.from([]), reason);
    }

    private static deterministic(values: SummaryValues, reason: SummarySkipReason): SummaryRoute {
        return new SummaryRoute("deterministic", values, reason);
    }
}
