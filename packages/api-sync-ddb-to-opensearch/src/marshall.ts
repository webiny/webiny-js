import { marshall as baseMarshall } from "@webiny/aws-sdk/client-dynamodb/index.js";
import { unmarshall as baseUnmarshall } from "@webiny/aws-sdk/client-dynamodb/index.js";
import type { GenericRecord } from "@webiny/api/types.js";

import type { AttributeValue } from "@webiny/aws-sdk/types/index.js";

export interface MarshalledValue {
    [key: string]: AttributeValue;
}

export const marshall = (value: GenericRecord): MarshalledValue => {
    if (!value) {
        return value;
    }
    return baseMarshall(value) as MarshalledValue;
};

export const unmarshall = <T>(value?: MarshalledValue): T | undefined => {
    if (!value) {
        return undefined;
    }
    // @ts-expect-error
    return baseUnmarshall(value) as T;
};
