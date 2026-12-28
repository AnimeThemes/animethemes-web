import { Row } from "@/components/box/Flex";
import { ExternalLink } from "@/components/external-link/ExternalLink";
import { TextArea } from "@/components/form/TextArea";
import { FormSection, FormSectionTitle } from "@/components/layout/EditorLayout";

interface SubmissionSourcesProps {
    id: string;
    value: string;
    onChange: (value: string) => void;
}

export function SubmissionSources({ id, value, onChange }: SubmissionSourcesProps) {
    return (
        <FormSection>
            <Row $wrap style={{ "--align-items": "center", "--justify-content": "space-between", "--gap": "8px" }}>
                <FormSectionTitle as="label" htmlFor={id}>
                    Sources
                </FormSectionTitle>
                <ExternalLink href="https://api-docs.animethemes.moe/wiki/submissions/">
                    Submission guidelines
                </ExternalLink>
            </Row>
            <TextArea
                id={id}
                value={value}
                onChange={(event) => onChange(event.target.value)}
                placeholder="Links or references supporting your submission"
                rows={4}
                required
            />
        </FormSection>
    );
}
