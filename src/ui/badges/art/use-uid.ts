import { useId } from 'react';

/** A name for the gradients of one picture. React's own marks are not safe inside `url(#...)`. */
export const useUid = (): string => `ba${useId().replace(/\W/g, '')}`;
