import { ResourceForm, type ResourceFormFields } from "@/components/form/ResourceForm";
import { createRepeaterId } from "@/components/repeater/EntityRepeater";
import { Repeater } from "@/components/repeater/Repeater";
import { Text } from "@/components/text/Text";

interface ResourcesRepeaterProps {
    value: Array<ResourceFormFields>;
    onChange: (value: Array<ResourceFormFields>, removedPublishedIds: Array<number>) => void;
    canRemovePublished?: boolean;
}

export function ResourcesRepeater({ value, onChange, canRemovePublished = false }: ResourcesRepeaterProps) {
    return (
        <Repeater
            header={<Text>Resources</Text>}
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
            createItem={() => ({
                id: createRepeaterId(),
                site: null,
                link: null,
                external_id: null,
                as: null,
            })}
            addLabel="Add Resource"
            removeLabel="Delete Resource"
            canRemove={(resource) => canRemovePublished || resource.publishedId === undefined}
            renderItem={(resource, setResource) => <ResourceForm value={resource} setValue={setResource} />}
        />
    );
}
