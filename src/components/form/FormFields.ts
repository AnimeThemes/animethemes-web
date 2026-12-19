import styled from "styled-components";

export const FormFields = styled.div`
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 140px), 1fr));
    gap: 12px;
    align-items: end;
`;

export const FormField = styled.div`
    display: grid;
    gap: 6px;
    min-width: 0;
`;
