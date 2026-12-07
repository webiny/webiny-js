import { BulkActionState } from "@webiny/app-admin/components/BulkActions/BulkActionState.js";
import { toBulkActionResults } from "@webiny/app-admin/components/BulkActions/toBulkActionResults.js";
import type { FmFile } from "~/features/shared/types.js";
import { BulkMoveFilesByIdsUseCase } from "~/features/bulkMoveFilesByIds/abstractions.js";
import { BulkMoveFilesPresenter as Abstraction } from "./abstractions.js";
import { toBulkActionTargets } from "./toBulkActionTargets.js";

class BulkMoveFilesPresenterImpl implements Abstraction.Interface {
    private state = new BulkActionState();

    constructor(private bulkMoveFiles: BulkMoveFilesByIdsUseCase.Interface) {}

    get vm() {
        return this.state.vm;
    }

    async execute(files: FmFile[], folderId: string): Promise<void> {
        await this.state.run(async () => {
            const outcome = await this.bulkMoveFiles.execute({
                ids: files.map(file => file.id),
                folderId
            });
            return toBulkActionResults(toBulkActionTargets(files), outcome, {
                success: "File successfully moved."
            });
        });
    }
}

export const BulkMoveFilesPresenter = Abstraction.createImplementation({
    implementation: BulkMoveFilesPresenterImpl,
    dependencies: [BulkMoveFilesByIdsUseCase]
});
