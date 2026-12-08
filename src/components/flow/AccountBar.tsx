"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { he } from "@/i18n/he";
import { useAuth } from "@/lib/hooks";
import { Avatar } from "@/components/ui/Avatar";
import { cx } from "@/components/ui/cx";

/** What the account bar shows: who is signed in (the Google account) and how to leave. */
export interface AccountBarViewProps {
  name: string;
  email: string;
  photoURL?: string | null;
  seed: string;
  signingOut: boolean;
  onSignOut: () => void;
}

const signOutClass =
  "inline-flex min-h-9 items-center gap-1.5 rounded-md px-2 text-sm font-medium text-ink underline " +
  "underline-offset-2 hover:bg-surface-2 disabled:opacity-55";

/**
 * The signed-in account (avatar, name, email) and a "התנתקות" button. Same look on every screen
 * that has no app header: the join flow, onboarding and the end screen.
 */
export function AccountBarView({ name, email, photoURL, seed, signingOut, onSignOut }: AccountBarViewProps) {
  return (
    <section aria-label={he.flow.account.label} className="flex min-w-0 items-center gap-2">
      <Avatar name={name} src={photoURL ?? undefined} seed={seed} size="sm" />
      <span className="flex min-w-0 flex-col leading-tight">
        <bdi className="truncate text-sm font-medium text-ink">{name}</bdi>
        {/* An email is always left-to-right, even inside the RTL page. */}
        <span dir="ltr" className="truncate text-start text-xs text-muted">
          {email}
        </span>
      </span>
      <button type="button" onClick={onSignOut} disabled={signingOut} className={signOutClass}>
        <LogOut aria-hidden className="size-4 rtl:-scale-x-100" />
        {signingOut ? he.flow.account.signingOut : he.shell.signOut}
      </button>
    </section>
  );
}

/** Signs out through the app's own signOut (clears the Firebase session, the remembered join code and the view), then goes to /sign-in. */
function useSignOutAction() {
  const { signOut } = useAuth();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const run = () => {
    if (signingOut) return;
    setSigningOut(true);
    void signOut()
      .catch(() => undefined)
      .finally(() => {
        router.replace("/sign-in");
      });
  };
  return { signingOut, run };
}

/** The account bar for the signed-in student (nothing while signed out or loading). */
export function AccountBar({ className }: { className?: string }) {
  const { status, user } = useAuth();
  const action = useSignOutAction();
  if (status !== "signed-in" || !user) return null;
  return (
    <div className={cx("min-w-0", className)}>
      <AccountBarView
        name={user.displayName}
        email={user.email}
        photoURL={user.photoURL}
        seed={user.uid}
        signingOut={action.signingOut}
        onSignOut={action.run}
      />
    </div>
  );
}

export interface WrongAccountNoteViewProps {
  email: string;
  signingOut: boolean;
  onSignOut: () => void;
}

/** On /join: says which Google account is signed in, so a wrong one is noticed before a code is typed. */
export function WrongAccountNoteView({ email, signingOut, onSignOut }: WrongAccountNoteViewProps) {
  return (
    <p className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-line pt-4 text-sm text-muted">
      <span>{he.join.signedInAs}</span>
      <span dir="ltr" className="font-medium text-ink">
        {email}
      </span>
      <button type="button" onClick={onSignOut} disabled={signingOut} className={signOutClass}>
        {signingOut ? he.flow.account.signingOut : he.join.wrongAccount}
      </button>
    </p>
  );
}

export function WrongAccountNote() {
  const { status, user } = useAuth();
  const action = useSignOutAction();
  if (status !== "signed-in" || !user) return null;
  return <WrongAccountNoteView email={user.email} signingOut={action.signingOut} onSignOut={action.run} />;
}
