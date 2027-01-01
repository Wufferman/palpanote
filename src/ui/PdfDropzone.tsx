import { useState } from 'react';
import { useUi } from './context';

/** A large target for choosing or dropping one PDF. */
export function PdfDropzone({ onFile, testId }: { onFile: (file: File) => void; testId: string }) {
  const { t } = useUi();
  const [dragging, setDragging] = useState(false);
  return (
    <label
      className={dragging ? 'dropzone dropzone-active' : 'dropzone'}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const file = e.dataTransfer.files[0];
        if (file) onFile(file);
      }}
    >
      <span>{t('import.drop')}</span>
      <span className="btn btn-primary">{t('import.choose')}</span>
      <input
        type="file"
        accept="application/pdf,.pdf"
        className="sr-only"
        data-testid={testId}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
          e.target.value = '';
        }}
      />
    </label>
  );
}
