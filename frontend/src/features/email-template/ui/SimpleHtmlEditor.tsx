import { useRef, useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Bold, Italic, Underline, Link, Image, List, ListOrdered, Code } from 'lucide-react';
import { Button } from '@shared/ui/button';
import { MediaPickerDialog } from '@shared/ui/MediaPickerDialog';
import { clsx } from 'clsx';

interface Props {
  value: string;
  onChange: (html: string) => void;
}

type Mode = 'visual' | 'source';

export function SimpleHtmlEditor({ value, onChange }: Props) {
  const { t } = useTranslation();
  const editorRef = useRef<HTMLDivElement>(null);
  const lastValueRef = useRef(value);
  const savedRangeRef = useRef<Range | null>(null);
  const [mode, setMode] = useState<Mode>('visual');
  const [pickerOpen, setPickerOpen] = useState(false);

  // Sync external value changes into the DOM (e.g. form reset when edit template loads)
  useEffect(() => {
    if (mode === 'visual' && editorRef.current && value !== lastValueRef.current) {
      editorRef.current.innerHTML = value || '';
      lastValueRef.current = value;
    }
  }, [value, mode]);

  // Initialize on mount
  useEffect(() => {
    if (editorRef.current) {
      editorRef.current.innerHTML = value || '';
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleInput = useCallback(() => {
    const html = editorRef.current?.innerHTML ?? '';
    lastValueRef.current = html;
    onChange(html);
  }, [onChange]);

  const exec = useCallback((command: string, arg?: string) => {
    editorRef.current?.focus();
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    document.execCommand(command, false, arg);
    handleInput();
  }, [handleInput]);

  const handleLink = () => {
    const url = prompt(t('ui.emailTemplates.editor.enterUrl'));
    if (url) exec('createLink', url);
  };

  const handleImage = () => {
    const sel = window.getSelection();
    savedRangeRef.current =
      sel && sel.rangeCount > 0 ? sel.getRangeAt(0).cloneRange() : null;
    setPickerOpen(true);
  };

  const handleImagePicked = useCallback(
    (url: string) => {
      editorRef.current?.focus();
      const sel = window.getSelection();
      if (savedRangeRef.current && sel) {
        sel.removeAllRanges();
        sel.addRange(savedRangeRef.current);
      }
      exec('insertImage', url);
      setPickerOpen(false);
    },
    [exec],
  );

  const handleInsertParam = () => {
    const key = prompt(t('ui.emailTemplates.editor.enterParamKey'));
    if (key && /^[a-z][a-z0-9_]*$/.test(key)) {
      exec('insertHTML',
        `<span style="background:#e0f2fe;color:#0369a1;border-radius:3px;padding:1px 6px;font-family:monospace;font-size:12px">{{${key}}}</span>`
      );
    }
  };

  const switchToSource = () => {
    setMode('source');
  };

  const switchToVisual = () => {
    if (editorRef.current) {
      editorRef.current.innerHTML = value || '';
      lastValueRef.current = value;
    }
    setMode('visual');
  };

  return (
    <>
    <MediaPickerDialog
      open={pickerOpen}
      onClose={() => setPickerOpen(false)}
      onSelect={handleImagePicked}
    />
    <div className="border rounded-md overflow-hidden focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-1">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-0.5 px-2 py-1.5 border-b bg-muted/40">
        <ToolBtn onClick={() => exec('bold')} title={t('ui.emailTemplates.editor.bold')}><Bold size={13} /></ToolBtn>
        <ToolBtn onClick={() => exec('italic')} title={t('ui.emailTemplates.editor.italic')}><Italic size={13} /></ToolBtn>
        <ToolBtn onClick={() => exec('underline')} title={t('ui.emailTemplates.editor.underline')}><Underline size={13} /></ToolBtn>

        <Sep />

        <ToolBtn onClick={() => exec('formatBlock', '<h1>')} title={t('ui.emailTemplates.editor.h1')} className="text-xs font-bold w-7">H1</ToolBtn>
        <ToolBtn onClick={() => exec('formatBlock', '<h2>')} title={t('ui.emailTemplates.editor.h2')} className="text-xs font-bold w-7">H2</ToolBtn>
        <ToolBtn onClick={() => exec('formatBlock', '<p>')} title={t('ui.emailTemplates.editor.paragraph')} className="text-sm">¶</ToolBtn>

        <Sep />

        <ToolBtn onClick={() => exec('insertUnorderedList')} title={t('ui.emailTemplates.editor.bulletList')}><List size={13} /></ToolBtn>
        <ToolBtn onClick={() => exec('insertOrderedList')} title={t('ui.emailTemplates.editor.numberedList')}><ListOrdered size={13} /></ToolBtn>

        <Sep />

        <ToolBtn onClick={handleLink} title={t('ui.emailTemplates.editor.link')}><Link size={13} /></ToolBtn>
        <ToolBtn onClick={handleImage} title={t('ui.emailTemplates.editor.image')}><Image size={13} /></ToolBtn>

        <Sep />

        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={handleInsertParam}
          title={t('ui.emailTemplates.editor.insertParam')}
          className="h-7 px-2 text-xs font-mono text-sky-700 border-sky-300 hover:bg-sky-50"
        >
          {'{{ }}'}
        </Button>

        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={mode === 'visual' ? switchToSource : switchToVisual}
            title={mode === 'visual' ? t('ui.emailTemplates.editor.htmlSource') : t('ui.emailTemplates.editor.visual')}
            className={clsx(
              'flex items-center gap-1 h-7 px-2 rounded text-xs font-medium border transition-colors',
              mode === 'source'
                ? 'bg-primary text-primary-foreground border-transparent'
                : 'bg-background text-muted-foreground border-border hover:bg-muted',
            )}
          >
            <Code size={12} />
            {t('ui.emailTemplates.editor.htmlSource')}
          </button>
        </div>
      </div>

      {/* Visual editor */}
      {mode === 'visual' ? (
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={handleInput}
          onBlur={handleInput}
          className="min-h-[280px] p-3 focus:outline-none text-sm"
          style={{ lineHeight: '1.6', direction: 'ltr', wordBreak: 'break-word' }}
        />
      ) : (
        <textarea
          value={value}
          onChange={(e) => {
            lastValueRef.current = e.target.value;
            onChange(e.target.value);
          }}
          rows={14}
          className="w-full p-3 text-xs font-mono focus:outline-none resize-y bg-muted/20"
          placeholder="<p>Hello {{full_name}},</p>"
          spellCheck={false}
        />
      )}
    </div>
    </>
  );
}

function ToolBtn({
  children,
  onClick,
  title,
  className,
}: {
  children: React.ReactNode;
  onClick: () => void;
  title?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={clsx(
        'inline-flex items-center justify-center h-7 w-7 rounded text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors',
        className,
      )}
    >
      {children}
    </button>
  );
}

function Sep() {
  return <span className="w-px h-5 bg-border mx-1 inline-block" />;
}
