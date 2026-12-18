from datetime import date

import pytest

from app.dates import parse_pack_dates


@pytest.mark.parametrize(
    "text, mfg, exp",
    [
        ("MFG 03/2025 EXP 08/2027", date(2025, 3, 31), date(2027, 8, 31)),
        ("Exp. Date: 08-27", None, date(2027, 8, 31)),
        ("EXP: AUG 2027", None, date(2027, 8, 31)),
        ("Mfg. Date 15/02/2025 Exp. Date 14/02/2027", date(2025, 2, 15), date(2027, 2, 14)),
        ("Exp 2027-02", None, date(2027, 2, 28)),
        ("batch B123 02/2025 01/2027", date(2025, 2, 28), date(2027, 1, 31)),
        ("BATCH NO B-77 PRICE RS 120", None, None),
    ],
)
def test_parse_pack_dates(text, mfg, exp):
    result = parse_pack_dates(text)
    assert result.mfg_date == mfg
    assert result.expiry_date == exp


def test_invalid_month_is_ignored():
    assert parse_pack_dates("EXP 13/2027").expiry_date is None
