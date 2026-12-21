import styled from "styled-components";

import { Column, Row } from "@/components/box/Flex";
import { Text } from "@/components/text/Text";
import theme from "@/theme";

export const EditorForm = styled.form`
    position: relative;
`;

export const FormLayout = styled.div`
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

export const FormSidebar = styled(Column)`
    --gap: 24px;

    position: sticky;
    top: 24px;

    @media (max-width: 800px) {
        position: static;
    }
`;

export const FormContent = styled(Column)`
    --gap: 32px;

    min-width: 0;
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

export const FormRow = styled(Row)`
    --gap: 16px;
    --align-items: center;

    width: 100%;
`;

export const FormSection = styled.div`
    display: flex;
    flex-direction: column;
    gap: 24px;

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
