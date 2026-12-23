import { AlertCircle, CheckCircle2, Download, Upload } from 'lucide-react';
import React, { useRef, useState } from 'react';
import type { AppState } from '../types';
import {
  downloadAppStateBackup,
  parseAndValidateBackup,
} from '../utils/backup';

interface BackupDataCardProps {
  state: AppState;
  onRestoreBackup: (restoredState: AppState) => void;
}

export const BackupDataCard: React.FC<BackupDataCardProps> = ({
  state,
  onRestoreBackup,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [feedback, setFeedback] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);

  const handleExport = () => {
    downloadAppStateBackup(state);
    setFeedback({
      kind: 'success',
      message:
        'Backup downloaded! Save it somewhere safe (or share it with a household partner to import).',
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const { state: restored, summary } = parseAndValidateBackup(text);
      onRestoreBackup(restored);
      setFeedback({
        kind: 'success',
        message: summary,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Could not import that backup file.',
      });
    }
  };

  return (
    <section className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#262522]">
            Backup &amp; Restore Data
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#5B574F]">
            All your pantry items, restock timers, leftovers, custom cookbook, watchlist targets, and shopping history are saved locally on this device. Export a JSON backup anytime to move devices or keep a spare copy.
          </p>
        </div>
      </div>

      <div className="mt-3.5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#5E7563] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50]"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>Export Backup (.json)</span>
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-4 text-xs font-semibold text-[#262522] transition-colors hover:bg-[#EFE9DF]"
        >
          <Upload className="h-4 w-4 text-[#5E7563]" aria-hidden="true" />
          <span>Import Backup (.json)</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          onChange={(e) => void handleFileChange(e)}
          className="hidden"
          aria-label="Import Heart and Home JSON backup"
        />
      </div>

      {feedback && (
        <div
          role={feedback.kind === 'error' ? 'alert' : 'status'}
          className={`mt-3 flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-xs font-medium ${
            feedback.kind === 'success'
              ? 'bg-[#E6EDE7] text-[#2F4234]'
              : 'bg-[#F3E5CF] text-[#5C431E]'
          }`}
        >
          {feedback.kind === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}
    </section>
  );
};
