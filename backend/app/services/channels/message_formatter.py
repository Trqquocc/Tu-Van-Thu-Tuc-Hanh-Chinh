"""Platform-specific formatting for bot replies.

Bot replies come from Coze as GFM Markdown. Each chat platform renders
differently so we normalize before sending:

- Web widget: keep Markdown verbatim (react-markdown + remark-gfm renders it).
- Facebook Messenger: supports a limited subset — ``*bold*``, ``_italic_``,
  ``~strike~``, inline code and triple-backtick blocks. URLs auto-link. No
  headings, no tables.
- Zalo OA text messages: plain text only. URLs auto-link. Emoji works but
  is deliberately minimized per operator preference (keep replies clean).

Each formatter returns a **list of strings**. Callers iterate + send with a
small delay between chunks so Messenger/Zalo don't coalesce or re-order
them. Web keeps a single-element list for interface symmetry.
"""
from __future__ import annotations

import re

# Platform per-message character cap. Both FB Send API and Zalo OA /message/cs
# accept ~2000 characters before the call is rejected; we split conservatively.
MAX_CHARS = 2000


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------


def format_for_web(text: str) -> list[str]:
    """Web widget: pass Markdown through untouched (widget renders it)."""
    return [text] if text else []


def format_for_facebook(text: str) -> list[str]:
    """Convert Markdown → Messenger markup and split into ≤2000-char chunks.

    IMPORTANT order: ``_italic_`` is rewritten BEFORE bold, because if we
    ran bold first the ``**x**`` → ``*x*`` substitution would produce a
    single-star span that the italic regex then mis-matches, corrupting the
    bold into italic.
    """
    t = _strip_code_fences(text)
    t = _convert_links(t)
    t = _convert_italic(t, wrap="_")        # *x*   → _x_  (before bold!)
    t = _convert_bold(t, wrap="*")          # **x** → *x*
    t = _convert_strike(t, wrap="~")        # ~~x~~ → ~x~
    t = _convert_headings_messenger(t)      # ## / ### → *text*
    t = _convert_bullets(t)                 # -/* → •
    t = _convert_quotes(t)                  # > → »
    t = _collapse_blank_lines(t)
    return _split_message(t.strip())


def format_for_zalo(text: str) -> list[str]:
    """Strip all Markdown so Zalo receives clean plain text; split ≤2000.

    Italic is stripped before bold for the same reason as the FB formatter:
    stripping ``**`` first leaves the content bracketed by single stars,
    which italic regex would then wrongly consume alongside surrounding
    content.
    """
    t = _strip_code_fences(text)
    t = _convert_links(t)
    t = _strip_italic(t)                    # before bold!
    t = _strip_bold(t)
    t = _strip_strike(t)
    t = _convert_inline_code_quoted(t)      # `x` → "x"
    t = _convert_headings_zalo(t)           # ## / ### → UPPERCASE line
    t = _convert_bullets(t)
    t = _convert_quotes(t)
    t = _collapse_blank_lines(t)
    return _split_message(t.strip())


# ---------------------------------------------------------------------------
# Primitive transforms
# ---------------------------------------------------------------------------

_BOLD_RE = re.compile(r"\*\*(.+?)\*\*", re.S)
# Single-star italic, not the ** of bold and not adjacent to another star.
_ITALIC_RE = re.compile(r"(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)", re.S)
_STRIKE_RE = re.compile(r"~~(.+?)~~", re.S)
_INLINE_CODE_RE = re.compile(r"`([^`\n]+)`")
_LINK_RE = re.compile(r"\[([^\]]+)\]\(([^)]+)\)")
_HEADING_RE = re.compile(r"^#{1,6}\s+(.+?)\s*#*\s*$", re.M)
_BULLET_RE = re.compile(r"^(\s*)[-*]\s+", re.M)
_QUOTE_RE = re.compile(r"^>\s?", re.M)
_CODEFENCE_RE = re.compile(r"```[a-zA-Z]*\n?(.*?)```", re.S)
_BLANK_RUN_RE = re.compile(r"\n{3,}")


def _strip_code_fences(text: str) -> str:
    # Keep the inner code but drop the fences — most platforms won't
    # monospace-render them anyway. For Messenger the caller can re-wrap if
    # desired; minimizing markup is the priority.
    return _CODEFENCE_RE.sub(lambda m: m.group(1).strip(), text)


def _convert_links(text: str) -> str:
    # [label](url) → "label: url". Platforms auto-linkify bare URLs.
    return _LINK_RE.sub(r"\1: \2", text)


def _convert_bold(text: str, wrap: str) -> str:
    return _BOLD_RE.sub(lambda m: f"{wrap}{m.group(1)}{wrap}", text)


def _strip_bold(text: str) -> str:
    return _BOLD_RE.sub(r"\1", text)


def _convert_italic(text: str, wrap: str) -> str:
    return _ITALIC_RE.sub(lambda m: f"{wrap}{m.group(1)}{wrap}", text)


def _strip_italic(text: str) -> str:
    return _ITALIC_RE.sub(r"\1", text)


def _convert_strike(text: str, wrap: str) -> str:
    return _STRIKE_RE.sub(lambda m: f"{wrap}{m.group(1)}{wrap}", text)


def _strip_strike(text: str) -> str:
    return _STRIKE_RE.sub(r"\1", text)


def _convert_inline_code_quoted(text: str) -> str:
    return _INLINE_CODE_RE.sub(r'"\1"', text)


def _convert_headings_messenger(text: str) -> str:
    # Messenger has no headings — use bold as a clear delimiter.
    return _HEADING_RE.sub(lambda m: f"*{m.group(1)}*", text)


def _convert_headings_zalo(text: str) -> str:
    # Zalo has no rich text — UPPERCASE the heading text so it still reads as
    # a section title without resorting to decorative emoji.
    return _HEADING_RE.sub(lambda m: m.group(1).upper(), text)


def _convert_bullets(text: str) -> str:
    # Use Unicode bullet U+2022 — render identically on FB and Zalo.
    return _BULLET_RE.sub(r"\1• ", text)


def _convert_quotes(text: str) -> str:
    return _QUOTE_RE.sub("» ", text)


def _collapse_blank_lines(text: str) -> str:
    return _BLANK_RUN_RE.sub("\n\n", text)


# ---------------------------------------------------------------------------
# Chunking — never split mid-sentence / mid-list-item
# ---------------------------------------------------------------------------


def _split_message(text: str, max_chars: int = MAX_CHARS) -> list[str]:
    if not text:
        return []
    if len(text) <= max_chars:
        return [text]

    chunks: list[str] = []
    current = ""

    def flush() -> None:
        nonlocal current
        if current.strip():
            chunks.append(current.strip())
        current = ""

    # Paragraph boundaries first (blank line = strongest break).
    for para in text.split("\n\n"):
        candidate = f"{current}\n\n{para}" if current else para
        if len(candidate) <= max_chars:
            current = candidate
            continue

        flush()

        if len(para) <= max_chars:
            current = para
            continue

        # Paragraph itself too long → fall back to line-level splitting.
        line_buf = ""
        for line in para.split("\n"):
            c2 = f"{line_buf}\n{line}" if line_buf else line
            if len(c2) <= max_chars:
                line_buf = c2
                continue
            if line_buf.strip():
                chunks.append(line_buf.strip())
            if len(line) <= max_chars:
                line_buf = line
            else:
                # Pathological single line — hard split. Avoid cutting inside
                # multibyte sequences by using slicing on the str (Python str
                # indexing is codepoint-safe; surrogate pairs are fine).
                for i in range(0, len(line), max_chars):
                    chunks.append(line[i : i + max_chars])
                line_buf = ""
        if line_buf.strip():
            current = line_buf

    flush()
    return chunks
