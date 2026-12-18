"""Find manufacturing and expiry dates in OCR text from medicine packs.

Packs print dates in many ways, for example:
    EXP 08/2027, Exp. Date: 08-27, EXP: AUG 2027, MFG 03/2025, Exp 2027-08
A date with only a month and year is treated as the last day of that month,
which is how expiry dates on medicine packs are normally read.
"""

from __future__ import annotations

import calendar
import re
from dataclasses import dataclass
from datetime import date

MONTHS = {
    name: i
    for i, name in enumerate(
        ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"],
        start=1,
    )
}

EXP_LABEL = r"(?:EXP(?:IRY)?|EXPIRES?|USE\s*BY|BEST\s*BEFORE)"
MFG_LABEL = r"(?:MFG|MFD|MANUFACTURED|MANUFACTURING|MFG\.?\s*DATE|PROD)"
SEP = r"[\s.:\-]*(?:DATE)?[\s.:\-]*"

# Date shapes, most specific first.
DATE_SHAPES = [
    r"(?P<d>\d{1,2})[/\-.](?P<m>\d{1,2})[/\-.](?P<y>\d{4}|\d{2})",  # 15/08/2027
    r"(?P<y4>\d{4})[/\-.](?P<m2>\d{1,2})",                          # 2027-08
    r"(?P<m3>\d{1,2})[/\-.](?P<y3>\d{4}|\d{2})",                    # 08/2027, 08-27
    r"(?P<mon>[A-Z]{3})[A-Z]*[\s.\-/]*(?P<y5>\d{4}|\d{2})",         # AUG 2027
]
DATE_RE = "(?:" + "|".join(DATE_SHAPES) + ")"


@dataclass
class PackDates:
    mfg_date: date | None
    expiry_date: date | None


def _year(text: str) -> int:
    y = int(text)
    return 2000 + y if y < 100 else y


def _last_day(year: int, month: int) -> date:
    return date(year, month, calendar.monthrange(year, month)[1])


def _to_date(match: re.Match[str]) -> date | None:
    g = match.groupdict()
    try:
        if g.get("d"):
            return date(_year(g["y"]), int(g["m"]), int(g["d"]))
        if g.get("y4"):
            return _last_day(int(g["y4"]), int(g["m2"]))
        if g.get("m3"):
            return _last_day(_year(g["y3"]), int(g["m3"]))
        if g.get("mon"):
            month = MONTHS.get(g["mon"])
            return _last_day(_year(g["y5"]), month) if month else None
    except ValueError:  # e.g. month 13
        return None
    return None


def _find_after(label: str, text: str) -> date | None:
    match = re.search(label + SEP + DATE_RE, text)
    return _to_date(match) if match else None


def parse_pack_dates(text: str) -> PackDates:
    """Return the manufacturing and expiry dates found in ``text``.

    Labelled dates (EXP, MFG) are used first. If there are no labels and
    exactly two dates, the earlier is taken as MFG and the later as EXP.
    """
    t = " ".join(text.upper().split())
    expiry = _find_after(EXP_LABEL, t)
    mfg = _find_after(MFG_LABEL, t)

    if expiry is None and mfg is None:
        found = [d for d in (_to_date(m) for m in re.finditer(DATE_RE, t)) if d]
        if len(found) == 1:
            expiry = found[0]
        elif len(found) >= 2:
            found.sort()
            mfg, expiry = found[0], found[-1]

    return PackDates(mfg_date=mfg, expiry_date=expiry)
