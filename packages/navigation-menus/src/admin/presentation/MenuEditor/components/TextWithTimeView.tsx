import React from "react";
import { TimeAgo } from "@webiny/admin-ui";
import type { TextWithTime } from "~/admin/domain/TextWithTime.js";

export interface TextWithTimeViewProps {
    value: TextWithTime;
}

export const TextWithTimeView = ({ value }: TextWithTimeViewProps) => (
    <>
        {value.before}
        {value.time ? <TimeAgo datetime={value.time} /> : null}
        {value.after}
    </>
);
