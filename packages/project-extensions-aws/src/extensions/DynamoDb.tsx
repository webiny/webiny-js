import React from "react";
import { z } from "zod";
import { defineExtension } from "@webiny/project/defineExtension/index.js";
import { DatabaseSetup } from "@webiny/project/extensions/index.js";
import { MainStorage } from "@webiny/project/extensions/index.js";
import { DynamoDbPitr } from "./DynamoDbPitr.js";

const DynamoDbStorage = defineExtension({
    type: "Infra/DynamoDb",
    tags: { runtimeContext: "project", hosting: "aws" },
    description: "Run the project on DynamoDB, as its main storage.",
    paramsSchema: z.object({}),
    render: () => {
        return (
            <>
                <DatabaseSetup setupName="ddb" />
                <MainStorage component="<Infra.Core.DynamoDb />" />
            </>
        );
    }
});

export const DynamoDb = Object.assign(DynamoDbStorage, { Pitr: DynamoDbPitr });
