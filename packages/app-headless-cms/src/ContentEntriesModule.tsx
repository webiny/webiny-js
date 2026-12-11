import React from "react";
import { AdminConfig } from "@webiny/app-admin";
import { AdvancedSearchConfigs } from "@webiny/app-aco/components/AdvancedSearch/AdvancedSearchConfigs";
import {
    InternalContentEntryEditorConfig,
    InternalContentEntryListConfig
} from "~/admin/config/contentEntries/index.js";

import {
    ActionDelete,
    ActionMove,
    ActionPublish,
    ActionUnpublish
} from "~/admin/components/ContentEntries/BulkActions/index.js";

import {
    TRASH_ENTRY_DIALOG,
    PUBLISH_ENTRY_DIALOG,
    UNPUBLISH_ENTRY_DIALOG,
    DUPLICATE_ENTRY_DIALOG
} from "~/presentation/contentEntries/list/ContentEntriesPresenter.js";
import { DeleteFolder, EditFolder, SetFolderPermissions } from "@webiny/app-aco";
import {
    ChangeEntryStatus,
    DeleteEntry,
    DuplicateEntry,
    EditEntry,
    MoveEntry
} from "~/admin/components/ContentEntries/Table/Actions/index.js";
import {
    CellActions,
    CellAuthor,
    CellCreated,
    CellLive,
    CellModified,
    CellName,
    CellStatus
} from "~/admin/components/ContentEntries/Table/Cells/index.js";
import { IsModelPublishable } from "~/admin/components/IsModelPublishable.js";
import { FilterByStatus } from "~/admin/components/ContentEntries/FilterByStatus.js";
import { Ref } from "~/admin/components/ContentEntries/Filters/RefFieldRenderer.js";
import { CmsTrashBin } from "~/presentation/contentEntries/trashBin/CmsTrashBin.js";
import { TrashEntryConfirmDialog } from "~/admin/components/Dialogs/TrashEntryConfirmDialog.js";
import { PublishEntryConfirmDialog } from "~/admin/components/Dialogs/PublishEntryConfirmDialog.js";
import { UnpublishEntryConfirmDialog } from "~/admin/components/Dialogs/UnpublishEntryConfirmDialog.js";
import { DuplicateEntryConfirmDialog } from "~/admin/components/Dialogs/DuplicateEntryConfirmDialog.js";
import { DeleteRevisionConfirmDialog } from "~/admin/components/Dialogs/DeleteRevisionConfirmDialog.js";
import { EditRevisionNoteDialog } from "~/admin/components/Dialogs/EditRevisionNoteDialog.js";
import {
    DELETE_REVISION_DIALOG,
    EDIT_REVISION_NOTE_DIALOG
} from "~/presentation/contentEntries/revisionsList/RevisionsListPresenter.js";
import { RevisionSelector } from "~/presentation/contentEntries/views/actions/RevisionSelector.js";
import { ContentFormOptionsMenu } from "~/presentation/contentEntries/views/actions/ContentFormOptionsMenu.js";
import { SaveContentButton } from "~/presentation/contentEntries/views/actions/SaveContentButton.js";
import { SaveAndPublishButton } from "~/presentation/contentEntries/views/actions/SaveAndPublishButton.js";
import { IsNotSingletonModel } from "~/admin/components/IsNotSingletonModel.js";
import { DeleteEntryMenuItem } from "~/presentation/contentEntries/views/actions/DeleteEntryMenuItem.js";
import { ShowRevisionListMenuItem } from "~/presentation/contentEntries/views/actions/ShowRevisionListMenuItem.js";
import { UnpublishEntryMenuItem } from "~/presentation/contentEntries/views/actions/UnpublishEntryMenuItem.js";
import { CreateNewRevisionButton } from "~/presentation/contentEntries/views/actions/CreateNewRevisionButton.js";
import { PublishOnlyButton } from "~/presentation/contentEntries/views/actions/PublishOnlyButton.js";
import { ShowChangesButton } from "~/presentation/contentEntries/compareMode/ShowChangesButton.js";
import { ComparePanel } from "~/presentation/contentEntries/compareMode/ComparePanel.js";

const { Browser } = InternalContentEntryListConfig;
const { Actions, Panel } = InternalContentEntryEditorConfig;

export const ContentEntriesModule = () => {
    return (
        <>
            <AdminConfig>
                <AdminConfig.Dialog
                    name={TRASH_ENTRY_DIALOG}
                    element={<TrashEntryConfirmDialog />}
                />
                <AdminConfig.Dialog
                    name={PUBLISH_ENTRY_DIALOG}
                    element={<PublishEntryConfirmDialog />}
                />
                <AdminConfig.Dialog
                    name={UNPUBLISH_ENTRY_DIALOG}
                    element={<UnpublishEntryConfirmDialog />}
                />
                <AdminConfig.Dialog
                    name={DUPLICATE_ENTRY_DIALOG}
                    element={<DuplicateEntryConfirmDialog />}
                />
                <AdminConfig.Dialog
                    name={DELETE_REVISION_DIALOG}
                    element={<DeleteRevisionConfirmDialog />}
                />
                <AdminConfig.Dialog
                    name={EDIT_REVISION_NOTE_DIALOG}
                    element={<EditRevisionNoteDialog />}
                />
            </AdminConfig>
            <InternalContentEntryListConfig>
                <AdvancedSearchConfigs />
                <IsModelPublishable>
                    <Browser.Filter name={"status"} element={<FilterByStatus />} />
                    <Browser.BulkAction name={"publish"} element={<ActionPublish />} />
                    <Browser.BulkAction name={"unpublish"} element={<ActionUnpublish />} />
                </IsModelPublishable>
                <Browser.Sidebar.Footer name={"trashBin"} element={<CmsTrashBin />} />
                <Browser.BulkAction name={"move"} element={<ActionMove />} />
                <Browser.BulkAction name={"delete"} element={<ActionDelete />} />
                <Browser.Folder.Action name={"edit"} element={<EditFolder />} />
                <Browser.Folder.Action name={"permissions"} element={<SetFolderPermissions />} />
                <Browser.Folder.Action name={"delete"} element={<DeleteFolder />} />
                <Browser.Entry.Action name={"edit"} element={<EditEntry />} />
                <IsModelPublishable>
                    <Browser.Entry.Action name={"status"} element={<ChangeEntryStatus />} />
                </IsModelPublishable>
                <Browser.Entry.Action name={"move"} element={<MoveEntry />} />
                <Browser.Entry.Action name={"duplicate"} element={<DuplicateEntry />} />
                <Browser.Entry.Action name={"delete"} element={<DeleteEntry />} after={"$last"} />
                <Browser.Table.Column
                    name={"name"}
                    header={"Name"}
                    cell={<CellName />}
                    sortable={true}
                    hideable={false}
                    size={200}
                />
                <Browser.Table.Column name={"createdBy"} header={"Author"} cell={<CellAuthor />} />
                <Browser.Table.Column
                    name={"createdOn"}
                    header={"Created"}
                    cell={<CellCreated />}
                    sortable={true}
                />
                <Browser.Table.Column
                    name={"savedOn"}
                    header={"Modified"}
                    cell={<CellModified />}
                    sortable={true}
                />
                <IsModelPublishable>
                    <Browser.Table.Column
                        name={"status"}
                        header={"Status"}
                        cell={<CellStatus />}
                        truncate={false}
                    />
                    <Browser.Table.Column
                        name={"live"}
                        header={"Live"}
                        truncate={false}
                        sortable={true}
                        cell={<CellLive />}
                    />
                </IsModelPublishable>
                <Browser.Table.Column
                    name={"actions"}
                    header={""}
                    cell={<CellActions />}
                    size={56}
                    resizable={false}
                    hideable={false}
                    truncate={false}
                    className={"flex justify-center"}
                />
                <Browser.AdvancedSearch.FieldRenderer
                    name={"ref"}
                    type={Browser.AdvancedSearch.FieldRenderer.FieldType.REF}
                    element={<Ref />}
                />
            </InternalContentEntryListConfig>
            <InternalContentEntryEditorConfig>
                <IsModelPublishable>
                    <Actions.ButtonAction name={"showChanges"} element={<ShowChangesButton />} />
                    <Actions.ButtonAction
                        name={"revisionSelector"}
                        element={<RevisionSelector />}
                    />
                    {/* Registered first, so it sits next to the form. */}
                    <Panel name={"compare"} element={<ComparePanel />} />
                </IsModelPublishable>
                <Actions.ButtonAction name={"optionsMenu"} element={<ContentFormOptionsMenu />} />
                <Actions.ButtonAction name={"save"} element={<SaveContentButton />} />
                <IsModelPublishable>
                    <Actions.ButtonAction
                        name={"cms/createNewRevision"}
                        element={<CreateNewRevisionButton />}
                    />
                    <Actions.ButtonAction name={"publish"} element={<SaveAndPublishButton />} />
                    <Actions.ButtonAction name={"publishOnly"} element={<PublishOnlyButton />} />
                </IsModelPublishable>
                <IsNotSingletonModel>
                    <Actions.MenuItemAction
                        name={"delete"}
                        element={<DeleteEntryMenuItem />}
                        after={"$last"}
                    />
                </IsNotSingletonModel>
                <IsModelPublishable>
                    <Actions.MenuItemAction
                        name={"showRevisionsList"}
                        element={<ShowRevisionListMenuItem />}
                    />
                    <Actions.MenuItemAction
                        name={"unpublish"}
                        element={<UnpublishEntryMenuItem />}
                    />
                </IsModelPublishable>
            </InternalContentEntryEditorConfig>
        </>
    );
};
