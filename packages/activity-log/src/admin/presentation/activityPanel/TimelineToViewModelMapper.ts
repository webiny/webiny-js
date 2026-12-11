import { ActionDescription } from "~/admin/domain/ActionDescription.js";
import { ActorDescription } from "~/admin/domain/ActorDescription.js";
import type { ChangeGroup } from "~/admin/domain/ChangeGroup.js";
import type { FilterOptions } from "~/admin/domain/FilterOptions.js";
import type { DisclosedRun } from "~/admin/domain/RowDisclosure.js";
import type { DisclosedSave } from "~/admin/domain/RowDisclosure.js";
import { RowDisclosure } from "~/admin/domain/RowDisclosure.js";
import { RowSummary } from "~/admin/domain/RowSummary.js";
import type { Timeline } from "~/admin/domain/Timeline.js";
import type { TimelineGroup } from "~/admin/domain/TimelineGroup.js";
import type { TimelineItem } from "~/admin/domain/TimelineItem.js";
import type { TimelineSentence } from "~/admin/domain/TimelineSentence.js";
import type { TimelineCoverage } from "~/admin/domain/TimelineState.js";
import type { TimelineFilters } from "~/admin/domain/TimelineFilters.js";
import { Timestamp } from "~/admin/domain/Timestamp.js";
import type { IActivityFieldGroupVm } from "./abstractions.js";
import type { IActivityFilterMenuVm } from "./abstractions.js";
import type { IActivityRevisionGroupVm } from "./abstractions.js";
import type { IActivityRowVm } from "./abstractions.js";
import type { IActivityRunVm } from "./abstractions.js";
import type { IActivitySaveVm } from "./abstractions.js";
import type { IActivitySentenceVm } from "./abstractions.js";

/** Turns the domain's timeline into plain, render-ready values for the panel's view model. */
export class TimelineToViewModelMapper {
    /**
     * The hint names the two dropdowns only while the filter bar shows them. With the bar shut, it
     * points at the one control that is always there, which carries the filter count for this.
     */
    static emptyFilteredHint(filterBarOpen: boolean): string {
        if (filterBarOpen) {
            return "Set either dropdown back to All to widen the timeline.";
        }

        return "Open the filter bar and set either dropdown back to All to widen the timeline.";
    }

    /** Says where the timeline starts when it doesn't cover the entry's whole life. */
    static coverageNotice(coverage: TimelineCoverage): string | null {
        if (coverage.kind === "complete") {
            return null;
        }

        const recordedFrom = Timestamp.of(coverage.recordedFrom).exact();
        return `History before ${recordedFrom} was not recorded. Activity began being captured at that point.`;
    }

    static revisionMenu(options: FilterOptions, filters: TimelineFilters): IActivityFilterMenuVm {
        const count = options.revisions.length;
        const allLabel = "All revisions";
        let note = `${count} revisions have recorded activity.`;
        let label = allLabel;

        if (count === 1) {
            note = "1 revision has recorded activity.";
        }

        const choices = options.revisions.map(option => {
            const selected = option.revision === filters.revision;

            if (selected) {
                label = option.label;
            }

            return {
                value: option.revision,
                label: option.label,
                selected,
                rowsLabel: TimelineToViewModelMapper.rowsLabel(option.rows),
                status: option.status,
                actorKind: null
            };
        });

        return {
            offered: true,
            label,
            allLabel,
            set: filters.revision !== null,
            clearLabel: "Clear revision filter",
            note,
            choices
        };
    }

    /**
     * Not offered when every actor is withheld: a reader who may not see who acted can't filter by
     * who acted, and the API refuses the attempt.
     */
    static actorMenu(options: FilterOptions, filters: TimelineFilters): IActivityFilterMenuVm {
        const count = options.actors.length;
        const allLabel = "All actors";
        let note = `${count} people and keys have touched this entry.`;
        let label = allLabel;

        if (count === 1) {
            note = "1 person or key has touched this entry.";
        }

        const choices = options.actors.map(option => {
            const selected = option.id === filters.actorId;
            let actorKind: "person" | "machine" = "person";

            if (selected) {
                label = option.displayName;
            }

            if (option.isMachine) {
                actorKind = "machine";
            }

            return {
                value: option.id,
                label: option.displayName,
                selected,
                rowsLabel: TimelineToViewModelMapper.rowsLabel(option.rows),
                status: null,
                actorKind
            };
        });

        return {
            offered: count > 0,
            label,
            allLabel,
            set: filters.actorId !== null,
            clearLabel: "Clear person filter",
            note,
            choices
        };
    }

    static toGroups(
        timeline: Timeline,
        overrides: Readonly<Record<string, boolean>>
    ): IActivityRevisionGroupVm[] {
        const disclosure = timeline.revisionDisclosure(overrides);

        return timeline.groups.map(group => {
            const open = disclosure.isOpen(group.revision.id);
            return TimelineToViewModelMapper.toGroup(timeline, group, open);
        });
    }

    private static toGroup(
        timeline: Timeline,
        group: TimelineGroup,
        open: boolean
    ): IActivityRevisionGroupVm {
        return {
            revision: group.revision.id,
            label: group.label(),
            meta: group.meta(),
            who: group.who(),
            isCurrent: timeline.isCurrent(group),
            status: timeline.statusOf(group),
            open,
            rows: group.items.map(item => TimelineToViewModelMapper.toRow(item))
        };
    }

    private static toRow(item: TimelineItem): IActivityRowVm {
        const latest = item.latest;
        const action = ActionDescription.of(item);
        const actor = ActorDescription.of({ actor: latest.actor, source: latest.source });
        const summary = RowSummary.of(item);
        const latestTime = Timestamp.of(latest.timestamp);
        const earliestTime = Timestamp.of(item.earliestTimestamp);
        let exactTime = latestTime.exact();

        if (item.spansTime()) {
            exactTime = earliestTime.exactUntil(latestTime);
        }

        // What an opened row shows is built the first time something reads it, and kept. Most
        // rows are never opened, and every save in one costs its clocks and field groups.
        let disclosure: RowDisclosure | null = null;
        let runs: IActivityRunVm[] | null = null;

        return {
            id: latest.id,
            action: latest.action,
            sentence: action.sentence,
            badge: action.badge,
            actor: {
                kind: actor.kind,
                name: actor.name,
                initials: actor.initials,
                machineIcon: actor.machineIcon,
                badge: actor.badge,
                via: actor.via,
                color: actor.color
            },
            source: latest.source,
            timestamp: latest.timestamp,
            earliestTimestamp: item.earliestTimestamp,
            spansTime: item.spansTime(),
            timeIsValid: latestTime.isValid(),
            exactTime,
            occurrences: item.occurrences,
            subjectLabel: summary.subjectLabel,
            hasNote: summary.hasNote,
            changedFieldCount: summary.changedFieldCount,
            hiddenFieldCount: summary.hiddenFieldCount,
            fieldsLine: summary.fieldsLine,
            truncated: summary.truncated,
            expandable: summary.changedFieldCount > 0,
            summary: TimelineToViewModelMapper.toSentence(summary.sentence),
            summaryPending: summary.sentencePending,
            get runs(): IActivityRunVm[] {
                if (runs === null) {
                    disclosure ??= RowDisclosure.of(item);
                    runs = disclosure.runs.map(run => TimelineToViewModelMapper.toRun(run));
                }

                return runs;
            },
            get valuesAvailable(): false {
                disclosure ??= RowDisclosure.of(item);
                return disclosure.valuesAvailable();
            }
        };
    }

    private static toRun(run: DisclosedRun): IActivityRunVm {
        // Saves are newest first, so the last one is where the run began.
        const firstSave = run.saves[run.saves.length - 1];
        let clock = "";

        if (firstSave) {
            clock = Timestamp.of(firstSave.timestamp).clock();
        }

        return {
            id: run.id,
            clock,
            sentence: TimelineToViewModelMapper.toSentence(run.sentence),
            pending: run.pending,
            showSaveTimes: run.showSaveTimes,
            grouped: run.grouped,
            saves: run.saves.map(save => TimelineToViewModelMapper.toSave(save))
        };
    }

    private static toSave(save: DisclosedSave): IActivitySaveVm {
        return {
            id: save.id,
            timestamp: save.timestamp,
            clock: Timestamp.of(save.timestamp).preciseClock(),
            truncated: save.truncated,
            groups: save.groups.map(group => TimelineToViewModelMapper.toFieldGroup(group))
        };
    }

    private static toFieldGroup(group: ChangeGroup): IActivityFieldGroupVm {
        return {
            key: group.trail.key(),
            pathLabel: group.trail.elided(),
            fullPath: group.trail.full(),
            depth: group.trail.depth(),
            fields: group.fields.map(field => ({
                label: field.label,
                text: field.text(),
                position: field.position,
                operation: field.operation
            }))
        };
    }

    private static rowsLabel(rows: number): string {
        if (rows === 1) {
            return "1 row";
        }

        return `${rows} rows`;
    }

    private static toSentence(sentence: TimelineSentence | null): IActivitySentenceVm | null {
        if (!sentence) {
            return null;
        }

        return {
            text: sentence.text,
            kind: sentence.kind,
            segments: sentence.segments.map(segment => ({ ...segment })),
            generated: sentence.isGenerated()
        };
    }
}
