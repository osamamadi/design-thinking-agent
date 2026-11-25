// The admin screens always show the create / close / export controls (the read-only staff
// variant was removed on 2026-11-25). Rendered to static HTML: no DOM needed.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { he } from "@/i18n/he";
import { workshopDetail, workshops } from "@/app/dev/admin/mocks";
import { WorkshopView } from "./WorkshopView";
import { WorkshopsView } from "./WorkshopsView";

vi.mock("next/navigation", () => ({
  usePathname: () => "/admin",
  useRouter: () => ({ push: () => {}, replace: () => {}, prefetch: () => {} }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
}));

const refreshing = { updatedAt: 1, refreshing: false, onRefresh: () => {} };

describe("admin controls", () => {
  it("the workshops list has the create form and close controls", () => {
    const html = renderToStaticMarkup(
      createElement(WorkshopsView, {
        error: null,
        refreshing,
        create: {
          pending: false,
          error: null,
          created: null,
          onCreate: () => {},
          onDone: () => {},
        },
        list: {
          status: "ready",
          workshops: workshops(false),
          pendingId: null,
          rowError: null,
          onSetStatus: () => {},
          onRetry: () => {},
        },
      }),
    );
    expect(html).toContain("<form");
    expect(html).toContain(he.admin.createSubmit);
    expect(html).toContain(he.admin.close);
  });

  it("the workshop page has the export panel", () => {
    const html = renderToStaticMarkup(
      createElement(WorkshopView, {
        status: "ready",
        error: null,
        data: workshopDetail(false, false),
        refreshing,
        onRetry: () => {},
        exports: { pending: null, error: null, onExport: () => {} },
      }),
    );
    expect(html).toContain(he.admin.exportTitle);
  });
});
