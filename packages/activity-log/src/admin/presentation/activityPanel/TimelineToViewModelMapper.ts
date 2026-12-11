import { ActionDescription } from "~/admin/domain/ActionDescription.js";
import { ActorDescription } from "~/admin/domain/ActorDescription.js";
import type { ChangeGroup } from "~/admin/domain/ChangeGroup.js";
import type { DisclosedRun } from "~/admin/domain/RowDisclosure.js";
import type { DisclosedSave } from "~/admin/domain/RowDisclosure.js";
import { RowDisclosure } from "~/admin/domain/RowDisclosure.js";
import { RowSummary } from "~/admin/domain/RowSummary.js";
import type { Timeline } from "~/admin/domain/Timeline.js";
import type { TimelineGroup } from "~/admin/domain/TimelineGroup.js";
import type { TimelineItem } from "~/admin/domain/TimelineItem.js";
import type { TimelineSentence } from "~/admin/domain/TimelineSentence.js";
import type { IActivityFieldGroupVm } from "./abstractions.js";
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
        const disclosure = RowDisclosure.of(item);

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
            occurrences: item.occurrences,
            subjectLabel: summary.subjectLabel,
            hasNote: summary.hasNote,
            changedFieldCount: summary.changedFieldCount,
            hiddenFieldCount: summary.hiddenFieldCount,
            fieldsLine: summary.fieldsLine,
            truncated: summary.truncated,
            summary: TimelineToViewModelMapper.toSentence(summary.sentence),
            summaryPending: summary.sentencePending,
            runs: disclosure.runs.map(run => TimelineToViewModelMapper.toRun(run)),
            valuesAvailable: disclosure.valuesAvailable()
        };
    }

    private static toRun(run: DisclosedRun): IActivityRunVm {
        return {
            id: run.id,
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
