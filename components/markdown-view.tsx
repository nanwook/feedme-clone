import type { ComponentProps } from "react";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import { cn } from "@/lib/utils";

const components: Components = {
  h1: (props) => <h2 className="mt-7 mb-2 text-xl font-semibold" {...props} />,
  h2: (props) => <h2 className="mt-7 mb-2 text-lg font-semibold" {...props} />,
  h3: (props) => <h3 className="mt-5 mb-1.5 text-base font-semibold" {...props} />,
  h4: (props) => <h4 className="mt-4 mb-1 font-semibold" {...props} />,
  h5: (props) => <h5 className="mt-4 mb-1 font-semibold" {...props} />,
  h6: (props) => <h6 className="mt-4 mb-1 font-semibold" {...props} />,
  p: (props) => <p className="mb-3.5" {...props} />,
  ul: (props) => <ul className="mb-3.5 list-disc pl-5" {...props} />,
  ol: (props) => <ol className="mb-3.5 list-decimal pl-5" {...props} />,
  blockquote: (props) => (
    <blockquote
      className="mb-3.5 border-l-3 border-border pl-3.5 text-muted-foreground"
      {...props}
    />
  ),
  // react-markdown이 넘기는 node는 DOM 속성이 아니므로 떼어 낸다.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  a: ({ node: _node, ...props }) => (
    <a
      className="underline underline-offset-3"
      target="_blank"
      rel="noreferrer noopener"
      {...props}
    />
  ),
  pre: (props) => (
    <pre
      className="mb-3.5 overflow-x-auto rounded-lg bg-muted px-3.5 py-3 [&_code]:bg-transparent [&_code]:p-0"
      {...props}
    />
  ),
  code: (props) => (
    <code className="rounded bg-muted px-1.5 py-px font-mono text-[0.85em]" {...props} />
  ),
  table: (props) => (
    <div className="mb-3.5 overflow-x-auto">
      <table className="border-collapse text-sm" {...props} />
    </div>
  ),
  th: (props) => (
    <th className="border border-border px-2.5 py-1.5 text-left font-semibold" {...props} />
  ),
  td: (props) => <td className="border border-border px-2.5 py-1.5" {...props} />,
  hr: () => <hr className="my-6 border-border" />,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  img: ({ node: _node, alt, ...props }) => (
    // 원문 이미지는 외부 주소라 next/image 최적화 대상이 아니다.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      alt={alt ?? ""}
      loading="lazy"
      referrerPolicy="no-referrer"
      className="my-3 h-auto max-w-full rounded-lg"
      {...props}
    />
  ),
};

export function MarkdownView({
  children,
  className,
}: { children: string } & Pick<ComponentProps<"div">, "className">) {
  return (
    <div
      className={cn(
        "text-[15px] leading-7 wrap-break-word [&>:first-child]:mt-0",
        className,
      )}
    >
      <Markdown remarkPlugins={[remarkGfm]} components={components}>
        {children}
      </Markdown>
    </div>
  );
}
