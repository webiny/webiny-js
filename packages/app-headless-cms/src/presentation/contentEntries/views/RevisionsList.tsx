import React from "react";
import { observer } from "mobx-react-lite";
import { useFeature } from "@webiny/app";
import { List } from "@webiny/admin-ui";
import { OverlayLoader } from "@webiny/admin-ui";
import { i18n } from "@webiny/app/i18n/index.js";
import { RevisionsListFeature } from "../revisionsList/feature.js";
import { RevisionListItem } from "./RevisionListItem.js";

const t = i18n.ns("app-headless-cms/admin/plugins/content-details/content-revisions");

export const RevisionsList = observer(() => {
    const { presenter: revisionsPresenter } = useFeature(RevisionsListFeature);
    const { vm } = revisionsPresenter;

    return (
        <div className={"relative"}>
            {vm.loading && <OverlayLoader />}
            {vm.revisions.length ? (
                <List data-testid={"cms.content-form.revisions"}>
                    {vm.items.map(item => (
                        <RevisionListItem item={item} key={item.revision.id} />
                    ))}
                </List>
            ) : (
                <div className={"p-lg"}>{t`No revisions to show.`}</div>
            )}
        </div>
    );
});
