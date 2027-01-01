import { createImplementation } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import { FindUserRecordsUseCase as Abstraction } from "./abstractions.js";
import { UserRecordsReader } from "./abstractions.js";
import { UserStorageError } from "~/features/users/shared/errors.js";

class FindUserRecordsUseCaseImpl implements Abstraction.Interface {
    constructor(private recordsReader: UserRecordsReader.Interface) {}

    async execute(id: string): Abstraction.Return {
        const records = await this.recordsReader.readAll(id);
        if (records.isFail()) {
            return Result.fail(records.error);
        }

        // Not even one tenant may be left out: the caller acts on "there are no other records".
        const [error] = records.value.errors;
        if (error) {
            return Result.fail(new UserStorageError(error));
        }
        return Result.ok(records.value.answers.flat());
    }
}

export const FindUserRecordsUseCase = createImplementation({
    abstraction: Abstraction,
    implementation: FindUserRecordsUseCaseImpl,
    dependencies: [UserRecordsReader]
});
