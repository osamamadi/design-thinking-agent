"use client";

import { useMemo, useState } from "react";
import { wf } from "@/i18n/wireframe.he";
import { ThemeToggle } from "@/components/shell/ThemeToggle";
import { cx } from "@/components/ui/cx";
import { WireframeEditor } from "@/components/wireframe/WireframeEditor";
import { SavedWireframe } from "@/components/wireframe/WireframeStates";
import { SAMPLES, SAMPLE_IDS, type SampleId } from "@/lib/wireframe/samples";
import { INVALID_SAMPLES } from "@/lib/wireframe/samples.invalid";
import { validateWireframe } from "@/lib/wireframe/schema";
import type { WireframeSpec } from "@/lib/wireframe/types";
import { Select, Toggle } from "../flow/FlowLab";

const WIDTHS = ["full", "narrow"] as const;
const MODES = ["view", "edit"] as const;
const STATES = ["ready", "loading", "empty", "error", "invalid"] as const;
type State = (typeof STATES)[number];

const INVALID = INVALID_SAMPLES.find((s) => s.code === "unknown_type")?.input;
const SAVE_DELAY = 1200;

function sample(id: SampleId): WireframeSpec | null {
  const r = validateWireframe(SAMPLES[id]);
  return r.ok ? r.spec : null;
}

/** Every sample, both widths, the editor with a fake save, and each loading state. */
export function WireframeLab() {
  const [id, setId] = useState<SampleId>("form");
  const [width, setWidth] = useState<(typeof WIDTHS)[number]>("full");
  const [mode, setMode] = useState<(typeof MODES)[number]>("view");
  const [state, setState] = useState<State>("ready");
  const [slow, setSlow] = useState(false);
  const [fails, setFails] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string>();
  const [sent, setSent] = useState<WireframeSpec | null>(null);
  const [saved, setSaved] = useState<Partial<Record<SampleId, WireframeSpec>>>({});
  const d = wf.dev;

  const base = useMemo(() => saved[id] ?? sample(id), [saved, id]);

  const onSave = (spec: WireframeSpec) => {
    setSaveError(undefined);
    setSaving(true);
    setTimeout(
      () => {
        setSaving(false);
        setSent(spec);
        if (fails) setSaveError(wf.editor.saveError);
        else setSaved((s) => ({ ...s, [id]: spec }));
      },
      slow ? SAVE_DELAY : 0,
    );
  };

  const data = state === "empty" ? null : state === "invalid" ? INVALID : base;
  const status = state === "loading" ? "loading" : state === "error" ? "error" : "ready";

  return (
    <div dir="rtl" className="min-h-dvh bg-paper">
      <div className="relative z-30 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-surface px-3 py-2 text-sm">
        <strong className="text-ink">{d.title}</strong>
        <Select
          label={d.sample}
          value={id}
          options={SAMPLE_IDS}
          names={d.samples}
          onChange={setId}
        />
        <Select label={d.mode} value={mode} options={MODES} names={d.modes} onChange={setMode} />
        <Select
          label={d.width}
          value={width}
          options={WIDTHS}
          names={d.widths}
          onChange={setWidth}
        />
        <Select
          label={d.state}
          value={state}
          options={STATES}
          names={d.states}
          onChange={setState}
        />
        {mode === "edit" && (
          <>
            <Toggle label={d.saving} checked={slow} onChange={setSlow} />
            <Toggle label={d.saveFails} checked={fails} onChange={setFails} />
          </>
        )}
        <ThemeToggle className="ms-auto" />
      </div>

      <main className="px-4 py-6">
        <div
          className={cx(
            "mx-auto flex min-w-0 flex-col gap-6",
            width === "narrow"
              ? "w-[375px] max-w-full outline-2 outline-offset-8 outline-line outline-dashed"
              : "max-w-6xl",
          )}
        >
          {mode === "view" || state !== "ready" ? (
            <div className="min-w-0">
              <SavedWireframe status={status} data={data} onRetry={() => setState("ready")} />
            </div>
          ) : (
            base && (
              <>
                <WireframeEditor
                  key={id}
                  spec={base}
                  onSave={onSave}
                  saving={saving}
                  error={saveError}
                  onDiscard={() => setSaveError(undefined)}
                />
                <section className="flex min-w-0 flex-col gap-2">
                  <h2 className="text-sm font-semibold text-ink">{d.sent}</h2>
                  {sent ? (
                    <pre className="max-h-96 overflow-auto rounded-md border border-line bg-surface p-3 text-xs text-ink">
                      {JSON.stringify(sent, null, 2)}
                    </pre>
                  ) : (
                    <p className="text-sm text-muted">{d.nothingSent}</p>
                  )}
                </section>
              </>
            )
          )}
        </div>
      </main>
    </div>
  );
}
