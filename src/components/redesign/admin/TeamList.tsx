import { KeyRound } from "lucide-react";
import { he } from "@/i18n/he";
import { STAGES, type AdminTeamRow } from "@/lib/types";
import { ago } from "@/components/admin/time";
import { textDir } from "@/components/ui/bidi";
import { cx } from "@/components/ui/cx";
import { StageChip, StageTicks } from "../StageTicks";

const c = he.admin.teamCols;

function Members({ names }: { names: string[] }) {
  return (
    <p className="text-base text-muted break-anywhere">
      {names.map((n, i) => (
        <span key={`${n}-${i}`}>
          <bdi>{n}</bdi>
          {i < names.length - 1 && ", "}
        </span>
      ))}
    </p>
  );
}

function Stage({ t }: { t: AdminTeamRow }) {
  const n = STAGES.indexOf(t.stage) + 1;
  return (
    <span className="flex flex-col items-start gap-2">
      <StageChip stage={t.stage} />
      <span className="sr-only">
        {he.admin.stageOf(he.stages[t.stage].label, n, STAGES.length)}
      </span>
      <StageTicks stage={t.stage} size="sm" />
    </span>
  );
}

/** Password status in words; "not set" is the one that needs the lecturer, so it gets ink + key. */
function Password({ set }: { set: boolean }) {
  return set ? (
    <span className="text-muted">{he.admin.passwordStatus.set}</span>
  ) : (
    <span className="inline-flex items-center gap-1.5 font-semibold text-stage-define-ink">
      <KeyRound aria-hidden className="size-4" />
      {he.admin.passwordStatus.unset}
    </span>
  );
}

function Talk({ t }: { t: AdminTeamRow }) {
  return (
    <span className="flex flex-col">
      <span className="text-xl font-semibold tabular-nums text-ink">{t.messageCount}</span>
      {t.shortcutRequests > 0 && (
        <span className="text-sm font-semibold text-stage-define-ink">
          {c.shortcuts}: <span className="tabular-nums">{t.shortcutRequests}</span>
        </span>
      )}
    </span>
  );
}

/**
 * The teams of a workshop. md+: a real table with big rows (name, stage chip + six notes,
 * password, messages, last activity). Below md: the same rows stacked, label above value.
 */
export function TeamList({ teams, now }: { teams: AdminTeamRow[]; now: number }) {
  return (
    <>
      <table className="hidden w-full text-start md:table">
        <caption className="sr-only">{he.admin.teamsLabel}</caption>
        <thead>
          <tr className="border-b border-line text-sm text-muted">
            <th scope="col" className="px-6 py-3 text-start font-medium">
              {c.team}
            </th>
            <th scope="col" className="px-3 py-3 text-start font-medium">
              {c.stage}
            </th>
            <th scope="col" className="px-3 py-3 text-start font-medium">
              {c.password}
            </th>
            <th scope="col" className="px-3 py-3 text-start font-medium">
              {c.messages}
            </th>
            <th scope="col" className="px-6 py-3 text-start font-medium">
              {c.activity}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {teams.map((t) => (
            <tr key={t.teamId} className="align-top hover:bg-paper/60">
              <td className="max-w-80 px-6 py-5">
                {/* TODO(developer): link to /admin/teams/<id> (stretched link like TeamsTable). */}
                <p className="text-xl font-semibold text-ink break-anywhere">
                  <span dir={textDir(t.name)}>{t.name}</span>
                </p>
                <Members names={t.memberNames} />
              </td>
              <td className="px-3 py-5">
                <Stage t={t} />
              </td>
              <td className="px-3 py-5 text-base">
                <Password set={t.passwordSet} />
              </td>
              <td className="px-3 py-5">
                <Talk t={t} />
              </td>
              <td className="px-6 py-5 text-base text-muted">{ago(t.lastActivityAt, now)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul aria-label={he.admin.teamsLabel} className="divide-y divide-line md:hidden">
        {teams.map((t) => (
          <li key={t.teamId} className="flex flex-col gap-4 px-5 py-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xl font-semibold text-ink break-anywhere">
                  <span dir={textDir(t.name)}>{t.name}</span>
                </p>
                <Members names={t.memberNames} />
              </div>
              <span className="shrink-0 pt-1 text-sm text-muted">{ago(t.lastActivityAt, now)}</span>
            </div>
            <Stage t={t} />
            <dl className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-0.5">
                <dt className="text-sm text-muted">{c.password}</dt>
                <dd className="text-base">
                  <Password set={t.passwordSet} />
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-sm text-muted">{c.messages}</dt>
                <dd className={cx("text-base")}>
                  <Talk t={t} />
                </dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}
