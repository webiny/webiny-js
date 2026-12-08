import { BaseError } from "@webiny/feature/api";

export class CreateTenantError extends BaseError {
    override readonly code = "Tenancy/Tenant/CreateFailed" as const;

    constructor(data: any) {
        super({
            message: `Failed to create tenant`,
            data
        });
    }
}

export class TenantAlreadyExistsError extends BaseError<{ id: string }> {
    override readonly code = "Tenancy/Tenant/AlreadyExists" as const;

    constructor(id: string) {
        super({
            message: `Tenant "${id}" already exists.`,
            data: { id }
        });
    }
}

export class InvalidTenantIdError extends BaseError<{ id: string; character: string }> {
    override readonly code = "Tenancy/Tenant/InvalidId" as const;

    constructor(id: string, character: string) {
        super({
            message: `Tenant id "${id}" may not contain "${character}".`,
            data: { id, character }
        });
    }
}

export class ParentTenantNotFoundError extends BaseError<{ id: string; parent: string }> {
    override readonly code = "Tenancy/Tenant/ParentNotFound" as const;

    constructor(id: string, parent: string) {
        super({
            message: `Tenant "${id}" can't be created: its parent tenant "${parent}" doesn't exist.`,
            data: { id, parent }
        });
    }
}
