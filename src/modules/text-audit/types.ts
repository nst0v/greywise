export type TextLocale = 'ru' | 'uk';
export type TextSeverity = 'error' | 'warn';

export type TextFinding = {
  rule: string;
  severity: TextSeverity;
  text: string;
  explanation: string;
  suggestion: string;
};

export type TextAuditOptions = {
  styleExempt?: boolean;
  screen?: string;
  fanVoice?: boolean;
};

export type SlopRule = {
  id: string;
  severity: TextSeverity;
  explanation: string;
  suggestion: string;
  pattern?: RegExp;
  style?: boolean;
};
