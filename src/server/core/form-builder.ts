import type { Form, FormField } from '@devvit/web/shared';
import type { AnalyzerField } from './analyzer';

export function buildContextForm(fields: AnalyzerField[]): Form {
  const formFields: FormField[] = fields.map((f) => toFormField(f));

  return {
    title: 'ContextGuard — Add Missing Context',
    description:
      'Your post is missing some context the community usually needs to help. ' +
      'Fill in the fields below — they were chosen based on the type of post you wrote. ' +
      'Once submitted, this information is appended to your post as a structured comment.',
    acceptLabel: 'Submit context',
    cancelLabel: 'Cancel',
    fields: formFields,
  };
}

function toFormField(field: AnalyzerField): FormField {
  if (field.type === 'select') {
    return {
      type: 'select',
      name: field.name,
      label: field.label,
      required: field.required,
      helpText: field.helpText,
      options: field.options ?? [],
    };
  }
  if (field.type === 'paragraph') {
    return {
      type: 'paragraph',
      name: field.name,
      label: field.label,
      required: field.required,
      helpText: field.helpText,
    };
  }
  return {
    type: 'string',
    name: field.name,
    label: field.label,
    required: field.required,
    helpText: field.helpText,
  };
}

export function renderContextMarkdown(args: {
  fields: AnalyzerField[];
  values: Record<string, unknown>;
}): string {
  const rows = args.fields.map((field) => {
    const raw = args.values[field.name];
    const label = field.label;
    const value = formatFieldValue(field, raw);
    return `| **${escapeCell(label)}** | ${escapeCell(value)} |`;
  });

  return [
    '## 📋 Context Added via ContextGuard',
    '',
    '| Field | Value |',
    '|---|---|',
    ...rows,
    '',
    '---',
    '_Submitted by the post author through the ContextGuard form._',
  ].join('\n');
}

function formatFieldValue(field: AnalyzerField, raw: unknown): string {
  if (field.type === 'select') {
    const selected = Array.isArray(raw) ? raw[0] : raw;
    if (typeof selected !== 'string') return '_(not provided)_';
    const match = field.options?.find((o) => o.value === selected);
    return match?.label ?? selected;
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    return trimmed.length > 0 ? trimmed : '_(not provided)_';
  }
  return '_(not provided)_';
}

function escapeCell(text: string): string {
  return text.replace(/\r?\n/g, '<br>').replace(/\|/g, '\\|');
}
