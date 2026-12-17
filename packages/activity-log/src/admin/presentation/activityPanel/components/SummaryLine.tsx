import React from "react";
import { cn } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { ActivityPanelPresenter } from "../abstractions.js";
import { SentenceSegment } from "./SentenceSegment.js";
import { SummaryMark } from "./SummaryMark.js";

interface SummaryLineProps {
    sentence: ActivityPanelPresenter.Sentence;
}

/**
 * A sentence, a step back in weight when it only names the fields. That step is what tells a
 * restatement of the chips below from an exact record, without a label on either.
 */
export const SummaryLine = ({ sentence }: SummaryLineProps) => (
    <Text
        as={"div"}
        size={"md"}
        className={cn(
            "text-wrap-pretty",
            sentence.kind === "fields" ? "text-neutral-strong" : "text-neutral-primary"
        )}
    >
        {sentence.segments.map((segment, index) => (
            <SentenceSegment key={index} segment={segment} />
        ))}
        <SummaryMark generated={sentence.generated} />
    </Text>
);
