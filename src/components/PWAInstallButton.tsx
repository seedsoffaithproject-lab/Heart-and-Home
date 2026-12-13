import { Download, Share, X } from 'lucide-react';
import React, { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#5E7563] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] active:scale-[0.98] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5E7563]"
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
          <div className="w-full max-w-sm rounded-3xl border border-[#E6DFD3] bg-[#FFFFFF] p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <h2
                id="install-guide-title"
                className="font-display text-lg font-semibold text-[#262522]"
              >
                Save Heart and Home to your phone
              </h2>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#EFE9DF] text-[#262522] hover:bg-[#E6DFD3]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#262522]">
                <li className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E6EDE7] text-xs font-semibold text-[#2F4234]">
                    1
                  </span>
                  <span>
                    Tap the{' '}
                    <span className="inline-flex items-center gap-1 font-semibold">
                      Share <Share className="inline h-3.5 w-3.5" />
                    </span>{' '}
                    button in your Safari bar.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E6EDE7] text-xs font-semibold text-[#2F4234]">
                    2
                  </span>
                  <span>
                    Scroll down and tap <strong>Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E6EDE7] text-xs font-semibold text-[#2F4234]">
                    3
                  </span>
                  <span>
                    Works offline inside grocery aisles with your list and
                    price-match cards ready.
                  </span>
                </li>
              </ol>
            ) : (
              <p className="mt-3 text-sm leading-relaxed text-[#5B574F]">
                Use your browser menu (<strong className="text-[#262522]">Install app</strong> or{' '}
                <strong className="text-[#262522]">Add to Home screen</strong>) to keep your pantry,
                grocery list, and price-match cards offline in the store.
              </p>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-[#5E7563] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#4B5F50]"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
