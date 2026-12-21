import type { ReactNode } from "react";

import { SynonymsForm, type SynonymsFormFields } from "@/components/form/SynonymsForm";
import { Repeater } from "@/components/repeater/Repeater";
import { Text } from "@/components/text/Text";
import createLocalId from "@/utils/createLocalId";

interface SynonymsRepeaterProps {
    value: Array<SynonymsFormFields>;
    onChange: (value: Array<SynonymsFormFields>, removedPublishedIds: Array<number>) => void;
    canRemovePublished?: boolean;
    header?: ReactNode;
}

export function SynonymsRepeater({
    value,
    onChange,
    canRemovePublished = false,
    header = <Text>Synonyms</Text>,
}: SynonymsRepeaterProps) {
    return (
        <Repeater<SynonymsFormFields>
            header={header}
            value={value}
            onChange={(next) =>
                onChange(
                    next,
                    value.flatMap((synonym) =>
                        synonym.publishedId !== undefined && !next.some((item) => item.id === synonym.id)
                            ? [synonym.publishedId]
                            : [],
                    ),
                )
            }
            getKey={(synonym) => synonym.id}
            createItem={() => ({ id: createLocalId(), language: "", text: "" })}
            addLabel="Add Synonym"
            removeLabel="Delete Synonym"
            canRemove={(synonym) => canRemovePublished || synonym.publishedId === undefined}
            renderItem={(synonym, update) => <SynonymsForm value={synonym} setValue={update} />}
        />
    );
}
