"use client";

import { createElement } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { wf } from "@/i18n/wireframe.he";
import { IconButton } from "@/components/ui/IconButton";
import { cx } from "@/components/ui/cx";
import type { OpErrorCode, TextTarget } from "@/lib/wireframe/ops";
import type { WireframeComponent, WireframeSpec } from "@/lib/wireframe/types";
import { EditorField } from "./EditorField";
import { fieldsOf, iconFor, nameOf } from "./editorModel";
import { targetKey } from "./useWireframeDraft";

export type MoveKey = `${string}:${-1 | 1}`;

export interface EditorListProps {
  spec: WireframeSpec;
  value: (t: TextTarget) => string;
  errors: Record<string, OpErrorCode>;
  onEdit: (t: TextTarget, text: string) => void;
  onMove: (id: string, direction: -1 | 1) => void;
  /** Lets the editor put focus back on a move button after the list re-orders. */
  buttonRef: (key: MoveKey, el: HTMLButtonElement | null) => void;
}

interface SlipProps extends Omit<EditorListProps, "spec"> {
  c: WireframeComponent;
  place: number;
  count: number;
  inRow?: boolean;
}

function Slip({ c, place, count, inRow, value, errors, onEdit, onMove, buttonRef }: SlipProps) {
  const name = nameOf(c);
  const fixed = c.type === "nav_bar";
  const up = inRow ? wf.editor.moveEarlier(name) : wf.editor.moveUp(name);
  const down = inRow ? wf.editor.moveLater(name) : wf.editor.moveDown(name);

  return (
    <li className="flex min-w-0 flex-col gap-3 py-4 not-first:border-t not-first:border-line">
      <div className="flex min-h-11 items-center gap-2.5">
        {/* Order is the point of this list, so places are numbered. Nav bar has no place. */}
        <span
          aria-hidden
          className={cx(
            "grid size-7 shrink-0 place-items-center rounded-xs text-xs font-semibold tabular-nums",
            fixed ? "bg-transparent text-faint" : "bg-surface-2 text-muted",
          )}
        >
          {fixed ? "" : place}
        </span>
        {createElement(iconFor(c), {
          "aria-hidden": true,
          className: "size-4 shrink-0 text-muted",
        })}
        <h3 className="min-w-0 text-sm font-semibold text-ink">
          {wf.types[c.type]}
          {!fixed && <span className="sr-only">{`, ${wf.editor.position(place)}`}</span>}
        </h3>
        {fixed ? (
          <span className="ms-auto text-xs text-faint">{wf.editor.navFixed}</span>
        ) : (
          <div className="ms-auto flex shrink-0 items-center">
            <IconButton
              ref={(el) => buttonRef(`${c.id}:-1`, el)}
              aria-label={up}
              disabled={place <= 1}
              onClick={() => onMove(c.id, -1)}
            >
              <ArrowUp />
            </IconButton>
            <IconButton
              ref={(el) => buttonRef(`${c.id}:1`, el)}
              aria-label={down}
              disabled={place >= count}
              onClick={() => onMove(c.id, 1)}
            >
              <ArrowDown />
            </IconButton>
          </div>
        )}
      </div>

      {c.type === "row" ? (
        <div className="ms-3 flex flex-col border-s-2 border-dashed border-line ps-3">
          <p className="text-xs text-faint">{wf.editor.inRow}</p>
          <ol className="flex flex-col">
            {c.children.map((child, i) => (
              <Slip
                key={child.id}
                c={child}
                place={i + 1}
                count={c.children.length}
                inRow
                {...{ value, errors, onEdit, onMove, buttonRef }}
              />
            ))}
          </ol>
        </div>
      ) : (
        <div className="flex flex-col gap-3 ps-0 @md:ps-[2.625rem]">
          {fieldsOf(c).map((f) => (
            <EditorField
              key={targetKey(f.target)}
              label={f.label}
              max={f.max}
              optional={f.optional}
              value={value(f.target)}
              error={errors[targetKey(f.target)]}
              onChange={(text) => onEdit(f.target, text)}
            />
          ))}
        </div>
      )}
    </li>
  );
}

/** Every component as a numbered slip: its texts, and up/down buttons for its place. */
export function EditorList({ spec, ...rest }: EditorListProps) {
  const movable = spec.components.filter((c) => c.type !== "nav_bar");
  const nav = spec.components.find((c) => c.type === "nav_bar");
  return (
    <ol className="flex flex-col">
      {movable.map((c, i) => (
        <Slip key={c.id} c={c} place={i + 1} count={movable.length} {...rest} />
      ))}
      {nav && <Slip c={nav} place={0} count={0} {...rest} />}
    </ol>
  );
}
