import { Result } from "@webiny/feature/api";
import type { CopySource } from "./CopySource.js";
import type { CopyTarget } from "./CopyTarget.js";
import { TenantCopySourceNotSupportedError } from "./errors.js";
import { TenantCopyTargetNotSupportedError } from "./errors.js";
import type { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";

type MoveKindsError = TenantCopySourceNotSupportedError | TenantCopyTargetNotSupportedError;

/* Finds the kinds of data that a move takes from one storage to the other. */
export class MoveKinds {
    public constructor(
        private readonly source: CopySource,
        private readonly target: CopyTarget
    ) {}

    /* In copy order. Fails when the target would lack a kind that the tenant can have. */
    public async list(sourceStorage: string): Promise<Result<TenantDataKind[], MoveKindsError>> {
        const readable = await this.source.getKinds();
        const writable = await this.target.getKinds();

        const notWritable = readable.missingFrom(writable);
        if (writable.isEmpty() || !notWritable.isEmpty()) {
            return Result.fail(
                new TenantCopyTargetNotSupportedError(this.target.storage, notWritable)
            );
        }
        const notReadable = writable.missingFrom(readable).withoutOptional();
        if (!notReadable.isEmpty()) {
            return Result.fail(new TenantCopySourceNotSupportedError(sourceStorage, notReadable));
        }
        return Result.ok(readable.inCopyOrder());
    }
}
