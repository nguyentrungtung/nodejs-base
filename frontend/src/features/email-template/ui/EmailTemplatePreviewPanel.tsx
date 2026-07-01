import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Monitor, Tablet, Smartphone } from 'lucide-react';
import { Button } from '@shared/ui/button';
import { Input } from '@shared/ui/input';
import { Label } from '@shared/ui/label';
import { useTemplatePreview } from '../model/use-template-preview';
import { previewTemplate } from '../api/email-template.api';
import type { EmailTemplateDetail } from '@entities/email-template/types';

type ViewportWidth = 375 | 768 | 1280;

interface Props {
  template: EmailTemplateDetail;
  defaultValues?: Record<string, string>;
}

export function EmailTemplatePreviewPanel({ template, defaultValues = {} }: Props) {
  const { t } = useTranslation();
  const [paramValues, setParamValues] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    template.params.forEach((p) => {
      init[p.paramKey] = defaultValues[p.paramKey] ?? p.exampleValue ?? '';
    });
    return init;
  });
  const [viewport, setViewport] = useState<ViewportWidth>(1280);
  const [testEmailSent, setTestEmailSent] = useState(false);

  const { renderedSubject, renderedHtml, warnings } = useTemplatePreview(template, paramValues);

  const setParam = (key: string, value: string) =>
    setParamValues((prev) => ({ ...prev, [key]: value }));

  const handleSendTest = async () => {
    await previewTemplate(template.id, paramValues);
    setTestEmailSent(true);
    setTimeout(() => setTestEmailSent(false), 3000);
  };

  return (
    <div className="flex flex-col lg:flex-row gap-6 h-full">
      {/* Left: param form */}
      <div className="w-full lg:w-72 shrink-0 space-y-4">
        <h3 className="font-semibold text-sm">{t('ui.emailTemplates.preview.testValues')}</h3>
        {template.params.length === 0 ? (
          <p className="text-xs text-muted-foreground">{t('ui.emailTemplates.preview.noParams')}</p>
        ) : (
          template.params.map((param) => (
            <div key={param.paramKey}>
              <Label htmlFor={`pv-${param.paramKey}`} className="text-xs">
                {param.label || param.paramKey}
                {param.description && (
                  <span className="text-muted-foreground ml-1">— {param.description}</span>
                )}
              </Label>
              <Input
                id={`pv-${param.paramKey}`}
                value={paramValues[param.paramKey] ?? ''}
                onChange={(e) => setParam(param.paramKey, e.target.value)}
                placeholder={param.exampleValue ?? `{{${param.paramKey}}}`}
                className="mt-1"
              />
            </div>
          ))
        )}

        {warnings.length > 0 && (
          <div className="rounded-md bg-amber-50 border border-amber-200 p-3 space-y-1">
            {warnings.map((w, i) => (
              <p key={i} className="text-xs text-amber-700">{w}</p>
            ))}
          </div>
        )}
      </div>

      {/* Right: preview */}
      <div className="flex-1 flex flex-col gap-3 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-medium text-muted-foreground">{t('ui.emailTemplates.preview.subjectLabel')}</span>
          <span className="text-xs font-semibold">{renderedSubject || '(empty)'}</span>
          <Button
            size="sm"
            variant="outline"
            onClick={handleSendTest}
            className="ml-auto mr-2 text-xs"
          >
            {testEmailSent ? t('ui.emailTemplates.preview.rendered') : t('ui.emailTemplates.preview.previewViaServer')}
          </Button>
          <div className="flex gap-1">
            <Button
              size="icon"
              variant={viewport === 375 ? 'default' : 'outline'}
              onClick={() => setViewport(375)}
              title="Mobile (375px)"
            >
              <Smartphone size={14} />
            </Button>
            <Button
              size="icon"
              variant={viewport === 768 ? 'default' : 'outline'}
              onClick={() => setViewport(768)}
              title="Tablet (768px)"
            >
              <Tablet size={14} />
            </Button>
            <Button
              size="icon"
              variant={viewport === 1280 ? 'default' : 'outline'}
              onClick={() => setViewport(1280)}
              title="Desktop (1280px)"
            >
              <Monitor size={14} />
            </Button>
          </div>
        </div>

        <div className="border rounded-lg overflow-auto bg-white flex justify-center" style={{ minHeight: '400px' }}>
          <iframe
            title="Template Preview"
            sandbox="allow-same-origin"
            srcDoc={renderedHtml}
            style={{ width: `${viewport}px`, minHeight: '400px', border: 'none' }}
          />
        </div>
      </div>
    </div>
  );
}
