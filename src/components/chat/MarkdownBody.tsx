import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { nodeText, textDir } from "@/components/ui/bidi";

// Safe by construction: no rehype-raw, and skipHtml drops any raw HTML in the model output.
// Text blocks get a direction from their content (textDir): English-only lines read LTR,
// Hebrew lines that open with an English term stay RTL. Code is always LTR.
const components: Components = {
  p: ({ children }) => <p dir={textDir(nodeText(children))}>{children}</p>,
  li: ({ children }) => <li dir={textDir(nodeText(children))}>{children}</li>,
  ul: ({ children }) => <ul className="list-disc ps-5 marker:text-faint">{children}</ul>,
  ol: ({ children }) => (
    <ol className="list-decimal ps-5 marker:font-medium marker:text-muted">{children}</ol>
  ),
  strong: ({ children }) => <strong className="font-semibold text-ink">{children}</strong>,
  h1: ({ children }) => (
    <p dir="auto" className="font-semibold text-ink">
      {children}
    </p>
  ),
  h2: ({ children }) => (
    <p dir="auto" className="font-semibold text-ink">
      {children}
    </p>
  ),
  h3: ({ children }) => (
    <p dir="auto" className="font-semibold text-ink">
      {children}
    </p>
  ),
  a: ({ children, href }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className="font-medium text-primary-ink underline underline-offset-2"
    >
      {children}
    </a>
  ),
  blockquote: ({ children }) => (
    <blockquote className="border-s-4 border-line ps-3 text-muted">{children}</blockquote>
  ),
  pre: ({ children }) => (
    <pre
      dir="ltr"
      className="scrollbar-thin overflow-x-auto rounded-sm bg-surface-2 p-3 text-start text-[0.8125rem] leading-6"
    >
      {children}
    </pre>
  ),
  code: ({ children, className }) =>
    className ? (
      <code className={className}>{children}</code>
    ) : (
      <code dir="ltr" className="rounded-xs bg-surface-2 px-1.5 py-0.5 text-[0.85em]">
        {children}
      </code>
    ),
  table: ({ children }) => (
    <div className="scrollbar-thin overflow-x-auto">
      <table className="w-full border-collapse text-sm [&_td]:border [&_td]:border-line [&_td]:p-2 [&_th]:border [&_th]:border-line [&_th]:p-2 [&_th]:text-start">
        {children}
      </table>
    </div>
  ),
};

// Hebrew one-letter prefixes glued to a Latin term ("ב-interview") must not wrap after the hyphen.
const glueHebrewPrefix = (t: string) => t.replace(/([א-ת])-(?=[A-Za-z])/g, "$1‑");

export function MarkdownBody({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-3 break-anywhere">
      <ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml components={components}>
        {glueHebrewPrefix(text)}
      </ReactMarkdown>
    </div>
  );
}
