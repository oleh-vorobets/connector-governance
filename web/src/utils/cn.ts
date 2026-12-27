type TClassName = string | false | null | undefined;

export const cn = (...classNames: TClassName[]): string =>
  classNames.filter(Boolean).join(' ');
