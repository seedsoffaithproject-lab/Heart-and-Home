import type { User } from 'firebase/auth';
import {
  Check,
  Cloud,
  CloudOff,
  Copy,
  LogIn,
  LogOut,
  RefreshCw,
  UserPlus,
  Users,
} from 'lucide-react';
import React, { useState } from 'react';
import {
  formatShareCode,
  type HouseholdMemberInfo,
  type HouseholdMetadata,
} from '../utils/householdSync';

interface HouseholdSyncCardProps {
  authReady: boolean;
  user: User | null;
  household: HouseholdMetadata | null;
  members: HouseholdMemberInfo[];
  syncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  syncError: string | null;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onCreateHousehold: (name: string) => Promise<void>;
  onJoinHousehold: (shareCode: string) => Promise<void>;
  onLeaveHousehold: () => Promise<void>;
  onSyncNow: () => Promise<void>;
}

export const HouseholdSyncCard: React.FC<HouseholdSyncCardProps> = ({
  authReady,
  user,
  household,
  members,
  syncStatus,
  syncError,
  onSignIn,
  onSignOut,
  onCreateHousehold,
  onJoinHousehold,
  onLeaveHousehold,
  onSyncNow,
}) => {
  const [householdName, setHouseholdName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [localMessage, setLocalMessage] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const shareCode = household
    ? formatShareCode(household.id, household.inviteCode)
    : '';

  const runAction = async (fn: () => Promise<void>, successText?: string) => {
    setBusy(true);
    setLocalError(null);
    setLocalMessage(null);
    try {
      await fn();
      if (successText) setLocalMessage(successText);
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'Something went wrong. Please try again.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCopyCode = async () => {
    if (!shareCode) return;
    try {
      await navigator.clipboard.writeText(shareCode);
      setCopiedCode(true);
      setLocalMessage('Household invite code copied! Share it with a family member so they can join.');
      window.setTimeout(() => setCopiedCode(false), 3000);
    } catch {
      setLocalMessage('Select and copy the code shown above to share it.');
    }
  };

  return (
    <section className="rounded-2xl border border-[#E6DFD3] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_1px_2px_rgba(38,37,34,0.04)]">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#5E7563]" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-[#262522]">
              Real-Time Household Sync
            </h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[#5B574F]">
            Keep your pantry, leftovers, meal plan, and shopping list synced live
            across every phone in your home.
          </p>
        </div>

        {household && (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${
              syncStatus === 'error'
                ? 'bg-[#F3E5CF] text-[#5C431E]'
                : syncStatus === 'syncing'
                ? 'bg-[#EFE9DF] text-[#5B574F]'
                : 'bg-[#E6EDE7] text-[#2F4234]'
            }`}
          >
            {syncStatus === 'error' ? (
              <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {syncStatus === 'syncing'
                ? 'Syncing...'
                : syncStatus === 'error'
                ? 'Sync issue'
                : 'Synced live'}
            </span>
          </span>
        )}
      </div>

      {!authReady ? (
        <p className="mt-4 text-xs text-[#5B574F]">Checking sign-in status...</p>
      ) : !user ? (
        <div className="mt-4 flex flex-col gap-3 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-[#5B574F]">
            Sign in with Google to create or join a shared household. You can keep
            using the app offline without signing in.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void runAction(onSignIn)}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#5E7563] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] disabled:opacity-50 whitespace-nowrap"
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
            <span>Sign in with Google</span>
          </button>
        </div>
      ) : !household ? (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FAF7F2] px-3 py-2 text-xs">
            <span className="text-[#5B574F]">
              Signed in as{' '}
              <strong className="font-semibold text-[#262522]">
                {user.displayName || user.email}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => void runAction(onSignOut)}
              className="inline-flex items-center gap-1 font-semibold text-[#5B574F] hover:text-[#262522]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {/* Create household */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runAction(
                  () => onCreateHousehold(householdName || 'Our Household'),
                  'Household created! Share your invite code below so family members can join.'
                );
              }}
              className="space-y-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] p-3.5"
            >
              <h3 className="text-sm font-semibold text-[#262522]">
                Start a new household
              </h3>
              <p className="text-xs text-[#5B574F]">
                Uploads your current pantry, meals, and list as the shared family copy.
              </p>
              <input
                type="text"
                value={householdName}
                onChange={(e) => setHouseholdName(e.target.value)}
                maxLength={60}
                placeholder="Household name (e.g. The Miller Home)"
                aria-label="Household name"
                className="min-h-[42px] w-full rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 text-sm text-[#262522] placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#5E7563] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#4B5F50] disabled:opacity-50"
              >
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Create household</span>
              </button>
            </form>

            {/* Join household */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runAction(
                  () => onJoinHousehold(joinCode),
                  'Joined household! Your phone is now syncing live.'
                );
              }}
              className="space-y-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] p-3.5"
            >
              <h3 className="text-sm font-semibold text-[#262522]">
                Join a family household
              </h3>
              <p className="text-xs text-[#5B574F]">
                Enter the share code from your partner&apos;s Deals tab.
              </p>
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="e.g. HH8K2P9M4Q-7X3B"
                aria-label="Household invite code"
                className="min-h-[42px] w-full rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 text-sm font-mono uppercase text-[#262522] placeholder:font-sans placeholder:normal-case placeholder:text-[#5B574F] focus:border-[#5E7563] focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy || !joinCode.trim()}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#5E7563] bg-[#E6EDE7] px-4 text-xs font-semibold text-[#2F4234] transition-colors hover:bg-[#D7E3D9] disabled:opacity-50"
              >
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Join household</span>
              </button>
            </form>
          </div>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <div className="rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] p-3.5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#262522]">
                  {household.name}
                </p>
                <p className="mt-0.5 text-xs text-[#5B574F]">
                  Share this code with family members to sync together:
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <code className="rounded-lg border border-[#E6DFD3] bg-[#FFFFFF] px-3 py-1.5 font-mono text-xs font-semibold text-[#2F4234]">
                  {shareCode}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopyCode()}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#5E7563] px-3 text-xs font-semibold text-white hover:bg-[#4B5F50]"
                >
                  {copiedCode ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{copiedCode ? 'Copied' : 'Copy code'}</span>
                </button>
              </div>
            </div>

            {members.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[#E6DFD3] pt-2.5">
                <span className="text-[11px] font-medium text-[#5B574F]">
                  Members ({members.length}):
                </span>
                {members.map((m) => (
                  <span
                    key={m.uid}
                    className="rounded-md bg-[#FFFFFF] border border-[#E6DFD3] px-2 py-0.5 text-[11px] font-medium text-[#262522]"
                  >
                    {m.displayName}
                    {m.role === 'owner' ? ' (Owner)' : ''}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void runAction(onSyncNow, 'Synced latest changes to household.')
                }
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#EFE9DF] px-3 text-xs font-semibold text-[#262522] hover:bg-[#E6DFD3] disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${
                    syncStatus === 'syncing' ? 'animate-spin' : ''
                  }`}
                  aria-hidden="true"
                />
                <span>Push update now</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void runAction(
                    onLeaveHousehold,
                    'Left shared household. Your data remains saved on this phone.'
                  )
                }
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#5B574F] hover:bg-[#FAF7F2] hover:text-[#262522] disabled:opacity-50"
              >
                <span>Leave household</span>
              </button>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => void runAction(onSignOut)}
              className="inline-flex min-h-[38px] items-center gap-1 text-xs font-semibold text-[#5B574F] hover:text-[#262522]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      )}

      {(localError || syncError) && (
        <p
          role="alert"
          className="mt-3 rounded-xl border border-[#E6DFD3] bg-[#F3E5CF] px-3 py-2 text-xs font-medium text-[#5C431E]"
        >
          {localError || syncError}
        </p>
      )}
      {localMessage && !localError && (
        <p className="mt-3 rounded-xl border border-[#5E7563]/25 bg-[#E6EDE7] px-3 py-2 text-xs font-medium text-[#2F4234]">
          {localMessage}
        </p>
      )}
    </section>
  );
};
