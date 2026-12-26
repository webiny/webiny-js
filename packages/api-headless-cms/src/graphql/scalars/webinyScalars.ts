import { AnyScalar } from "@webiny/api-graphql/builtInTypes/index.js";
import { DateScalar } from "@webiny/api-graphql/builtInTypes/index.js";
import { DateTimeScalar } from "@webiny/api-graphql/builtInTypes/index.js";
import { DateTimeZScalar } from "@webiny/api-graphql/builtInTypes/index.js";
import { IconScalar } from "@webiny/api-graphql/builtInTypes/index.js";
import { JsonScalar } from "@webiny/api-graphql/builtInTypes/index.js";
import { LongScalar } from "@webiny/api-graphql/builtInTypes/index.js";
import { NumberScalar } from "@webiny/api-graphql/builtInTypes/index.js";
import { RefInputScalar } from "@webiny/api-graphql/builtInTypes/index.js";
import { TimeScalar } from "@webiny/api-graphql/builtInTypes/index.js";
import type { GraphQLScalarType } from "graphql";
import { RevisionIdScalar } from "./RevisionId.js";

export const webinyScalars: Record<string, GraphQLScalarType> = {
    RevisionId: RevisionIdScalar,
    JSON: JsonScalar,
    Long: LongScalar,
    RefInput: RefInputScalar,
    Number: NumberScalar,
    Any: AnyScalar,
    DateTime: DateTimeScalar,
    DateTimeZ: DateTimeZScalar,
    Date: DateScalar,
    Time: TimeScalar,
    Icon: IconScalar
};
