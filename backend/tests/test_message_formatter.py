"""Unit tests for platform-specific message formatting.

Covers markdown → Messenger, markdown → Zalo plain-text, and chunking behavior.
"""
import pytest

from app.services.channels.message_formatter import (
    MAX_CHARS,
    format_for_facebook,
    format_for_web,
    format_for_zalo,
)


# ---------------------------------------------------------------------------
# Web — passthrough
# ---------------------------------------------------------------------------


def test_web_passes_markdown_through():
    src = "**hello** [link](https://x) `code` ## Heading"
    assert format_for_web(src) == [src]


def test_web_empty_returns_empty_list():
    assert format_for_web("") == []


# ---------------------------------------------------------------------------
# Facebook Messenger
# ---------------------------------------------------------------------------


def test_fb_bold_to_single_star():
    out = format_for_facebook("**Tên thủ tục**: abc")
    assert out == ["*Tên thủ tục*: abc"]


def test_fb_italic_to_underscore():
    out = format_for_facebook("*nhẹ*")
    assert out == ["_nhẹ_"]


def test_fb_strike_to_single_tilde():
    out = format_for_facebook("~~gạch~~")
    assert out == ["~gạch~"]


def test_fb_link_becomes_label_colon_url():
    out = format_for_facebook("[Tra cứu](https://dichvucong.danang.gov.vn)")
    assert out == ["Tra cứu: https://dichvucong.danang.gov.vn"]


def test_fb_heading_becomes_bold():
    out = format_for_facebook("## Thủ tục")
    assert out == ["*Thủ tục*"]


def test_fb_bullet_becomes_unicode_bullet():
    out = format_for_facebook("- item 1\n- item 2")
    assert out == ["• item 1\n• item 2"]


def test_fb_quote_becomes_double_angle():
    out = format_for_facebook("> lưu ý")
    assert out == ["» lưu ý"]


def test_fb_full_example_matches_spec():
    src = (
        "**Tên thủ tục**: Đăng ký\n\n"
        "**Mã TTHC**: 2.001395.H17\n\n"
        "**Hồ sơ**:\n"
        "1. Giấy đề nghị\n"
        "2. Điều lệ\n\n"
        "[Tra cứu](https://dichvucong.danang.gov.vn)"
    )
    out = format_for_facebook(src)
    assert len(out) == 1
    body = out[0]
    assert "*Tên thủ tục*: Đăng ký" in body
    assert "*Mã TTHC*: 2.001395.H17" in body
    assert "1. Giấy đề nghị" in body
    assert "Tra cứu: https://dichvucong.danang.gov.vn" in body


# ---------------------------------------------------------------------------
# Zalo OA — strip all markdown
# ---------------------------------------------------------------------------


def test_zalo_strips_bold():
    out = format_for_zalo("**quan trọng**")
    assert out == ["quan trọng"]


def test_zalo_strips_italic():
    out = format_for_zalo("*nhẹ*")
    assert out == ["nhẹ"]


def test_zalo_strips_strike():
    out = format_for_zalo("~~gạch~~")
    assert out == ["gạch"]


def test_zalo_inline_code_to_quoted():
    out = format_for_zalo("`code`")
    assert out == ['"code"']


def test_zalo_link_becomes_label_colon_url():
    out = format_for_zalo("[tra cứu](https://x.y)")
    assert out == ["tra cứu: https://x.y"]


def test_zalo_heading_uppercased():
    out = format_for_zalo("## Tên thủ tục")
    assert out == ["TÊN THỦ TỤC"]


def test_zalo_bullet_becomes_unicode_bullet():
    out = format_for_zalo("- mục 1\n- mục 2")
    assert out == ["• mục 1\n• mục 2"]


def test_zalo_full_example_is_plain():
    src = (
        "**Tên thủ tục**: Đăng ký hoạt động\n\n"
        "**Mã TTHC**: 2.001395.H17\n\n"
        "**Hồ sơ cần chuẩn bị**:\n"
        "1. Giấy đề nghị đăng ký hoạt động (1 bản chính)\n"
        "2. Điều lệ doanh nghiệp (1 bản chính)\n\n"
        "[Tra cứu chi tiết](https://dichvucong.danang.gov.vn)"
    )
    out = format_for_zalo(src)
    assert len(out) == 1
    body = out[0]
    # No markdown artifacts
    assert "**" not in body
    assert "[" not in body and "](" not in body
    # Content preserved
    assert "Tên thủ tục: Đăng ký hoạt động" in body
    assert "1. Giấy đề nghị đăng ký hoạt động (1 bản chính)" in body
    assert "Tra cứu chi tiết: https://dichvucong.danang.gov.vn" in body


# ---------------------------------------------------------------------------
# Chunking
# ---------------------------------------------------------------------------


def test_empty_produces_no_chunks():
    assert format_for_facebook("") == []
    assert format_for_zalo("") == []


def test_short_stays_single_chunk():
    assert format_for_zalo("hello").__len__() == 1


def test_splits_on_paragraph_boundary_when_over_limit():
    para_a = "A" * (MAX_CHARS - 50)
    para_b = "B" * (MAX_CHARS - 50)
    src = f"{para_a}\n\n{para_b}"
    out = format_for_zalo(src)
    assert len(out) == 2
    assert out[0].startswith("A") and out[0].endswith("A")
    assert out[1].startswith("B") and out[1].endswith("B")


def test_splits_on_line_when_single_paragraph_too_long():
    lines = "\n".join(["L" * 400 for _ in range(10)])  # 10 lines × 400 = 4000+
    out = format_for_zalo(lines)
    assert len(out) >= 2
    for chunk in out:
        assert len(chunk) <= MAX_CHARS


def test_never_produces_empty_chunks():
    out = format_for_zalo("x\n\n\n\n\ny")
    assert all(c.strip() for c in out)


def test_collapses_triple_blank_lines():
    out = format_for_zalo("A\n\n\n\nB")
    # Not split because well under limit — and excess blanks collapsed.
    assert out == ["A\n\nB"]
