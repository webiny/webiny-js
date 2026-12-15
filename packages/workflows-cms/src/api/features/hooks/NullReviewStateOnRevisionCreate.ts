import { EntryRevisionBeforeCreateEventHandler } from "@webiny/api-headless-cms/features/contentEntry/CreateEntryRevisionFrom/index.js";

class NullReviewStateOnRevisionCreateImpl
    implements EntryRevisionBeforeCreateEventHandler.Interface
{
    public async handle(event: EntryRevisionBeforeCreateEventHandler.Event): Promise<void> {
        const { entry } = event.payload;
        entry.system = { ...entry.system, workflow: null };
    }
}

export const NullReviewStateOnRevisionCreate =
    EntryRevisionBeforeCreateEventHandler.createImplementation({
        implementation: NullReviewStateOnRevisionCreateImpl,
        dependencies: []
    });
