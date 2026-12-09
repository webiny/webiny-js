import { BaseError } from "@webiny/feature/api";

type FieldNotSearchableErrorData = {
    fieldId: string;
};

export class FieldNotSearchableError extends BaseError<FieldNotSearchableErrorData> {
    override readonly code = "Cms/Entry/FieldNotSearchable" as const;

    public constructor(fieldId: string) {
        super({
            message: `Cannot list unique entry field values if the field "${fieldId}" is not searchable.`,
            data: { fieldId }
        });
    }
}
