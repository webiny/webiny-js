import { BulkActionState } from "@webiny/app-admin/components/BulkActions/BulkActionState.js";
import { toBulkActionResults } from "@webiny/app-admin/components/BulkActions/toBulkActionResults.js";
import type { FmFile } from "~/features/shared/types.js";
import { BulkDeleteFilesByIdsUseCase } from "~/features/bulkDeleteFilesByIds/abstractions.js";
import { BulkDeleteFilesPresenter as Abstraction } from "./abstractions.js";
import { toBulkActionTargets } from "./toBulkActionTargets.js";

class BulkDeleteFilesPresenterImpl implements Abstraction.Interface {
    private state = new BulkActionState();

    constructor(private bulkDeleteFiles: BulkDeleteFilesByIdsUseCase.Interface) {}

    get vm() {
        return this.state.vm;
    }

    async execute(files: FmFile[]): Promise<void> {
        await this.state.run(async () => {
            const outcome = await this.bulkDeleteFiles.execute({
                ids: files.map(file => file.id)
            });
            return toBulkActionResults(toBulkActionTargets(files), outcome, {
                success: "File successfully deleted."
            });
        });
    }
}

export const BulkDeleteFilesPresenter = Abstraction.createImplementation({
    implementation: BulkDeleteFilesPresenterImpl,
    dependencies: [BulkDeleteFilesByIdsUseCase]
});
