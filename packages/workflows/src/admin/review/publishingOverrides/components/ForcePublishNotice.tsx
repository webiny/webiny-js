import React from "react";
import { Alert } from "@webiny/admin-ui";

export interface ForcePublishNoticeProps {
    text: string;
}

export const ForcePublishNotice = ({ text }: ForcePublishNoticeProps) => {
    return (
        <Alert type={"warning"} variant={"subtle"} className={"mb-md"}>
            {text}
        </Alert>
    );
};
