import React from "react";
import { Alert } from "@webiny/admin-ui";
import { Link } from "@webiny/admin-ui";
import { Heading } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { useRouter } from "@webiny/app-admin";
import { FullyDeleteModelError } from "@webiny/app-headless-cms/presentation/contentModels/components/fullDelete/dialog/FullyDeleteModelError.js";
import { useWorkflowsPermission } from "@webiny/workflows/admin/presentation/permissions/useWorkflowsPermission.js";
import { ReactComponent as AccountTreeIcon } from "@webiny/icons/account_tree.svg";
import { Routes } from "~/admin/routes.js";
import { getModelDeleteWorkflowCopy } from "./getModelDeleteWorkflowCopy.js";
import "./ModelBoundToWorkflowError.js";

/*
 * A model delete the server refused because a workflow uses the model (UI-18, QBZ-38): names the
 * workflow in one sentence with an Open workflow link for someone who may manage workflows; anyone
 * else gets the heading and the ask. Any other error stays as it was.
 */
export const ModelDeleteWorkflowError = FullyDeleteModelError.createDecorator(Original => {
    return function ModelDeleteWorkflowErrorDecorator(props) {
        const router = useRouter();
        const permission = useWorkflowsPermission();
        const error = props.error;
        const workflow = error.is("Workflows/Model/BoundToWorkflow")
            ? error.data?.workflows?.[0]
            : undefined;

        if (!workflow) {
            return <Original {...props} />;
        }

        const copy = getModelDeleteWorkflowCopy({
            modelName: props.model.name,
            workflowName: workflow.name,
            canManage: permission.editor
        });

        // Opens the editor on the model whose delete was refused.
        const workflowLink = router.getLink(Routes.ContentModels.Workflows, {
            modelId: props.model.modelId
        });

        if (copy.title === null) {
            return (
                <Alert type={"danger"}>
                    <div className={"flex flex-col gap-xs"}>
                        <Text>{copy.body}</Text>
                        {copy.showLink ? <Link to={workflowLink}>{"Open workflow"}</Link> : null}
                    </div>
                </Alert>
            );
        }

        return (
            <Alert type={"danger"} icon={<AccountTreeIcon />}>
                <div className={"flex flex-col gap-xs"}>
                    <Heading level={6}>{copy.title}</Heading>
                    <Text>{copy.body}</Text>
                    {copy.showLink ? <Link to={workflowLink}>{"Open workflow"}</Link> : null}
                </div>
            </Alert>
        );
    };
});
