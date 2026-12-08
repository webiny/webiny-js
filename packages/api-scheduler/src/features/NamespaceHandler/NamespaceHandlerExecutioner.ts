import { NamespaceHandler } from "./abstractions.js";
import { NamespaceHandlerExecutioner as NamespaceHandlerExecutionerAbstraction } from "./abstractions.js";
import { Result } from "@webiny/feature/exports/api.js";
import { NamespaceHandlerNotFoundError } from "~/domain/errors.js";
import type { GenericRecord } from "@webiny/api/types.js";

class NamespaceHandlerExecutionerImpl implements NamespaceHandlerExecutionerAbstraction.Interface {
    public constructor(
        private readonly namespaceHandlers: NamespaceHandler.Interface<GenericRecord>[]
    ) {}

    public async execute(
        params: NamespaceHandlerExecutionerAbstraction.Params
    ): NamespaceHandlerExecutionerAbstraction.Response {
        for (const handler of this.namespaceHandlers) {
            if (handler.canHandle(params.namespace) === false) {
                continue;
            }
            return handler.execute(params);
        }

        return Result.fail(new NamespaceHandlerNotFoundError(params.namespace));
    }
}

export const NamespaceHandlerExecutioner =
    NamespaceHandlerExecutionerAbstraction.createImplementation({
        implementation: NamespaceHandlerExecutionerImpl,
        dependencies: [
            [
                NamespaceHandler,
                {
                    multiple: true
                }
            ]
        ]
    });
