// Renders bot/agent Markdown content inside the chat bubble.
//
// Visitor messages bypass Markdown so their raw text shows verbatim. Bot and
// agent replies may contain headings, bold, bullet lists, links, etc. that we
// want to display as proper formatted HTML rather than raw asterisks.
//
// We stay on inline styles so the widget doesn't need an external stylesheet
// when embedded on third-party pages.
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface Props {
  content: string;
  /** Visitor bubble is colored → links need a light/contrast color. */
  isVisitor: boolean;
}

export function MessageMarkdown({ content, isVisitor }: Props) {
  if (isVisitor) {
    return <>{content}</>;
  }

  const linkColor = '#0066cc';

  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        h1: ({ children }) => (
          <p style={{ fontWeight: 700, fontSize: '14px', margin: '4px 0 2px' }}>{children}</p>
        ),
        h2: ({ children }) => (
          <p style={{ fontWeight: 700, fontSize: '14px', margin: '4px 0 2px' }}>{children}</p>
        ),
        h3: ({ children }) => (
          <p style={{ fontWeight: 700, fontSize: '14px', margin: '4px 0 2px' }}>{children}</p>
        ),
        h4: ({ children }) => (
          <p style={{ fontWeight: 600, fontSize: '14px', margin: '4px 0 2px' }}>{children}</p>
        ),
        p: ({ children }) => <p style={{ margin: '2px 0' }}>{children}</p>,
        ul: ({ children }) => <ul style={{ margin: '2px 0', paddingLeft: '20px' }}>{children}</ul>,
        ol: ({ children }) => <ol style={{ margin: '2px 0', paddingLeft: '20px' }}>{children}</ol>,
        li: ({ children }) => <li style={{ margin: '1px 0' }}>{children}</li>,
        strong: ({ children }) => <strong style={{ fontWeight: 600 }}>{children}</strong>,
        em: ({ children }) => <em style={{ fontStyle: 'italic' }}>{children}</em>,
        a: ({ href, children }) => (
          <a
            href={href}
            target="_blank"
            rel="noreferrer noopener"
            style={{ color: linkColor, textDecoration: 'underline' }}
          >
            {children}
          </a>
        ),
        code: ({ children }) => (
          <code
            style={{
              fontFamily: 'ui-monospace, monospace',
              fontSize: '12.5px',
              padding: '1px 5px',
              backgroundColor: 'rgba(0,0,0,0.06)',
              borderRadius: '4px',
            }}
          >
            {children}
          </code>
        ),
        pre: ({ children }) => (
          <pre
            style={{
              fontFamily: 'ui-monospace, monospace',
              fontSize: '12.5px',
              padding: '8px 10px',
              margin: '4px 0',
              backgroundColor: 'rgba(0,0,0,0.06)',
              borderRadius: '6px',
              overflowX: 'auto',
            }}
          >
            {children}
          </pre>
        ),
        blockquote: ({ children }) => (
          <blockquote
            style={{
              margin: '4px 0',
              padding: '2px 0 2px 10px',
              borderLeft: '3px solid rgba(0,0,0,0.15)',
              opacity: 0.85,
            }}
          >
            {children}
          </blockquote>
        ),
        table: ({ children }) => (
          <div style={{ overflowX: 'auto', margin: '4px 0' }}>
            <table style={{ fontSize: '12.5px', borderCollapse: 'collapse' }}>{children}</table>
          </div>
        ),
        th: ({ children }) => (
          <th
            style={{
              border: '1px solid rgba(0,0,0,0.2)',
              padding: '3px 8px',
              fontWeight: 600,
              textAlign: 'left',
            }}
          >
            {children}
          </th>
        ),
        td: ({ children }) => (
          <td style={{ border: '1px solid rgba(0,0,0,0.2)', padding: '3px 8px' }}>{children}</td>
        ),
        hr: () => <hr style={{ margin: '6px 0', border: 'none', borderTop: '1px solid rgba(0,0,0,0.12)' }} />,
      }}
    >
      {content}
    </ReactMarkdown>
  );
}
