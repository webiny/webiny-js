import { BaseError } from "@webiny/feature/api";

export class CreateTenantError extends BaseError {
    override readonly code = "CREATE_TENANT" as const;

    constructor(data: any) {
        super({
            message: `Failed to create tenant`,
            data
        });
    }
}

export class TenantAlreadyExistsError extends BaseError<{ id: string }> {
    override readonly code = "TENANT_ALREADY_EXISTS" as const;

    constructor(id: string) {
        super({
            message: `Tenant "${id}" already exists.`,
            data: { id }
        });
    }
}

export class InvalidTenantIdError extends BaseError<{ id: string; character: string }> {
    override readonly code = "INVALID_TENANT_ID" as const;

    constructor(id: string, character: string) {
        super({
            message: `Tenant id "${id}" may not contain "${character}".`,
            data: { id, character }
        });
    }
}

export class ParentTenantNotFoundError extends BaseError<{ id: string; parent: string }> {
    override readonly code = "PARENT_TENANT_NOT_FOUND" as const;

    constructor(id: string, parent: string) {
        super({
            message: `Tenant "${id}" can't be created: its parent tenant "${parent}" doesn't exist.`,
            data: { id, parent }
        });
    }
}
