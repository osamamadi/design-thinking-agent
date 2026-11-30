"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { wf } from "@/i18n/wireframe.he";
import { Button } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { findComponent, movablePlace } from "@/lib/wireframe/ops";
import { validateWireframe } from "@/lib/wireframe/schema";
import type { WireframeSpec } from "@/lib/wireframe/types";
import { EditorField } from "./EditorField";
import { EditorList, type MoveKey } from "./EditorList";
import { nameOf } from "./editorModel";
import { useStickyBar } from "./useStickyBar";
import { useWireframeDraft } from "./useWireframeDraft";
import { WireframeView } from "./WireframeView";
import { WireframeInvalid } from "./WireframeStates";

export interface WireframeEditorProps {
  spec: WireframeSpec;
  /** Gets a validated spec. Pass a new `spec` after saving to start from it. */
  onSave: (spec: WireframeSpec) => void;
  saving?: boolean;
  /** Shown above the save button when the last save failed. */
  error?: string;
  /** Called after the user discards the changes: clear `error` here. */
  onDiscard?: () => void;
}

const PANES = ["edit", "preview"] as const;
type Pane = (typeof PANES)[number];

/**
 * Edit the texts and the order of a wireframe, with a live sketch beside it (from lg) or behind
 * a two-way switch (below lg). Reorder with up/down buttons; focus stays on the moved item and
 * the new place is announced. Save is enabled only when something changed and all is valid.
 */
export function WireframeEditor(props: WireframeEditorProps) {
  // The draft compares specs by value, so a new but equal object never resets it.
  const valid = useMemo(() => validateWireframe(props.spec), [props.spec]);
  if (!valid.ok) return <WireframeInvalid />;
  return <Editor {...props} spec={valid.spec} />;
}

function Editor({ spec, onSave, saving, error, onDiscard }: WireframeEditorProps) {
  const draft = useWireframeDraft(spec);
  const titleId = useId();
  const { sectionRef, barRef, reveal } = useStickyBar<HTMLElement, HTMLDivElement>();
  const [pane, setPane] = useState<Pane>("edit");
  const [announce, setAnnounce] = useState("");
  const buttons = useRef(new Map<MoveKey, HTMLButtonElement>());
  const statusRef = useRef<HTMLParagraphElement>(null);
  const [focusAfterMove, setFocusAfterMove] = useState<{ id: string; dir: -1 | 1 } | null>(null);

  // After a move React re-orders the slips; put focus back on the same button of the moved item,
  // or on its other button when it reached the end of the list. The button may have stayed
  // focused while its slip moved (focus() then does nothing), so reveal it explicitly, clear of
  // the save bar, in the page or a side panel.
  useEffect(() => {
    if (!focusAfterMove) return;
    const { id, dir } = focusAfterMove;
    const same = buttons.current.get(`${id}:${dir}`);
    const other = buttons.current.get(`${id}:${dir === 1 ? -1 : 1}`);
    const target = same && !same.disabled ? same : other;
    if (!target) return;
    target.focus({ preventScroll: true });
    reveal(target);
  }, [focusAfterMove, reveal]);

  const move = (id: string, dir: -1 | 1) => {
    const next = draft.move(id, dir);
    if (!next) return;
    const found = findComponent(next, id);
    const { place, total } = movablePlace(next, id);
    if (found) {
      const c = found.component;
      setAnnounce(wf.editor.moved(nameOf(c), place, total, wf.feminine.includes(c.type)));
    }
    setFocusAfterMove({ id, dir });
  };

  // Save and discard disable the button that was pressed; keep keyboard focus in the bar on the
  // status line (it is read out) instead of letting it fall to the page.
  const keepFocus = () => statusRef.current?.focus({ preventScroll: true });

  const save = () => {
    const result = validateWireframe(draft.spec);
    if (!result.ok) return;
    draft.markSent(result.spec);
    keepFocus();
    onSave(result.spec);
  };

  const discard = () => {
    draft.discard();
    keepFocus();
    onDiscard?.();
  };

  const status = draft.hasErrors
    ? wf.editor.fixFirst
    : draft.dirty
      ? wf.editor.unsaved
      : wf.editor.noChanges;

  return (
    <section
      ref={sectionRef}
      aria-labelledby={titleId}
      dir="rtl"
      // A container: the layout follows the editor's own width (page or side panel), not the
      // viewport. Every descendant keeps clear of the sticky save bar when scrolled into view.
      className="@container flex min-w-0 flex-col gap-4 [&_*]:scroll-mb-[calc(var(--wf-bar,0px)+1rem)]"
    >
      <header className="flex flex-col gap-1">
        <h2 id={titleId} className="text-xl font-semibold text-ink">
          {wf.editor.heading}
        </h2>
        <p className="text-sm text-muted">{wf.editor.hint}</p>
      </header>

      {/* In a narrow container the sketch and the form share the space: a two-way switch. */}
      <div className="flex gap-1 self-start rounded-md bg-surface-2 p-1 @4xl:hidden">
        {PANES.map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={pane === p}
            onClick={() => setPane(p)}
            className={cx(
              "min-h-11 rounded-sm px-4 text-sm font-medium transition-colors",
              pane === p ? "bg-surface text-ink shadow-1" : "text-muted hover:text-ink",
            )}
          >
            {p === "edit" ? wf.editor.editTab : wf.editor.previewTab}
          </button>
        ))}
      </div>

      <div className="grid min-w-0 gap-6 @4xl:grid-cols-[minmax(0,1fr)_minmax(18rem,24rem)] @4xl:items-start">
        <div className={cx("min-w-0 flex-col", pane === "edit" ? "flex" : "hidden @4xl:flex")}>
          <div className="rounded-lg border border-line bg-surface px-4 shadow-1">
            <div className="border-b border-line py-4">
              <EditorField
                label={wf.fields.title}
                max={60}
                value={draft.value({ kind: "title" })}
                error={draft.errors.title}
                onChange={(t) => draft.edit({ kind: "title" }, t)}
              />
            </div>
            <EditorList
              spec={draft.spec}
              value={draft.value}
              errors={draft.errors}
              onEdit={draft.edit}
              onMove={move}
              buttonRef={(key, el) => {
                if (el) buttons.current.set(key, el);
                else buttons.current.delete(key);
              }}
            />
          </div>
        </div>

        {/* Side by side, a tall sketch scrolls inside its own box (keyboard: focus it, then
            arrow keys), so it is always reachable while the form scrolls. */}
        <aside
          aria-label={wf.editor.preview}
          tabIndex={0}
          className={cx(
            "min-w-0 flex-col gap-2 rounded-xl p-1",
            "@4xl:sticky @4xl:top-4 @4xl:max-h-[calc(100dvh-var(--wf-bar,0px)-2rem)]",
            "@4xl:overflow-y-auto @4xl:overscroll-contain scrollbar-thin",
            pane === "preview" ? "flex" : "hidden @4xl:flex",
          )}
        >
          <WireframeView spec={draft.spec} />
        </aside>
      </div>

      <p role="status" aria-live="polite" className="sr-only">
        {announce}
      </p>

      <div
        ref={barRef}
        className="sticky bottom-0 z-10 -mx-1 flex flex-col gap-2 border-t border-line bg-paper/95 px-1 pt-3 pb-4 backdrop-blur-sm"
      >
        {error && (
          <p role="alert" className="rounded-sm bg-danger-soft px-3 py-2 text-sm text-ink">
            {error}
          </p>
        )}
        {draft.replaced && (
          <p role="status" className="rounded-sm bg-surface-2 px-3 py-2 text-sm text-ink">
            {wf.editor.replaced}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button
            variant="primary"
            onClick={save}
            disabled={!draft.canSave}
            loading={saving}
            loadingLabel={wf.editor.saving}
          >
            {wf.editor.save}
          </Button>
          <Button variant="ghost" onClick={discard} disabled={!draft.dirty || saving}>
            {wf.editor.discard}
          </Button>
          <p
            ref={statusRef}
            tabIndex={-1}
            className={cx(
              "rounded-xs text-sm focus-visible:outline-offset-2",
              draft.hasErrors ? "text-danger" : "text-muted",
            )}
          >
            {status}
          </p>
        </div>
      </div>
    </section>
  );
}
