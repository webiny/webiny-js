import React from "react";
import { RegisterFeature } from "@webiny/app-admin";
import { ContentEntryListConfig } from "@webiny/app-headless-cms/exports/admin/cms/entry/list.js";
import { ChangeStorageAction } from "~/admin/TenantMoves/ChangeStorageAction.js";
import { TenantMovesFeature } from "~/admin/TenantMoves/feature.js";
import { ShowMoveAction } from "~/admin/TenantMoves/ShowMoveAction.js";
import { TenantMoves } from "~/admin/TenantMoves/TenantMoves.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";
import { TenantStoragesFeature } from "./feature.js";
import { TenantStorageCell } from "./TenantStorageCell.js";
import { WithStorageChoice } from "./WithStorageChoice.js";

const { Browser } = ContentEntryListConfig;

/**
 * Root's Tenant Manager, when the deploy has more than one storage: the Storage column, and moving an
 * installed tenant to another storage. Root's own storage is in the sidebar's tenant menu
 * (`ManageTenantsItem`). The Tenant form's Storage field is a plain select the API adds to the Tenant
 * model (which only root has).
 */
export const TenantStorages = () => {
    return (
        <>
            <RegisterFeature feature={TenantStoragesFeature} />
            <RegisterFeature feature={TenantMovesFeature} />
            <ContentEntryListConfig>
                <WithStorageChoice>
                    <Browser.Table.Column
                        name={"storage"}
                        header={"Storage"}
                        modelIds={[TENANT_MODEL_ID]}
                        cell={<TenantStorageCell />}
                        before={"tenant"}
                        size={180}
                    />
                    <Browser.Entry.Action
                        name={"changeStorage"}
                        modelIds={[TENANT_MODEL_ID]}
                        element={<ChangeStorageAction />}
                        before={"delete"}
                    />
                    <Browser.Entry.Action
                        name={"showStorageMove"}
                        modelIds={[TENANT_MODEL_ID]}
                        element={<ShowMoveAction />}
                        before={"delete"}
                    />
                    <TenantMoves />
                </WithStorageChoice>
            </ContentEntryListConfig>
        </>
    );
};
