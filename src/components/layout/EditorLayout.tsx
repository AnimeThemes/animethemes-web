import type { ReactNode, SubmitEvent } from "react";
import styled from "styled-components";
import Link from "next/link";

import { faArrowRight, faFloppyDisk } from "@fortawesome/free-solid-svg-icons";

import { Column } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { Icon } from "@/components/icon/Icon";
import { Text } from "@/components/text/Text";
import { Busy } from "@/components/utils/Busy";
import theme from "@/theme";

const StyledLayout = styled.form`
    display: grid;
    grid-template-columns: 200px minmax(0, 1fr);
    align-items: start;
    gap: 40px;
    width: 100%;

    @media (max-width: 800px) {
        grid-template-columns: minmax(0, 1fr);
        gap: 24px;
    }
`;

const StyledSidebar = styled(Column)`
    --gap: 24px;

    position: sticky;
    top: 24px;

    @media (max-width: 800px) {
        position: static;
    }
`;

const StyledContent = styled(Column).attrs({ as: "fieldset" })`
    --gap: 32px;

    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
`;

export const FormTab = styled.button<{ $active: boolean }>`
    width: 100%;
    padding: 12px 16px;
    border: none;
    border-radius: 4px;
    background: ${({ $active }) => ($active ? "rgba(128, 128, 128, 0.1)" : "transparent")};
    color: ${theme.colors["text"]};
    font-weight: ${({ $active }) => ($active ? 600 : 400)};
    text-align: left;
    cursor: pointer;

    &:hover {
        background: rgba(128, 128, 128, 0.15);
    }
`;

export const FormTabPanel = styled(Column)`
    --gap: 32px;

    &[hidden] {
        display: none;
    }
`;

export const FormSection = styled(Column)`
    --gap: 24px;

    width: 100%;
    min-width: 0;
    box-sizing: border-box;
    padding: 24px;

    color: ${theme.colors["text-disabled"]};
    border: 1px solid rgba(255, 255, 255, 0.06);
    border-radius: 8px;
`;

export const FormSectionTitle = styled(Text)`
    font-size: 16px;
    font-weight: 600;
`;

export interface EditorTab<K extends string> {
    key: K;
    label: string;
}

interface EditorLayoutProps<K extends string> {
    tabs: ReadonlyArray<EditorTab<K>>;
    activeTab: K;
    onTabChange: (tab: K) => void;
    onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
    busy: boolean;
    canSave: boolean;
    disabled: boolean;
    error?: string;
    link?: { href: string; label: string };
    viewLink?: { href: string; label: string };
    beforeSave?: ReactNode;
    sidebar?: ReactNode;
    children: ReactNode;
}

export function EditorLayout<K extends string>({
    tabs,
    activeTab,
    onTabChange,
    onSubmit,
    busy,
    canSave,
    disabled,
    error,
    link,
    viewLink,
    beforeSave,
    sidebar,
    children,
}: EditorLayoutProps<K>) {
    return (
        <StyledLayout noValidate onSubmit={onSubmit}>
            <StyledSidebar>
                {link && (
                    <Text as={Link} href={link.href} link>
                        {link.label}
                    </Text>
                )}
                {error && <Text role="alert">{error}</Text>}
                <Column style={{ "--gap": "4px" }}>
                    {tabs.map((tab) => (
                        <FormTab
                            key={tab.key}
                            type="button"
                            $active={activeTab === tab.key}
                            onClick={() => onTabChange(tab.key)}
                        >
                            {tab.label}
                        </FormTab>
                    ))}
                </Column>
                {viewLink && (
                    <Button asChild style={{ gap: "8px" }}>
                        <Link href={viewLink.href}>
                            {viewLink.label} <Icon icon={faArrowRight} aria-hidden />
                        </Link>
                    </Button>
                )}
                {beforeSave}
                <Button type="submit" variant="primary" disabled={busy || !canSave}>
                    <Busy isBusy={busy}>
                        <Icon icon={faFloppyDisk} aria-hidden style={{ marginInlineEnd: 8 }} />
                        Save
                    </Busy>
                </Button>
                {sidebar}
            </StyledSidebar>
            <StyledContent disabled={disabled}>{children}</StyledContent>
        </StyledLayout>
    );
}
