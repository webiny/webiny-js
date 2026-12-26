import React from "react";
import type { SentenceSegment as Segment } from "~/admin/domain/TimelineSentence.js";

interface SentenceSegmentProps {
    segment: Segment;
}

/**
 * A field name carries weight, being what a reader scans for. A quoted value is marked the way a
 * field chip is, so "from … to …" has a visible seam between the two values.
 */
export const SentenceSegment = ({ segment }: SentenceSegmentProps) => {
    if (segment.kind === "field") {
        return <span className={"font-semibold"}>{segment.text}</span>;
    }

    if (segment.kind === "value") {
        return (
            <span className={"mx-px rounded-xs bg-neutral-light px-xxs text-neutral-primary"}>
                {segment.text}
            </span>
        );
    }

    return <>{segment.text}</>;
};
