import { createFeature } from "@webiny/feature/admin";
import { ContentEntriesCacheProvider } from "./ContentEntriesCacheProvider.js";
import { GetEntryFeature } from "./getEntry/feature.js";
import { ListEntriesFeature } from "./listEntries/feature.js";
import { CreateEntryFeature } from "./createEntry/feature.js";
import { DuplicateEntryFeature } from "./duplicateEntry/feature.js";
import { UpdateEntryFeature } from "./updateEntry/feature.js";
import { PublishEntryFeature } from "./publishEntry/feature.js";
import { UnpublishEntryFeature } from "./unpublishEntry/feature.js";
import { DeleteEntryFeature } from "./deleteEntry/feature.js";
import { DeleteEntryRevisionFeature } from "./deleteEntryRevision/feature.js";
import { CreateRevisionFromFeature } from "./createRevisionFrom/feature.js";
import { ListRevisionsFeature } from "./listRevisions/feature.js";
import { UpdateRevisionDescriptionFeature } from "./updateRevisionDescription/feature.js";
import { SingletonEditorFeature } from "./singletonEditor/feature.js";
import { MoveEntryFeature } from "./moveEntry/feature.js";
import { BulkActionFeature } from "./bulkAction/feature.js";
import { BulkPublishEntriesByIdsFeature } from "./bulkPublishEntriesByIds/feature.js";
import { BulkUnpublishEntriesByIdsFeature } from "./bulkUnpublishEntriesByIds/feature.js";
import { BulkDeleteEntriesByIdsFeature } from "./bulkDeleteEntriesByIds/feature.js";
import { BulkMoveEntriesByIdsFeature } from "./bulkMoveEntriesByIds/feature.js";
import { BulkPublishEntriesByQueryFeature } from "./bulkPublishEntriesByQuery/feature.js";
import { BulkUnpublishEntriesByQueryFeature } from "./bulkUnpublishEntriesByQuery/feature.js";
import { BulkDeleteEntriesByQueryFeature } from "./bulkDeleteEntriesByQuery/feature.js";
import { BulkMoveEntriesByQueryFeature } from "./bulkMoveEntriesByQuery/feature.js";
import { SearchContentEntriesFeature } from "./searchContentEntries/feature.js";
import { ListUsersWhoCanReadEntriesFeature } from "./listUsersWhoCanReadEntries/feature.js";
import { GetContentEntriesFeature } from "./getContentEntries/feature.js";
import { ReferenceTitlesFeature } from "./referenceTitles/feature.js";
import { ValueTransformersFeature } from "./valueTransformers/feature.js";
import { EntryGraphQLFields } from "./EntryGraphQLFields.js";

export const ContentEntryFeature = createFeature({
    name: "CmsContentEntry",
    register(container) {
        container.register(EntryGraphQLFields).inSingletonScope();
        container.register(ContentEntriesCacheProvider).inSingletonScope();

        ValueTransformersFeature.register(container);
        GetEntryFeature.register(container);
        ListEntriesFeature.register(container);
        SearchContentEntriesFeature.register(container);
        ListUsersWhoCanReadEntriesFeature.register(container);
        GetContentEntriesFeature.register(container);
        ReferenceTitlesFeature.register(container);
        CreateEntryFeature.register(container);
        DuplicateEntryFeature.register(container);
        UpdateEntryFeature.register(container);
        PublishEntryFeature.register(container);
        UnpublishEntryFeature.register(container);
        DeleteEntryFeature.register(container);
        DeleteEntryRevisionFeature.register(container);
        CreateRevisionFromFeature.register(container);
        ListRevisionsFeature.register(container);
        UpdateRevisionDescriptionFeature.register(container);
        SingletonEditorFeature.register(container);
        MoveEntryFeature.register(container);
        BulkActionFeature.register(container);
        BulkPublishEntriesByIdsFeature.register(container);
        BulkUnpublishEntriesByIdsFeature.register(container);
        BulkDeleteEntriesByIdsFeature.register(container);
        BulkMoveEntriesByIdsFeature.register(container);
        BulkPublishEntriesByQueryFeature.register(container);
        BulkUnpublishEntriesByQueryFeature.register(container);
        BulkDeleteEntriesByQueryFeature.register(container);
        BulkMoveEntriesByQueryFeature.register(container);
    }
});
