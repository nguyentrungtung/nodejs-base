import { useMemo } from 'react';
import type { EmailTemplateDetail } from '@entities/email-template/types';

const PARAM_REGEX = /\{\{([a-z][a-z0-9_]*)\}\}/g;

interface PreviewResult {
  renderedSubject: string;
  renderedHtml: string;
  layoutType: 'full' | 'container';
  warnings: string[];
}

export function useTemplatePreview(
  template: EmailTemplateDetail | undefined,
  values: Record<string, string>,
): PreviewResult {
  return useMemo(() => {
    if (!template) {
      return { renderedSubject: '', renderedHtml: '', layoutType: 'container', warnings: [] };
    }

    const warnings: string[] = [];

    const substitute = (text: string) =>
      text.replace(PARAM_REGEX, (_, key) => {
        const val = values[key];
        if (val === undefined || val === '') {
          warnings.push(`Missing value for param: {{${key}}}`);
          return `{{${key}}}`;
        }
        return val;
      });

    const renderedSubject = substitute(template.subject);
    const renderedBody = substitute(template.bodyHtml);

    const renderedHtml =
      template.layoutType === 'container'
        ? `<div style="max-width:600px;margin:0 auto;padding:0 24px;font-family:sans-serif">${renderedBody}</div>`
        : renderedBody;

    return { renderedSubject, renderedHtml, layoutType: template.layoutType, warnings };
  }, [template, values]);
}
