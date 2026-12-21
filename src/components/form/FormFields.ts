import styled, { css } from "styled-components";

export const FormFields = styled.div`
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 140px), 1fr));
    gap: 12px;
    align-items: end;
`;

export const FormGrid = styled.div<{ $columns: number }>`
    display: grid;
    grid-template-columns: repeat(${({ $columns }) => $columns}, minmax(0, 1fr));
    gap: 24px;
    width: 100%;
`;

export const FormField = styled.div<{ $span?: number }>`
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;

    ${({ $span }) =>
        $span &&
        css`
            grid-column: span ${$span};
        `}
`;
