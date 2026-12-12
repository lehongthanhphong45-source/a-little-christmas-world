"""Vietnamese + English bad-word filter for chat.

Matching runs on a normalized copy of the text (lowercase, Vietnamese tone marks
folded to base letters, leetspeak digits mapped) while keeping character count
identical, so matches can be replaced in the ORIGINAL string with "***".
"""

import re

# Full Vietnamese vowel map keeps normalize() length-preserving (no NFD splitting).
_FOLD = str.maketrans({
    "á": "a", "à": "a", "ả": "a", "ã": "a", "ạ": "a", "ă": "a", "ắ": "a", "ằ": "a",
    "ẳ": "a", "ẵ": "a", "ặ": "a", "â": "a", "ấ": "a", "ầ": "a", "ẩ": "a", "ẫ": "a", "ậ": "a",
    "é": "e", "è": "e", "ẻ": "e", "ẽ": "e", "ẹ": "e", "ê": "e", "ế": "e", "ề": "e",
    "ể": "e", "ễ": "e", "ệ": "e",
    "í": "i", "ì": "i", "ỉ": "i", "ĩ": "i", "ị": "i",
    "ó": "o", "ò": "o", "ỏ": "o", "õ": "o", "ọ": "o", "ô": "o", "ố": "o", "ồ": "o",
    "ổ": "o", "ỗ": "o", "ộ": "o", "ơ": "o", "ớ": "o", "ờ": "o", "ở": "o", "ỡ": "o", "ợ": "o",
    "ú": "u", "ù": "u", "ủ": "u", "ũ": "u", "ụ": "u", "ư": "u", "ứ": "u", "ừ": "u",
    "ử": "u", "ữ": "u", "ự": "u",
    "ý": "y", "ỳ": "y", "ỷ": "y", "ỹ": "y", "ỵ": "y",
    "đ": "d",
    "Á": "a", "À": "a", "Ả": "a", "Ã": "a", "Ạ": "a", "Ă": "a", "Ắ": "a", "Ằ": "a",
    "Ẳ": "a", "Ẵ": "a", "Ặ": "a", "Â": "a", "Ấ": "a", "Ầ": "a", "Ẩ": "a", "Ẫ": "a", "Ậ": "a",
    "É": "e", "È": "e", "Ẻ": "e", "Ẽ": "e", "Ẹ": "e", "Ê": "e", "Ế": "e", "Ề": "e",
    "Ể": "e", "Ễ": "e", "Ệ": "e",
    "Í": "i", "Ì": "i", "Ỉ": "i", "Ĩ": "i", "Ị": "i",
    "Ó": "o", "Ò": "o", "Ỏ": "o", "Õ": "o", "Ọ": "o", "Ô": "o", "Ố": "o", "Ồ": "o",
    "Ổ": "o", "Ỗ": "o", "Ộ": "o", "Ơ": "o", "Ớ": "o", "Ờ": "o", "Ở": "o", "Ỡ": "o", "Ợ": "o",
    "Ú": "u", "Ù": "u", "Ủ": "u", "Ũ": "u", "Ụ": "u", "Ư": "u", "Ứ": "u", "Ừ": "u",
    "Ử": "u", "Ữ": "u", "Ự": "u",
    "Ý": "y", "Ỳ": "y", "Ỷ": "y", "Ỹ": "y", "Ỵ": "y",
    "Đ": "d",
    # leetspeak
    "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s",
})

# Vietnamese + English profanity / abuse, matched on word boundaries.
BAD_WORDS = [
    "dit", "du", "dume", "dmm", "dmt", "dkm", "dcm", "vcl", "clgt", "dm",
    "lon", "cac", "buoi", "lol", "culon",
    "fuck", "shit", "bitch", "bastard", "dick", "cunt", "asshole", "whore",
]

_patters = None


def _patterns() -> list[re.Pattern[str]]:
    global _patters
    if _patters is None:
        _patters = [re.compile(rf"\b{re.escape(w)}\b", re.IGNORECASE) for w in BAD_WORDS]
    return _patters


def normalize(text: str) -> str:
    """Fold tone marks + leet while keeping len(text) == len(normalized)."""
    return text.translate(_FOLD)


def clean_text(text: str) -> tuple[str, bool]:
    """Return (cleaned_text, was_filtered). Bad words become '***'."""
    norm = normalize(text)
    cleaned = text
    found = False
    for pattern in _patterns():
        for match in list(pattern.finditer(norm)):
            found = True
            start, end = match.span()
            cleaned = cleaned[:start] + "*" * (end - start) + cleaned[end:]
    return cleaned, found
