from datetime import date, datetime, timedelta, timezone

WIB = timezone(timedelta(hours=7), name="WIB")


def today_wib() -> date:
    """Tanggal hari ini menurut WIB, tidak bergantung zona waktu mesin server."""
    return datetime.now(WIB).date()
