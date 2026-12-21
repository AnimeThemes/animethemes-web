import type { ReactNode } from "react";

import { ResourceForm, type ResourceFormFields } from "@/components/form/ResourceForm";
import { Repeater } from "@/components/repeater/Repeater";
import { Text } from "@/components/text/Text";
import createLocalId from "@/utils/createLocalId";

interface ResourcesRepeaterProps {
    value: Array<ResourceFormFields>;
    onChange: (value: Array<ResourceFormFields>, removedPublishedIds: Array<number>) => void;
    canRemovePublished?: boolean;
    header?: ReactNode;
}

export function ResourcesRepeater({
    value,
    onChange,
    canRemovePublished = false,
    header = <Text>Resources</Text>,
}: ResourcesRepeaterProps) {
    return (
        <Repeater
            header={header}
            value={value}
            onChange={(next) =>
                onChange(
                    next,
                    value.flatMap((resource) =>
                        resource.publishedId !== undefined && !next.some((item) => item.id === resource.id)
                            ? [resource.publishedId]
                            : [],
                    ),
                )
            }
            getKey={(resource) => resource.id}
            createItem={() => ({ id: createLocalId(), site: null, link: null, external_id: null, as: null })}
            addLabel="Add Resource"
            removeLabel="Delete Resource"
            canRemove={(resource) => canRemovePublished || resource.publishedId === undefined}
            renderItem={(resource, setResource) => <ResourceForm value={resource} setValue={setResource} />}
        />
    );
}
