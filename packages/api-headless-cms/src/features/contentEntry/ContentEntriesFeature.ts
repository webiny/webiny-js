import { createFeature } from "@webiny/feature/api";
import { CreateEntryFeature } from "./CreateEntry/feature.js";
import { CreateEntryRevisionFromFeature } from "./CreateEntryRevisionFrom/feature.js";
import { DuplicateEntryFeature } from "./DuplicateEntry/feature.js";
import { UpdateEntryFeature } from "./UpdateEntry/feature.js";
import { ValidateEntryFeature } from "./ValidateEntry/feature.js";
import { MoveEntryFeature } from "./MoveEntry/feature.js";
import { RepublishEntryFeature } from "./RepublishEntry/feature.js";
import { PublishEntryFeature } from "./PublishEntry/feature.js";
import { GetRevisionByIdFeature } from "./GetRevisionById/feature.js";
import { ListEntriesFeature } from "./ListEntries/feature.js";
import { GetEntriesByIdsFeature } from "./GetEntriesByIds/feature.js";
import { GetEntryByIdFeature } from "./GetEntryById/feature.js";
import { GetPublishedEntriesByIdsFeature } from "./GetPublishedEntriesByIds/feature.js";
import { GetLatestEntriesByIdsFeature } from "./GetLatestEntriesByIds/feature.js";
import { GetRevisionsByEntryIdFeature } from "./GetRevisionsByEntryId/feature.js";
import { GetPreviousRevisionByEntryIdFeature } from "./GetPreviousRevisionByEntryId/feature.js";
import { GetEntryFeature } from "./GetEntry/feature.js";
import { DeleteEntryFeature } from "./DeleteEntry/feature.js";
import { DeleteEntryRevisionFeature } from "./DeleteEntryRevision/feature.js";
import { DeleteMultipleEntriesFeature } from "./DeleteMultipleEntries/feature.js";
import { RestoreEntryFromBinFeature } from "./RestoreEntryFromBin/feature.js";
import { GetLatestRevisionByEntryIdFeature } from "./GetLatestRevisionByEntryId/feature.js";
import { GetPublishedRevisionByEntryIdFeature } from "./GetPublishedRevisionByEntryId/feature.js";
import { UnpublishEntryFeature } from "./UnpublishEntry/feature.js";
import { GetUniqueFieldValuesFeature } from "./GetUniqueFieldValues/feature.js";
import { GetLatestSingletonEntryFeature } from "./GetLatestSingletonEntry/feature.js";
import { GetPublishedSingletonEntryFeature } from "./GetPublishedSingletonEntry/feature.js";
import { GetSingletonEntryRevisionFeature } from "./GetSingletonEntryRevision/feature.js";
import { ListSingletonEntryRevisionsFeature } from "./ListSingletonEntryRevisions/feature.js";
import { UpdateSingletonEntryRevisionDescriptionFeature } from "./UpdateSingletonEntryRevisionDescription/feature.js";
import { CreateSingletonEntryRevisionFromFeature } from "./CreateSingletonEntryRevisionFrom/feature.js";
import { PublishSingletonEntryFeature } from "./PublishSingletonEntry/feature.js";
import { UnpublishSingletonEntryFeature } from "./UnpublishSingletonEntry/feature.js";
import { DeleteSingletonEntryRevisionFeature } from "./DeleteSingletonEntryRevision/feature.js";
import { ListUsersWhoCanReadEntriesFeature } from "./ListUsersWhoCanReadEntries/feature.js";
import { UpdateSingletonEntryFeature } from "./UpdateSingletonEntry/feature.js";
import { ContentEntryTraverserFeature } from "./ContentEntryTraverser/feature.js";
import { UpdateRevisionDescriptionFeature } from "./UpdateRevisionDescription/feature.js";
import { UpdateEntrySystemFeature } from "./UpdateEntrySystem/feature.js";
import { EntryDataFactoriesFeature } from "./entryDataFactories/EntryDataFactoriesFeature.js";
import { RuntimeTenantImplementation } from "~/features/runtimeTenant/index.js";
import { EntryEventPublisherFeature } from "./EntryEventPublisher/feature.js";

export const ContentEntriesFeature = createFeature({
    name: "ContentEntries",
    register(container) {
        container.register(RuntimeTenantImplementation);
        EntryDataFactoriesFeature.register(container);
        EntryEventPublisherFeature.register(container);
        // Query features
        GetRevisionByIdFeature.register(container);
        GetEntriesByIdsFeature.register(container);
        GetEntryByIdFeature.register(container);
        GetPublishedEntriesByIdsFeature.register(container);
        GetPublishedRevisionByEntryIdFeature.register(container);
        GetLatestEntriesByIdsFeature.register(container);
        GetLatestRevisionByEntryIdFeature.register(container);
        GetRevisionsByEntryIdFeature.register(container);
        GetPreviousRevisionByEntryIdFeature.register(container);
        GetEntryFeature.register(container);
        ListEntriesFeature.register(container);
        GetUniqueFieldValuesFeature.register(container);
        ListUsersWhoCanReadEntriesFeature.register(container);

        // Provider features
        ContentEntryTraverserFeature.register(container);

        // Command features
        CreateEntryFeature.register(container);
        CreateEntryRevisionFromFeature.register(container);
        DuplicateEntryFeature.register(container);
        UpdateEntryFeature.register(container);
        UpdateRevisionDescriptionFeature.register(container);
        UpdateEntrySystemFeature.register(container);
        ValidateEntryFeature.register(container);
        MoveEntryFeature.register(container);
        PublishEntryFeature.register(container);
        UnpublishEntryFeature.register(container);
        RepublishEntryFeature.register(container);
        DeleteEntryFeature.register(container);
        DeleteEntryRevisionFeature.register(container);
        DeleteMultipleEntriesFeature.register(container);
        RestoreEntryFromBinFeature.register(container);
        UpdateSingletonEntryFeature.register(container);
        GetLatestSingletonEntryFeature.register(container);
        GetPublishedSingletonEntryFeature.register(container);
        GetSingletonEntryRevisionFeature.register(container);
        ListSingletonEntryRevisionsFeature.register(container);
        UpdateSingletonEntryRevisionDescriptionFeature.register(container);
        CreateSingletonEntryRevisionFromFeature.register(container);
        PublishSingletonEntryFeature.register(container);
        UnpublishSingletonEntryFeature.register(container);
        DeleteSingletonEntryRevisionFeature.register(container);
    }
});
