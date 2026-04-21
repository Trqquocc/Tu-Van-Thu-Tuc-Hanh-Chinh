// Shared renderer for message bubble content in the agent inbox.
//
// Visitor messages stay plain text (they rarely contain Markdown and we don't
// want to interpret their input as syntax). Bot and agent messages are run
// through react-markdown so Coze's Markdown-formatted replies show up as
// proper headings, bold text, lists, and clickable links instead of raw
// asterisks and brackets.
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface Props {
  content: string;
  /** Visitor bubble uses white background → links need darker blue. */
  variant: 'visitor' | 'agent' | 'bot';
}

export default function InboxMessageMarkdown({ content, variant }: Props) {
  // Keep visitor content as-is to avoid surprise formatting from user input.
  if (variant === 'visitor') {
    return <span className="whitespace-pre-wrap">{content}</span>;
  }

  const linkClass =
    variant === 'agent'
      ? 'underline text-white hover:text-purple-100'
      : 'underline text-blue-700 hover:text-blue-900';

  return (
    <div className="markdown-body-inbox whitespace-pre-wrap">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          // Strip heading levels visually — chat bubbles shouldn't display h1/h2/h3
          // as giant blocks; keep them as strong mini-titles.
          h1: ({ children }) => <p className="font-bold text-[13px] mt-1 mb-0.5">{children}</p>,
          h2: ({ children }) => <p className="font-bold text-[13px] mt-1 mb-0.5">{children}</p>,
          h3: ({ children }) => <p className="font-bold text-[13px] mt-1 mb-0.5">{children}</p>,
          h4: ({ children }) => <p className="font-semibold text-[13px] mt-1 mb-0.5">{children}</p>,
          p: ({ children }) => <p className="my-0.5">{children}</p>,
          ul: ({ children }) => <ul className="list-disc pl-5 my-0.5">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal pl-5 my-0.5">{children}</ol>,
          li: ({ children }) => <li className="my-0">{children}</li>,
          strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
          em: ({ children }) => <em className="italic">{children}</em>,
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noreferrer noopener" className={linkClass}>
              {children}
            </a>
          ),
          code: ({ children }) => (
            <code className="font-mono text-[12px] px-1 py-0.5 bg-black/10 rounded">{children}</code>
          ),
          pre: ({ children }) => (
            <pre className="font-mono text-[12px] p-2 my-1 bg-black/10 rounded overflow-x-auto">{children}</pre>
          ),
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-current/40 pl-2 my-1 opacity-80">{children}</blockquote>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto my-1">
              <table className="text-[12px] border-collapse">{children}</table>
            </div>
          ),
          th: ({ children }) => <th className="border border-current/30 px-2 py-0.5 font-semibold">{children}</th>,
          td: ({ children }) => <td className="border border-current/30 px-2 py-0.5">{children}</td>,
          hr: () => <hr className="my-1 border-current/20" />,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
