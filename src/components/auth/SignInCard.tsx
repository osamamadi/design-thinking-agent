"use client";

import { motion } from "framer-motion";
import { he } from "@/i18n/he";
import { page } from "@/components/motion";
import { Button } from "@/components/ui/Button";
import { Logo } from "@/components/ui/Logo";
import { Skeleton } from "@/components/ui/Skeleton";

export interface SignInCardProps {
  onSignIn: () => void;
  /** checking = auth still resolving; redirecting = signed in, leaving. */
  phase: "checking" | "idle" | "signing-in" | "redirecting";
  error?: string | null;
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-5">
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z"
      />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z" />
      <path
        fill="#EA4335"
        d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z"
      />
    </svg>
  );
}

export function SignInCard({ onSignIn, phase, error }: SignInCardProps) {
  return (
    <motion.div
      variants={page}
      initial="hidden"
      animate="show"
      className="relative w-full max-w-md rounded-xl border border-line bg-surface/95 p-8 shadow-3 backdrop-blur sm:p-10"
    >
      <Logo className="mb-8 size-14" />
      <h1 className="mb-3 text-4xl font-bold leading-[1.1] tracking-tight text-ink">
        <bdi>{he.app.name}</bdi>
      </h1>
      <p className="mb-2 text-xl font-medium text-ink text-balance">{he.app.tagline}</p>
      <p className="mb-8 text-muted">{he.auth.lede}</p>

      {phase === "checking" || phase === "redirecting" ? (
        <div role="status" className="flex flex-col gap-2">
          <Skeleton className="h-12 rounded-md" />
          <span className="text-sm text-faint">
            {phase === "checking" ? he.auth.checking : he.auth.redirecting}
          </span>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <Button
            variant="secondary"
            size="lg"
            className="w-full"
            onClick={onSignIn}
            loading={phase === "signing-in"}
            loadingLabel={he.auth.signingIn}
          >
            <GoogleMark />
            {he.auth.signInWithGoogle}
          </Button>
          {error ? (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          ) : (
            <p className="text-sm text-faint">{he.auth.footnote}</p>
          )}
        </div>
      )}
    </motion.div>
  );
}
