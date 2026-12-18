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
import { ModelDeleteCopy } from "~/admin/Components/ModelDelete/ModelDeleteCopy.js";
import "./ModelBoundToWorkflowError.js";

export const ModelDeleteWorkflowError = FullyDeleteModelError.createDecorator(Original => {
    return function ModelDeleteWorkflowErrorDecorator(props) {
        const router = useRouter();
        const permission = useWorkflowsPermission();
        const error = props.error;
        let workflow;
        if (error.is("Workflows/Model/BoundToWorkflow")) {
            workflow = error.data?.workflows?.[0];
        }

        if (!workflow) {
            return <Original {...props} />;
        }

        const copy = ModelDeleteCopy.of({
            modelName: props.model.name,
            workflowName: workflow.name,
            canManage: permission.editor
        });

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
