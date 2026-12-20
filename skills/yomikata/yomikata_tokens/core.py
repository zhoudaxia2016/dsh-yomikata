# -*- coding: utf-8 -*-
"""Tokenizer and Yomikata v1 document builder.

SudachiPy (the Rust ``sudachi.rs`` Python bindings) is used as an external
library through its public API; its source is not copied here.  Static tables
live in ``yomikata_tokens.data``.
"""
from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass
from typing import Any

from .data import (
    ATTACH, CAUSAL_ENDINGS, CJK_EQUIVALENTS, COUNTER_SPECIAL, DECIMAL, DEFAULT_LANGUAGE,
    FORM_BASE, FORM_DETAIL, HIRA_ONLY, KANJI, KATA_RANGE, NATIVE_COUNTER_READINGS,
    NUMBER_DIGITS, NUMBER_UNITS,
    OPENERS, CLOSERS, PARAGRAPH_SPLIT, POS_MAP, POS_OVERRIDES, PUNCTUATION, SENTENCE_END,
    SURFACE_READINGS,
)

FUNCTION_POS = ("助詞", "助動詞")
PREDICATE_POS = ("動詞", "形容詞", "形状詞")
TE_PARTICLE = ("助詞", "接続助詞")
NOUNLIKE_TAGS = ("名詞", "形状詞", "副詞")


# ---------------------------------------------------------------------------
# Kana and number helpers
# ---------------------------------------------------------------------------

def normalize_kana(text: str) -> str:
    """NFKC + katakana->hiragana, returning '' unless pure hiragana."""
    text = unicodedata.normalize("NFKC", text).strip()
    if text in ("", "*"):
        return ""
    out = "".join(chr(ord(ch) - 0x60) if ord(ch) in KATA_RANGE else ch for ch in text)
    return out if HIRA_ONLY.fullmatch(out) else ""


def has_kanji(text: str) -> bool:
    return KANJI.search(text) is not None


def to_standard(text: str) -> str:
    """Map Simplified Chinese characters to standard Japanese forms."""
    return text.translate(CJK_EQUIVALENTS)


def number_reading(surface: str) -> str:
    """Reading for an Arabic numeral such as 15 (じゅうご) or 1234."""
    if not surface.isdigit() or not DECIMAL.match(surface):
        return ""
    value = int(surface)
    if value == 0:
        return "ぜろ"
    if value >= 100_000_000:
        return "".join(NUMBER_DIGITS[c] for c in surface if c in NUMBER_DIGITS)

    def read_below_10000(text: str) -> str:
        text = text.lstrip("0") or "0"
        ints = []
        n = len(text)
        for idx, ch in enumerate(text):
            d = int(ch)
            if d == 0:
                continue
            unit = NUMBER_UNITS[n - idx - 1]
            if d == 1 and unit:
                ints.append(unit)
            elif d == 8 and unit:
                ints.append("はっ" + unit)
            elif d == 6 and unit:
                ints.append("ろっ" + unit)
            elif d == 3 and unit == "ひゃく":
                ints.append("さんびゃく")
            else:
                ints.append(NUMBER_DIGITS[ch] + unit)
        return "".join(ints)

    if value >= 10000:
        man, rest = divmod(value, 10000)
        parts = [read_below_10000(str(man)) + "まん"]
        if rest:
            parts.append(read_below_10000(str(rest)))
        return normalize_kana("".join(parts))
    return normalize_kana(read_below_10000(str(value)))


# ---------------------------------------------------------------------------
# Splitting and ruby
# ---------------------------------------------------------------------------

def split_paragraphs(text: str) -> list[str]:
    """Split on blank lines; single newlines stay inside a paragraph."""
    text = text.replace("\r\n", "\n").replace("\r", "\n").lstrip("\ufeff")
    return [p.strip("\n") for p in PARAGRAPH_SPLIT.split(text) if p.strip("\n")]


def split_sentences(paragraph: str) -> list[str]:
    """Split after terminal punctuation; closing quotes stay attached and
    boundaries inside quotes/brackets do not split."""
    sentences: list[str] = []
    start = 0
    depth = 0
    i = 0
    n = len(paragraph)
    while i < n:
        ch = paragraph[i]
        if ch in OPENERS:
            depth += 1
        elif ch in CLOSERS:
            depth = max(0, depth - 1)
        elif ch in SENTENCE_END and depth == 0:
            j = i + 1
            while j < n and (paragraph[j] in SENTENCE_END or paragraph[j] in CLOSERS):
                j += 1
            piece = paragraph[start:j].strip()
            if piece:
                sentences.append(piece)
            start = j
            i = j
            continue
        i += 1
    tail = paragraph[start:].strip()
    if tail:
        sentences.append(tail)
    return sentences


def build_ruby(surface: str, reading: str) -> list[dict[str, str]] | None:
    """Align a kanji word's full reading to its kanji blocks.

    Each kanji run becomes ``{text, reading}``; kana runs become ``{text}``
    without reading.  The segment texts always concatenate to ``surface``.
    Returns None when the reading cannot be aligned unambiguously.
    """
    reading = normalize_kana(reading)
    if not has_kanji(surface) or not reading:
        return None
    # Split the surface into alternating kanji runs and other runs.
    segs: list[tuple[str, bool]] = []
    pos = 0
    while pos < len(surface):
        is_k = bool(KANJI.match(surface[pos]))
        end = pos + 1
        while end < len(surface) and bool(KANJI.match(surface[end])) == is_k:
            end += 1
        segs.append((surface[pos:end], is_k))
        pos = end

    if sum(1 for _, k in segs if k) == 1:
        # Single kanji block (e.g. 好きな, 15歳): the segment after the
        # kanji run anchors the end of the reading; okurigana stays plain.
        k_idx = next(idx for idx, (_, k) in enumerate(segs) if k)
        ktext = segs[k_idx][0]
        after = "".join(surface_seg for surface_seg, is_k in segs[k_idx + 1:])
        before = "".join(surface_seg for surface_seg, _ in segs[:k_idx])
        if before and (before.isascii() or reading.startswith(before)):
            rest = reading if before.isascii() else reading[len(before):]
        elif before:
            return None
        else:
            rest = reading
        if after:
            if not rest.endswith(after) or len(rest) <= len(after) and not before:
                return None
            rest = rest[: len(rest) - len(after)]
            if not rest:
                return None
        if not rest:
            return None
        ruby: list[dict[str, str]] = []
        if before:
            ruby.append({"text": before})
        ruby.append({"text": ktext, "reading": rest})
        if after:
            ruby.append({"text": after})
        return ruby

    # Several kanji runs: each kana run anchors the reading between blocks.
    result: list[dict[str, str]] = []
    rpos = 0
    for idx, (text, is_k) in enumerate(segs):
        if not is_k:
            if not reading.startswith(text, rpos):
                return None
            rpos += len(text)
            result.append({"text": text})
            continue
        next_kana = next((t for t, k2 in segs[idx + 1:] if not k2), None)
        if next_kana is None:
            chunk, rpos = reading[rpos:], len(reading)
        else:
            cut = reading.find(next_kana, rpos + 1)
            if cut <= rpos:
                return None
            chunk, rpos = reading[rpos:cut], cut
        if not chunk:
            return None
        result.append({"text": text, "reading": chunk})
    return result if rpos == len(reading) else None


# ---------------------------------------------------------------------------
# Sudachi access
# ---------------------------------------------------------------------------

class SudachiUnavailable(RuntimeError):
    """SudachiPy (sudachi.rs bindings) or its core dictionary is unavailable."""


class Sudachi:
    """Thin wrapper over the SudachiPy public API (C split mode)."""

    def __init__(self) -> None:
        try:
            from sudachipy import dictionary, tokenizer  # type: ignore
            self._mode = tokenizer.Tokenizer.SplitMode.C
            self._tok = dictionary.Dictionary(dict="core").tokenizer()
        except Exception as exc:  # noqa: BLE001 - optional runtime dependency
            raise SudachiUnavailable(str(exc)) from exc

    def tokenize(self, text: str) -> list[Any]:
        return list(self._tok.tokenize(text, self._mode))


# ---------------------------------------------------------------------------
# Small mapping helpers over Sudachi morphemes
# ---------------------------------------------------------------------------

def pos_str(m: Any) -> tuple[str, ...]:
    """Full POS tuple: (POS1, POS2, POS3, POS4, conjugation type, form)."""
    return tuple(m.part_of_speech())


def attach_key(pos: tuple[str, ...]) -> tuple[str, str, str]:
    """Key into ATTACH: particles by (POS, sub-POS, form); others by
    (POS, conjugation type, form)."""
    if pos and pos[0] == "助詞":
        return (pos[0], pos[1], pos[4] if len(pos) > 4 else "*")
    return (pos[0], pos[4] if len(pos) > 4 else "*", pos[5] if len(pos) > 5 else "*")


def form_label(pos: tuple[str, ...]) -> str | None:
    """Chinese label for a non- terminal conjugation form; None for base."""
    form = pos[5] if len(pos) > 5 else "*"
    if not form or form in ("*", "終止形-一般", "連体形-一般", "連用形-一般"):
        return None
    base, _, detail = form.partition("-")
    label = FORM_BASE.get(base)
    if label is None:
        return None
    detail_text = FORM_DETAIL.get(detail, detail if detail not in ("", "一般") else "")
    return label + (f"（{detail_text}）" if detail_text else "")


def pos_map(pos: tuple[str, ...]) -> str:
    """Map a Sudachi POS tuple to a Yomikata ``pos`` value."""
    if pos and pos[0] == "名詞":
        if len(pos) > 1 and pos[1] == "代名詞":
            return "pronoun"
        if len(pos) > 1 and pos[1] == "数詞":
            return "numeral"
    return POS_MAP.get(pos[0] if pos else "", "other")


def verb_class(conj: str) -> str | None:
    for prefix, name in (("五段", "godan"), ("下一段", "ichidan"), ("上一段", "ichidan"),
                         ("サ行変格", "suru"), ("カ行変格", "kuru")):
        if conj.startswith(prefix):
            return name
    return None


def reading_of(m: Any) -> str:
    """Hiragana reading of a morpheme (override table first)."""
    override = SURFACE_READINGS.get(m.surface())
    if override:
        return override
    r = normalize_kana(m.reading_form())
    if r:
        return r
    return "" if has_kanji(m.surface()) else normalize_kana(m.surface())


def is_unknown(m: Any) -> bool:
    """OOV, or the dictionary left its reading as kanji."""
    return m.is_oov() or has_kanji(m.reading_form())


def is_counter(m: Any) -> bool:
    p = pos_str(m)
    return len(p) > 1 and p[0] == "接尾辞" and p[1] == "名詞的"


@dataclass
class Entry:
    lemma: str
    reading: str
    pos: str
    verb_class: str | None = None
    meaning: str | None = None
    notes: str | None = None
    id: str | None = None


# ---------------------------------------------------------------------------
# Builder
# ---------------------------------------------------------------------------

class Builder:
    """Turns raw Japanese text into a Yomikata v1 skeleton."""

    def __init__(self, sudachi: Sudachi, language: str = DEFAULT_LANGUAGE) -> None:
        self.sd = sudachi
        self.language = language
        self.entries: list[Entry] = []
        self._by_key: dict[tuple[str, str, str, str | None], str] = {}
        self.stats: dict[str, int] = {}

    # -- readings ----------------------------------------------------------
    def _count(self, name: str) -> None:
        self.stats[name] = self.stats.get(name, 0) + 1

    def read_units(self, parts: list[Any]) -> str:
        """Reading of tokenized units; every surface must have a reading."""
        out = []
        for p in parts:
            r = reading_of(p)
            if has_kanji(p.surface()):
                r = SURFACE_READINGS.get(p.surface()) or normalize_kana(p.reading_form())
                if not r:
                    return ""
            elif not r:
                r = normalize_kana(p.surface())
            if not r:
                return ""
            out.append(r)
        return "".join(out)

    def lookup_reading(self, word: str) -> str:
        """Reading of a written word (dictionary or inflected form), re-tokenized.
        Tries the original spelling, then its standard-Japanese equivalent."""
        for candidate in (word, to_standard(word)):
            if SURFACE_READINGS.get(candidate):
                return SURFACE_READINGS[candidate]
            if not has_kanji(candidate):
                r = normalize_kana(candidate)
                if r:
                    return r
                continue
            parts = self.sd.tokenize(candidate)
            if "".join(p.surface() for p in parts) == candidate:
                r = self.read_units(parts)
                if r:
                    return r
        return ""

    def _reading_norm(self, verb_class_name: str | None) -> None:
        return None

    # -- word registry -----------------------------------------------------
    def _add_word(self, tokens: list[dict[str, Any]], text: str, entry: Entry, reading: str,
                  inflection: str | None = None, ruby: list[dict[str, str]] | None = None) -> None:
        key = (entry.lemma, entry.reading, entry.pos, entry.verb_class)
        wid = self._by_key.get(key)
        if wid is None:
            entry.id = f"w{len(self.entries) + 1}"
            self._by_key[key] = entry.id
            self.entries.append(entry)
            wid = entry.id
        tok: dict[str, Any] = {"type": "word", "wordId": wid, "text": text}
        if inflection:
            tok["inflection"] = inflection
        if has_kanji(text):
            if ruby is None:
                ruby = build_ruby(text, reading)
            if ruby is not None and "".join(r["text"] for r in ruby) == text:
                tok["ruby"] = ruby
            else:
                self._count("missing_ruby")
        tokens.append(tok)

    # -- grouping predicates with their auxiliaries ------------------------
    def _group(self, morphs: list[Any], i: int) -> tuple[list[Any], int]:
        """Extend a predicate over its trailing auxiliaries and te-form."""
        group = [morphs[i]]
        j = i + 1
        while j < len(morphs) and len(group) < 6:
            nxt = morphs[j]
            np = pos_str(nxt)
            hp = pos_str(group[-1])
            is_aux, is_particle, is_verb = np[0] == "助動詞", np[0] == "助詞", np[0] == "動詞"
            if is_verb and np[1] == "非自立可能" and hp[:2] == TE_PARTICLE:
                # ている: the auxiliary verb follows the te-form.
                if np[4] == "上一段-ア行" and np[5] == "連用形-一般":
                    group.append(nxt)
                    j += 1
                    continue
                break
            if not (is_aux or is_particle):
                break
            if is_particle:
                # ので: の (準体助詞) joins only the completing で.
                if np[1] == "準体助詞" and not (j + 1 < len(morphs) and pos_str(morphs[j + 1])[0] == "助動詞"):
                    break
                if np[1] not in ("接続助詞", "準体助詞") or hp[0] not in PREDICATE_POS + ("助動詞", "助詞"):
                    break
                if np[4] not in ("*", "連用形-一般"):
                    break
            elif hp[0] not in PREDICATE_POS + ("助動詞", "名詞", "助詞"):
                # 名詞 has no auxiliaries except な/だ/です; 助詞 only ので's で.
                if not (np[4] == "助動詞-ダ" and (pos_map(hp) == "na-adjective" or hp[0] == "助詞")):
                    break
            elif np[4] == "助動詞-ダ" and np[5] in ("終止形-一般", "未然形-一般", "連用形-一般") and hp[4] != "助動詞-ダ" and hp[0] not in ("助詞",):
                break  # 学生だ / 学生です stay separate from the noun
            if ATTACH.get(attach_key(np)) is None:
                break
            group.append(nxt)
            j += 1
        return group, j

    def _inflection(self, group: list[Any]) -> str | None:
        head, hp = group[0], pos_str(group[0])
        if len(group) == 1:
            return form_label(hp)
        joined = "".join(g.surface() for g in group[1:])
        if joined in CAUSAL_ENDINGS:
            return CAUSAL_ENDINGS[joined]
        # ので / なので arrive as の×で (準体助詞 + だ's 連用形).
        if joined in ("の×で", "な×の×で"):
            return CAUSAL_ENDINGS["ので"]
        parts: list[str] = []
        head_label = form_label(hp)
        if head_label:
            parts.append(head_label)
        for g in group[1:]:
            gp = pos_str(g)
            lab = ATTACH.get(attach_key(gp))
            if not lab or (gp[0] == "助動詞" and gp[4] == "助動詞-ダ" and gp[5] == "連用形-一般"
                           and parts and parts[-1].endswith("（接续助词）")):
                continue  # ので is complete; its trailing で is part of it
            parts.append(lab.replace("て（接续）", "て形（接续）"))
        if joined.startswith(("ている", "ていま", "ていた")):
            base = "て形（接续）＋てい（〜ている的中间形）"
            if joined.startswith("ています") or joined == "ていま" or joined == "ていました":
                base += "＋ます（礼貌体）"
            elif joined.startswith("ていた"):
                base += "＋た（简体过去）"
            head_label = form_label(hp)
            return (f"{head_label}＋" if head_label else "") + base
        return "＋".join(parts) if parts else None

    def _group_ruby(self, surface: str, group: list[Any]) -> list[dict[str, str]] | None:
        """Ruby aligned per morpheme so kanji keep only their stem reading."""
        if not has_kanji(surface):
            return None
        head = group[0]
        readings: list[tuple[str, str]] = []
        for g in group:
            ps = g.surface()
            if not has_kanji(ps):
                continue
            r = normalize_kana(g.reading_form())
            if not r or has_kanji(g.reading_form()) or (g.is_oov() and ps != g.dictionary_form()):
                r = self.lookup_reading(ps)
            if not r:
                return None
            readings.append((ps, r))
        if not readings:
            return None
        if has_kanji(head.surface()):
            head_ruby = build_ruby(head.surface(), readings[0][1])
            if head_ruby is None:
                return None
            rest = surface[len(head.surface()):]
            if rest:
                head_ruby.append({"text": rest})
            if "".join(s["text"] for s in head_ruby) == surface:
                return head_ruby
        ruby: list[dict[str, str]] = []
        idx = 0
        for ps, _ in readings:
            part = build_ruby(ps, readings[idx][1])
            idx += 1
            if part is None:
                return None
            ruby.extend(part)
        return ruby if "".join(s["text"] for s in ruby) == surface else None

    # -- main per-sentence loop ---------------------------------------------
    def sentence(self, sid: str, text: str) -> dict[str, Any] | None:
        morphs = self.sd.tokenize(text)
        tokens: list[dict[str, Any]] = []
        n = len(morphs)
        i = 0
        while i < n:
            m = morphs[i]
            s, p = m.surface(), pos_str(m)

            # Punctuation and other literal characters.
            if p[0] == "補助記号":
                for ch in s:
                    tokens.append({"type": "punctuation", "text": ch} if ch in PUNCTUATION
                                  else {"type": "other", "text": ch})
                i += 1
                continue
            if p[0] == "記号" or not s.strip():
                tokens.append({"type": "other", "text": s})
                i += 1
                continue

            # Native counters: 三つ → みっつ, 一つ → ひとつ. Sudachi splits them
            # into a numeral and つ, so use the irregular kun reading as one word.
            if i + 1 < n and s + morphs[i + 1].surface() in NATIVE_COUNTER_READINGS:
                surface = s + morphs[i + 1].surface()
                reading = NATIVE_COUNTER_READINGS[surface]
                self._add_word(tokens, surface, Entry(lemma=surface, reading=reading, pos="numeral"), reading)
                i += 2
                continue

            # Arabic numeral + counter suffix: 15歳, 3人, 6本.
            if s.isdigit() and DECIMAL.match(s) and i + 1 < n and is_counter(morphs[i + 1]):
                nxt = morphs[i + 1]
                reading = number_reading(s)
                suffix = normalize_kana(nxt.reading_form())
                if reading and suffix:
                    last = nxt.surface()
                    suffix = COUNTER_SPECIAL.get((last, str(int(s))), suffix)
                    full = normalize_kana(reading + suffix)
                    if full:
                        self._add_word(tokens, s + last, Entry(lemma=s + last, reading=full, pos="numeral"), full)
                        i += 2
                        continue

            # Merge adjacent kanji nouns whose combined form has a dictionary
            # reading (OOV runs, simplified-character splits, 公+园→公园).
            if p[0] == "名詞" and has_kanji(s) and (is_unknown(m) or self.lookup_reading(s)):
                run = s
                j = i + 1
                while j < n and pos_str(morphs[j])[0] == "名詞" and has_kanji(morphs[j].surface()):
                    combined = run + morphs[j].surface()
                    if not self.lookup_reading(combined):
                        break
                    run = combined
                    j += 1
                if j > i + 1:
                    reading = self.lookup_reading(run)
                    if reading:
                        merged_pos = POS_OVERRIDES[run][1] if run in POS_OVERRIDES else pos_map(p)
                        self._add_word(tokens, run, Entry(lemma=run, reading=reading, pos=merged_pos), reading)
                        i = j
                        continue

            # 勉強します / 勉強しました: 名詞 + し + auxiliary chain is one verb.
            if p[0] == "名詞" and i + 1 < n and morphs[i + 1].surface() == "し":
                nxt = morphs[i + 1]
                np = pos_str(nxt)
                if np[0] == "動詞" and np[4] == "サ行変格":
                    end = i + 2
                    while end < n and pos_str(morphs[end])[0] == "助動詞" and attach_key(pos_str(morphs[end])) in ATTACH:
                        end += 1
                    if end > i + 2:
                        base = normalize_kana(m.reading_form())
                        if has_kanji(base) or m.is_oov():
                            base = self.lookup_reading(s) or base
                        tail = "".join(morphs[k].surface() for k in range(i + 2, end))
                        if base:
                            full = normalize_kana(base + self.lookup_reading("し" + tail))
                            inflect = self._suru_inflection(nxt, morphs[i + 2:end])
                            entry = Entry(lemma=s + "する", reading=normalize_kana(base + "する"), pos="verb", verb_class="suru")
                            self._add_word(tokens, s + "し" + tail, entry, full or entry.reading, inflect)
                            i = end
                            continue

            group, j = self._group(morphs, i)
            group_text = "".join(g.surface() for g in group)
            head, hp = group[0], pos_str(group[0])
            pos = pos_map(hp)

            if len(group) == 1 and hp[0] in FUNCTION_POS:
                lemma = head.dictionary_form()
                if lemma in ("", "*"):
                    lemma = group_text
                reading = reading_of(head) or self.lookup_reading(lemma) or lemma
                self._add_word(tokens, group_text, Entry(lemma=lemma, reading=reading, pos=pos), reading)
                i = j
                continue

            if group_text in POS_OVERRIDES:
                ov_reading, ov_pos = POS_OVERRIDES[group_text]
                lemma = head.dictionary_form()
                lemma = group_text if lemma in ("", "*") else lemma
                self._add_word(tokens, group_text, Entry(lemma=lemma, reading=ov_reading, pos=ov_pos), ov_reading)
                i = j
                continue

            # 親切な: noun-tagged na-adjective stem + な (だの連体形).
            if group_text.endswith("な") and group_text[:-1] in POS_OVERRIDES and POS_OVERRIDES[group_text[:-1]][1] == "na-adjective":
                stem = group_text[:-1]
                ov_reading, _ = POS_OVERRIDES[stem]
                ruby = build_ruby(group_text, ov_reading + "な")
                self._add_word(tokens, group_text, Entry(lemma=stem, reading=ov_reading, pos="na-adjective"),
                               ov_reading + "な", "な（だ的连体形）", ruby)
                i = j
                continue

            # Noun-like heads grouped with auxiliaries (学生なので): keep label.
            if len(group) > 1 and hp[0] not in PREDICATE_POS:
                lemma = head.dictionary_form() or head.surface()
                reading = reading_of(head) or self.lookup_reading(lemma) or lemma
                group_reading = self.lookup_reading(group_text) or reading
                self._add_word(tokens, group_text, Entry(lemma=lemma, reading=reading, pos=pos), group_reading, self._inflection(group))
                i = j
                continue

            lemma = head.dictionary_form() or head.surface()
            if is_unknown(head) and has_kanji(lemma):
                lemma = to_standard(lemma)

            if hp[0] in PREDICATE_POS:
                lemma_reading = self.lookup_reading(lemma) or reading_of(head) or lemma
                surface_reading = self.lookup_reading(group_text) or lemma_reading
                vc = verb_class(hp[4]) if hp[0] == "動詞" else None
                entry = Entry(lemma=lemma, reading=lemma_reading, pos=pos, verb_class=vc)
                ruby = self._group_ruby(group_text, group) if len(group) > 1 else None
                self._add_word(tokens, group_text, entry, surface_reading, self._inflection(group), ruby)
                i = j
                continue

            reading = reading_of(head) or self.lookup_reading(lemma) or ("" if has_kanji(s) else normalize_kana(s))
            if not reading and hp[0] == "助動詞":
                reading = lemma
            if not reading:
                self._count("unknown_word")
            self._add_word(tokens, group_text, Entry(lemma=lemma, reading=reading, pos=pos), reading)
            i = j

        if not tokens:
            return None
        if "".join(t["text"] for t in tokens) != text:
            raise RuntimeError(f"{sid}: token text does not reconstruct the sentence")
        return {"id": sid, "text": text, "tokens": tokens, "translation": None}

    @staticmethod
    def _suru_inflection(suru: Any, aux: list[Any]) -> str | None:
        """Inflection label for 名詞 + し + auxiliary chain."""
        labels: list[str] = []
        surface = suru.surface()
        if surface == "し":
            labels.append("连用形")
        elif surface == "した":
            labels.append("た（简体过去）")
        elif surface == "して":
            labels.append("て形（接续）")
        for g in aux:
            lab = ATTACH.get(attach_key(pos_str(g)))
            if lab:
                labels.append(lab.replace("て（接续）", "て形（接续）"))
        return "＋".join(labels) if labels else None

    # -- whole document ------------------------------------------------------
    def document(self, raw: str) -> dict[str, Any]:
        paragraphs = split_paragraphs(raw)
        if not paragraphs:
            raise ValueError("input has no text")
        out_paragraphs = []
        sid = 0
        for paragraph in paragraphs:
            sentences = []
            for sent in split_sentences(paragraph):
                sid += 1
                processed = self.sentence(f"s{sid}", sent)
                if processed is not None:
                    sentences.append(processed)
            if sentences:
                out_paragraphs.append({"sentences": sentences})
        words = []
        for e in self.entries:
            w: dict[str, Any] = {"id": e.id, "lemma": e.lemma, "reading": e.reading, "pos": e.pos, "meaning": e.meaning}
            if e.verb_class:
                w["verbClass"] = e.verb_class
            if e.notes:
                w["notes"] = e.notes
            words.append(w)
        self.stats.update({
            "paragraphs": len(out_paragraphs),
            "sentences": sid,
            "tokens": sum(len(s["tokens"]) for p in out_paragraphs for s in p["sentences"]),
            "words": len(words),
        })
        return {
            "schemaVersion": 1,
            "translationLanguage": self.language,
            "title": None,
            "paragraphs": out_paragraphs,
            "words": words,
        }


# ---------------------------------------------------------------------------
# Validation and degraded mode (kept public: CLI --check and fallback)
# ---------------------------------------------------------------------------

def self_check(doc: dict[str, Any]) -> list[str]:
    """Validate structural invariants without external dependencies."""
    errors: list[str] = []
    words = {w["id"]: w for w in doc.get("words", [])}
    if len(words) != len(doc.get("words", [])):
        errors.append("duplicate word ids")
    if not doc.get("paragraphs"):
        errors.append("paragraphs is empty")
    sid = 0
    for pi, p in enumerate(doc.get("paragraphs", [])):
        if not p.get("sentences"):
            errors.append(f"paragraph {pi + 1} has no sentences")
        for s in p.get("sentences", []):
            sid += 1
            if s.get("id") != f"s{sid}":
                errors.append(f"sentence id {s.get('id')} != s{sid}")
            if "".join(t["text"] for t in s.get("tokens", [])) != s.get("text"):
                errors.append(f"{s.get('id')} tokens do not reconstruct the text")
            for t in s.get("tokens", []):
                ty = t.get("type")
                if ty not in ("word", "punctuation", "other"):
                    errors.append(f"{s.get('id')} unknown token type {ty}")
                    continue
                if ty == "word":
                    if t.get("wordId") not in words:
                        errors.append(f"{s.get('id')} dangling wordId {t.get('wordId')} for {t['text']}")
                    ruby = t.get("ruby")
                    if has_kanji(t["text"]):
                        if not ruby:
                            errors.append(f"{s.get('id')} kanji token without ruby: {t['text']}")
                        elif "".join(r["text"] for r in ruby) != t["text"]:
                            errors.append(f"{s.get('id')} ruby does not cover {t['text']}")
                    elif ruby:
                        errors.append(f"{s.get('id')} ruby on non-kanji token {t['text']}")
                else:
                    if any(k in t for k in ("ruby", "wordId", "inflection")):
                        errors.append(f"{s.get('id')} {ty} token has word fields")
                    if ty == "punctuation" and t.get("text") not in PUNCTUATION:
                        errors.append(f"{s.get('id')} non-punctuation in punctuation token: {t['text']!r}")
    return errors


def no_sudachi(raw: str, language: str) -> dict[str, Any]:
    """Degraded output when SudachiPy is unavailable: one word per sentence."""
    paragraphs = []
    sid = 0
    for paragraph in split_paragraphs(raw):
        sentences = []
        for sent in split_sentences(paragraph):
            sid += 1
            sentences.append({"id": f"s{sid}", "text": sent,
                              "tokens": [{"type": "word", "wordId": "w1", "text": sent}],
                              "translation": None})
        paragraphs.append({"sentences": sentences})
    return {
        "schemaVersion": 1, "translationLanguage": language, "title": None,
        "paragraphs": paragraphs,
        "words": [{"id": "w1", "lemma": "", "reading": "", "pos": "other", "meaning": None}],
    }
