import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Link2,
  Upload,
} from 'lucide-react';
import React, { useRef, useState } from 'react';
import type { AppState } from '../types';
import {
  createDeviceSyncLink,
  downloadAppStateBackup,
  parseAndValidateBackup,
  parseDeviceSyncInput,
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
  const [syncingLink, setSyncingLink] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [generatedLink, setGeneratedLink] = useState<string | null>(null);
  const [showPasteSync, setShowPasteSync] = useState(false);
  const [pasteInput, setPasteInput] = useState('');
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

  const handleCreateSyncLink = async () => {
    setSyncingLink(true);
    setCopiedLink(false);
    setFeedback(null);
    try {
      const link = await createDeviceSyncLink(state);
      setGeneratedLink(link);
      try {
        await navigator.clipboard.writeText(link);
        setCopiedLink(true);
        setFeedback({
          kind: 'success',
          message:
            'Sync link copied! Open it on your other phone or laptop (or share it with a partner) to sync your pantry, meals, leftovers, and shopping list — no account required.',
        });
      } catch {
        setFeedback({
          kind: 'success',
          message:
            'Sync link ready below — copy it and open it on your other device to bring everything across.',
        });
      }
    } catch {
      setFeedback({
        kind: 'error',
        message: 'Could not create a sync link on this browser. Try Export Backup (.json) instead.',
      });
    } finally {
      setSyncingLink(false);
    }
  };

  const handleImportSyncInput = async () => {
    setFeedback(null);
    try {
      const { state: restored, summary } = await parseDeviceSyncInput(pasteInput);
      onRestoreBackup(restored);
      setPasteInput('');
      setShowPasteSync(false);
      setFeedback({
        kind: 'success',
        message: `Device synced! ${summary}`,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Could not read that sync link or code.',
      });
    }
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
      <div>
        <h2 className="font-display text-lg font-semibold text-[#262522]">
          Device Sync &amp; Backups
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-[#5B574F]">
          Your data stays private on your device with no account required. Send a one-tap <strong>Sync Link</strong> to move or share your pantry, meal plan, leftovers, batch plans, and shopping list with another phone or laptop—or export a JSON backup anytime.
        </p>
      </div>

      {/* Zero-account Sync Link controls */}
      <div className="mt-3.5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void handleCreateSyncLink()}
          disabled={syncingLink}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#5E7563] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] disabled:opacity-50"
        >
          {copiedLink ? (
            <Check className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Link2 className="h-4 w-4" aria-hidden="true" />
          )}
          <span>
            {syncingLink
              ? 'Building link...'
              : copiedLink
                ? 'Sync Link Copied'
                : 'Copy Sync Link'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setShowPasteSync((prev) => !prev);
            setFeedback(null);
          }}
          aria-expanded={showPasteSync}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-4 text-xs font-semibold text-[#262522] transition-colors hover:bg-[#EFE9DF]"
        >
          <Copy className="h-4 w-4 text-[#5E7563]" aria-hidden="true" />
          <span>{showPasteSync ? 'Hide Paste Box' : 'Paste Sync Link'}</span>
        </button>

        <button
          type="button"
          onClick={handleExport}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-3.5 text-xs font-semibold text-[#262522] transition-colors hover:bg-[#EFE9DF]"
        >
          <Download className="h-4 w-4 text-[#5E7563]" aria-hidden="true" />
          <span>Export .json</span>
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-3.5 text-xs font-semibold text-[#262522] transition-colors hover:bg-[#EFE9DF]"
        >
          <Upload className="h-4 w-4 text-[#5E7563]" aria-hidden="true" />
          <span>Import .json</span>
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

      {generatedLink && (
        <div className="mt-3 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] p-3">
          <p className="mb-1 text-[11px] font-semibold text-[#5E7563]">
            Private sync link (data stays in the link hash — never sent to a server):
          </p>
          <input
            type="text"
            readOnly
            value={generatedLink}
            onFocus={(e) => e.currentTarget.select()}
            aria-label="Generated device sync link"
            className="min-h-[38px] w-full rounded-lg border border-[#E6DFD3] bg-[#FFFFFF] px-2.5 text-xs text-[#262522] focus:border-[#5E7563] focus:outline-none"
          />
        </div>
      )}

      {showPasteSync && (
        <div className="mt-3 space-y-2 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] p-3">
          <textarea
            rows={3}
            value={pasteInput}
            onChange={(e) => setPasteInput(e.target.value)}
            placeholder="Paste a sync link or code from your other device here..."
            aria-label="Paste device sync link or code"
            className="min-h-[82px] w-full resize-y rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 py-2 text-xs leading-relaxed text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none"
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void handleImportSyncInput()}
              disabled={!pasteInput.trim()}
              className="min-h-[38px] rounded-xl bg-[#5E7563] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] disabled:opacity-45"
            >
              Sync to this device
            </button>
          </div>
        </div>
      )}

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
