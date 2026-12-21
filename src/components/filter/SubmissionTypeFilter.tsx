import { Listbox, ListboxOption } from "@/components/listbox/Listbox";
import type { SubmissionType } from "@/graphql/generated/graphql";

interface SubmissionTypeFilterProps {
    value: SubmissionType | null;
    onChange: (value: SubmissionType | null) => void;
}

export function SubmissionTypeFilter({ value, onChange }: SubmissionTypeFilterProps) {
    return (
        <Listbox
            aria-label="Submission type"
            value={value}
            onValueChange={(type) => onChange(type as SubmissionType | null)}
            nullable
            resettable
        >
            <ListboxOption value={null}>All Types</ListboxOption>
            <ListboxOption value="ANIME">Anime</ListboxOption>
            <ListboxOption value="ARTIST">Artist</ListboxOption>
        </Listbox>
    );
}
