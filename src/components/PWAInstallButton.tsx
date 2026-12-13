import { Download, MoreVertical, Share, Smartphone, X } from 'lucide-react';
import React, { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } =
    usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'accepted') {
        return;
      }
    }
    setShowGuide(true);
  };

  const iosSection = (
    <div
      className={`rounded-2xl border p-4 ${
        isIOS
          ? 'border-[#5E7563] bg-[#E6EDE7]/45'
          : 'border-[#E6DFD3] bg-[#FAF7F2]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-[#262522]">
          iPhone / iPad (Safari)
        </span>
        {isIOS && (
          <span className="rounded-full bg-[#E6EDE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#2F4234]">
            Your device
          </span>
        )}
      </div>
      <ol className="mt-3 space-y-2 text-sm leading-relaxed text-[#262522]">
        <li className="flex items-start gap-2.5">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#5E7563] text-xs font-semibold text-white">
            1
          </span>
          <span>
            Tap the{' '}
            <span className="inline-flex items-center gap-1 font-semibold">
              Share <Share className="inline h-3.5 w-3.5 text-[#5E7563]" />
            </span>{' '}
            button in Safari&apos;s toolbar.
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#5E7563] text-xs font-semibold text-white">
            2
          </span>
          <span>
            Scroll down and tap <strong>Add to Home Screen</strong>, then tap{' '}
            <strong>Add</strong>.
          </span>
        </li>
      </ol>
    </div>
  );

  const androidSection = (
    <div
      className={`rounded-2xl border p-4 ${
        isAndroid
          ? 'border-[#5E7563] bg-[#E6EDE7]/45'
          : 'border-[#E6DFD3] bg-[#FAF7F2]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-[#262522]">
          Android (Chrome)
        </span>
        {isAndroid && (
          <span className="rounded-full bg-[#E6EDE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#2F4234]">
            Your device
          </span>
        )}
      </div>
      <ol className="mt-3 space-y-2 text-sm leading-relaxed text-[#262522]">
        <li className="flex items-start gap-2.5">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#5E7563] text-xs font-semibold text-white">
            1
          </span>
          <span>
            Tap the{' '}
            <span className="inline-flex items-center gap-0.5 font-semibold">
              <MoreVertical className="inline h-3.5 w-3.5 text-[#5E7563]" />
              More
            </span>{' '}
            menu in the top-right corner of Chrome.
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#5E7563] text-xs font-semibold text-white">
            2
          </span>
          <span>
            Tap <strong>Add to Home screen</strong> (or{' '}
            <strong>Install app</strong>), then tap <strong>Install</strong>.
          </span>
        </li>
      </ol>
    </div>
  );

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#5E7563] px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] active:scale-[0.98] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5E7563]"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Install App</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#262522]/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
        >
          <div className="w-full max-w-md rounded-3xl border border-[#E6DFD3] bg-[#FFFFFF] p-5 sm:p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E6EDE7] text-[#2F4234]">
                  <Smartphone className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <div>
                  <h2
                    id="install-guide-title"
                    className="font-display text-lg font-semibold leading-snug text-[#262522]"
                  >
                    Install Heart and Home
                  </h2>
                  <p className="text-xs text-[#5B574F]">
                    Opens as a standalone home-screen app
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EFE9DF] text-[#262522] hover:bg-[#E6DFD3]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {isIOS ? (
                <>
                  {iosSection}
                  {androidSection}
                </>
              ) : (
                <>
                  {androidSection}
                  {iosSection}
                </>
              )}
            </div>

            <p className="mt-3 text-xs leading-relaxed text-[#5B574F]">
              Tip: If you opened this inside an in-app preview, open the link in{' '}
              <strong className="text-[#262522]">Chrome</strong> (Android) or{' '}
              <strong className="text-[#262522]">Safari</strong> (iPhone) first.
            </p>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 w-full min-h-[44px] rounded-xl bg-[#5E7563] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#4B5F50]"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
