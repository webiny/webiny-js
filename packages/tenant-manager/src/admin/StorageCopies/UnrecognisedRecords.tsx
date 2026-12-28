import React from "react";
import { Alert } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { IUnrecognisedRecordsVm } from "./abstractions.js";

interface UnrecognisedRecordsProps {
    records: IUnrecognisedRecordsVm;
}

export const UnrecognisedRecords = ({ records }: UnrecognisedRecordsProps) => {
    return (
        <Alert type={"warning"} variant={"subtle"}>
            <div>
                <Text as={"div"}>
                    {records.summary}, because Webiny doesn&apos;t recognise them:
                </Text>
                <ul className={"max-h-[160px] overflow-y-auto list-disc pl-md text-sm break-all"}>
                    {records.examples.map(example => (
                        <li key={example}>{example}</li>
                    ))}
                </ul>
                {records.more ? (
                    <Text as={"div"} size={"sm"}>
                        {records.more}
                    </Text>
                ) : null}
            </div>
        </Alert>
    );
};
