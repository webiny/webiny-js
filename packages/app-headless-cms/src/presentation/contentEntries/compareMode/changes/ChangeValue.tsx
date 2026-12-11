import React from "react";
import { makeDecoratable } from "@webiny/react-composition";
import { cn } from "@webiny/admin-ui";
import type { IEntryChange } from "~/domain/contentEntry/diff/index.js";
import { diffWords } from "./wordDiff.js";
import { childFields, fileName, itemSummary, valueText } from "./valueText.js";

export interface ChangeValueProps {
    change: IEntryChange;
}

/** Field types whose old and new text is shown as one text, with the changed words marked. */
const WORD_DIFF_TYPES = ["text", "long-text", "rich-text"];

const REMOVED = "rounded-xs bg-destructive-subtle line-through decoration-1";
const ADDED = "rounded-xs bg-success-subtle";

const Muted = ({ children }: { children: React.ReactNode }) => (
    <span className={"text-neutral-muted"}>{children}</span>
);

const Empty = () => <Muted>(empty)</Muted>;

const WordDiff = ({ before, after }: { before: string; after: string }) => {
    const parts = diffWords(before, after);
    return (
        <span className={"whitespace-pre-wrap"}>
            {parts.map((part, index) => {
                let className: string | undefined;
                if (part.kind === "removed") {
                    className = REMOVED;
                } else if (part.kind === "added") {
                    className = ADDED;
                }
                return (
                    <span key={index} className={className}>
                        {part.text}
                    </span>
                );
            })}
        </span>
    );
};

/** The old value and the new one, as two lines: struck out, then marked as added. */
const BeforeAfter = ({ before, after }: { before: string; after: string }) => (
    <span className={"flex flex-col items-start gap-xs"}>
        {before ? <span className={REMOVED}>{before}</span> : <Empty />}
        {after ? <span className={ADDED}>{after}</span> : <Empty />}
    </span>
);

const FileBox = ({ value, kind }: { value: unknown; kind: "removed" | "added" }) => (
    <span
        className={cn(
            "flex min-w-0 flex-1 items-center rounded-md px-sm py-xs",
            kind === "removed" ? "bg-destructive-subtle" : "bg-success-subtle"
        )}
    >
        <span className={cn("truncate", kind === "removed" && "line-through")}>
            {fileName(value)}
        </span>
    </span>
);

const ChangedValue = ({ change }: ChangeValueProps) => {
    const { field } = change;
    if (field.type === "file" && !field.list) {
        return (
            <span className={"flex gap-sm"}>
                {change.baselineValue ? (
                    <FileBox value={change.baselineValue} kind={"removed"} />
                ) : null}
                {change.currentValue ? (
                    <FileBox value={change.currentValue} kind={"added"} />
                ) : null}
            </span>
        );
    }
    const before = valueText(field, change.baselineValue);
    const after = valueText(field, change.currentValue);
    if (WORD_DIFF_TYPES.includes(field.type) && before && after) {
        return <WordDiff before={before} after={after} />;
    }
    return <BeforeAfter before={before} after={after} />;
};

const ItemValue = ({ change }: ChangeValueProps) => {
    const removed = change.kind === "removed";
    const item = removed ? change.baselineValue : change.currentValue;
    const fields = childFields(change.field, item, change.template);
    const summary = itemSummary(fields, item);
    if (!summary) {
        return <Empty />;
    }
    return <span className={removed ? REMOVED : ADDED}>{summary}</span>;
};

const MovedValue = ({ change }: ChangeValueProps) => {
    const from = (change.item?.baselineIndex ?? 0) + 1;
    const to = (change.item?.currentIndex ?? 0) + 1;
    return <Muted>{`Moved from position ${from} to ${to}.`}</Muted>;
};

/**
 * What changed, under the card's title. Text reads as one text with the changed words marked,
 * a file as the old file and the new one, an added or removed list item as the values of its
 * fields. Decorate it to show the values of a field type in another way.
 */
export const ChangeValue = makeDecoratable("CmsCompareChangeValue", (props: ChangeValueProps) => {
    const { change } = props;
    if (change.kind === "changed") {
        return <ChangedValue change={change} />;
    }
    if (change.kind === "moved") {
        return <MovedValue change={change} />;
    }
    return <ItemValue change={change} />;
});
