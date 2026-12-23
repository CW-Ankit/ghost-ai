import type { Components } from 'react-markdown'
import { cn } from '@/lib/utils'

export const SPEC_MARKDOWN_COMPONENTS: Components = {
  h1: ({ children }) => (
    <h1 className="font-heading text-xl font-semibold tracking-tight text-text-primary pb-2.5 mb-4 border-b border-border-default">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="font-heading text-base font-semibold tracking-tight text-text-primary mt-6 mb-2.5 pb-1.5 border-b border-border-default/70">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="font-heading text-sm font-semibold text-text-primary mt-4 mb-2">
      {children}
    </h3>
  ),
  h4: ({ children }) => (
    <h4 className="text-xs font-semibold uppercase tracking-wider text-text-secondary mt-3 mb-1.5">
      {children}
    </h4>
  ),
  p: ({ children }) => (
    <p className="text-[13px] leading-relaxed text-text-secondary my-2.5">{children}</p>
  ),
  ul: ({ children }) => (
    <ul className="list-disc pl-5 space-y-1.5 my-2.5 text-[13px] text-text-secondary">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="list-decimal pl-5 space-y-1.5 my-2.5 text-[13px] text-text-secondary">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="leading-relaxed pl-0.5">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="my-3 rounded-xl border border-white/[0.12] bg-white/[0.04] px-4 py-2.5 text-[13px] text-text-secondary [&>p]:my-1">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-5 border-border-default" />,
  strong: ({ children }) => (
    <strong className="font-semibold text-text-primary">{children}</strong>
  ),
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-accent-primary-text underline underline-offset-2 hover:opacity-85"
    >
      {children}
    </a>
  ),
  table: ({ children }) => (
    <div className="my-4 w-full overflow-x-auto rounded-xl border border-border-default bg-bg-base/70">
      <table className="w-full border-collapse text-left text-xs">{children}</table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="bg-bg-elevated text-[11px] uppercase tracking-wider text-text-primary border-b border-border-default">
      {children}
    </thead>
  ),
  tbody: ({ children }) => (
    <tbody className="divide-y divide-border-default/60">{children}</tbody>
  ),
  tr: ({ children }) => (
    <tr className="transition-colors hover:bg-white/[0.025]">{children}</tr>
  ),
  th: ({ style, children }) => (
    <th
      style={style}
      className="px-3.5 py-2.5 font-semibold text-text-primary whitespace-nowrap align-top"
    >
      {children}
    </th>
  ),
  td: ({ style, children }) => (
    <td style={style} className="px-3.5 py-2.5 text-text-secondary align-top leading-relaxed">
      {children}
    </td>
  ),
  pre: ({ children }) => (
    <pre className="my-3.5 overflow-x-auto rounded-xl bg-bg-base/80 p-3.5 font-mono text-xs leading-relaxed text-text-primary">
      {children}
    </pre>
  ),
  code: ({ className, children, ...props }) => {
    const isBlock = Boolean(className) || String(children).includes('\n')
    if (isBlock) {
      return (
        <code className={cn('font-mono text-xs text-text-primary', className)} {...props}>
          {children}
        </code>
      )
    }
    return (
      <code
        className="rounded-md bg-bg-subtle px-1.5 py-0.5 font-mono text-[11.5px] text-text-primary"
        {...props}
      >
        {children}
      </code>
    )
  },
  input: ({ type, checked }) => {
    if (type === 'checkbox') {
      return (
        <input
          type="checkbox"
          checked={Boolean(checked)}
          readOnly
          className="mr-2 h-3.5 w-3.5 rounded border-border-subtle accent-accent-primary align-middle"
        />
      )
    }
    return null
  },
}
