"""PDF documents for money screens (A10 downloads, C10/C13 invoice). OWNER: BE-MONEY.

Uses ReportLab when it is installed. Without it, pdf_available() is False and the PDF routes
answer 501 `pdf_unavailable`; the JSON versions of every document always work.
TODO: add `reportlab` to backend/requirements.txt to switch PDFs on.
"""

from datetime import datetime, timedelta, timezone
from io import BytesIO
from typing import Iterable, Optional

from app.core.errors import AppError
from app.schemas.ledger import Payout, Statement
from app.schemas.order import Invoice
from app.services.money import format_inr

try:  # optional dependency
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.units import mm
    from reportlab.pdfgen import canvas

    _HAS_REPORTLAB = True
except ImportError:  # pragma: no cover
    _HAS_REPORTLAB = False

IST = timezone(timedelta(hours=5, minutes=30))


def pdf_available() -> bool:
    return _HAS_REPORTLAB


def _require() -> None:
    if not _HAS_REPORTLAB:
        raise AppError(501, "pdf_unavailable", "PDF download is not available yet. The details are shown in the app.")


def _rs(amount: int) -> str:
    # The base PDF fonts have no rupee glyph.
    return format_inr(amount).replace("₹", "Rs ")


def _d(dt: Optional[datetime]) -> str:
    if not dt:
        return "-"
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(IST).strftime("%d %b %Y")


class _Doc:
    def __init__(self, title: str) -> None:
        self.buf = BytesIO()
        self.c = canvas.Canvas(self.buf, pagesize=A4)
        self.c.setTitle(title)
        self.w, self.h = A4
        self.y = self.h - 20 * mm
        self.text(title, size=16, bold=True)
        self.gap(4)

    def gap(self, n: float = 2) -> None:
        self.y -= n * mm

    def _page_check(self) -> None:
        if self.y < 20 * mm:
            self.c.showPage()
            self.y = self.h - 20 * mm

    def text(self, s: str, size: float = 10, bold: bool = False, x: float = 20) -> None:
        self._page_check()
        self.c.setFont("Helvetica-Bold" if bold else "Helvetica", size)
        self.c.drawString(x * mm, self.y, s[:110])
        self.y -= size * 0.5 * mm + 2 * mm

    def row(self, cells: Iterable[str], xs: Iterable[float], bold: bool = False) -> None:
        self._page_check()
        self.c.setFont("Helvetica-Bold" if bold else "Helvetica", 9)
        for cell, x in zip(cells, xs):
            if x < 0:
                self.c.drawRightString(-x * mm, self.y, cell)
            else:
                self.c.drawString(x * mm, self.y, cell[:60])
        self.y -= 6 * mm

    def rule(self) -> None:
        self.c.line(20 * mm, self.y + 3 * mm, self.w - 20 * mm, self.y + 3 * mm)
        self.gap(1)

    def done(self) -> bytes:
        self.c.showPage()
        self.c.save()
        return self.buf.getvalue()


def invoice_pdf(inv: Invoice) -> bytes:
    _require()
    title = "Tax invoice" if inv.kind == "purchase" else "Tax invoice: marketplace commission"
    d = _Doc(title)
    d.text(f"Invoice no. {inv.invoiceNumber}    Date {_d(inv.issuedAt)}" + (f"    Order {inv.orderCode}" if inv.orderCode else "") + (f"    Period {inv.period}" if inv.period else ""))
    d.gap(2)
    d.text("From", bold=True)
    d.text(inv.seller.name)
    if inv.seller.address:
        d.text(inv.seller.address)
    if inv.seller.gstin:
        d.text(f"GSTIN {inv.seller.gstin}")
    d.gap(2)
    d.text("To", bold=True)
    d.text(inv.buyer.name)
    if inv.buyer.address:
        d.text(inv.buyer.address)
    d.gap(3)
    xs = [20, 112, -140, -152, -170, -190]
    d.row(["Description", "HSN/SAC", "Taxable", "GST %", "GST", "Amount"], xs, bold=True)
    d.rule()
    for line in inv.lines:
        d.row([line.description, line.hsn or "", _rs(line.taxable), f"{line.gstPercent:g}", _rs(line.gst), _rs(line.amount)], xs)
    d.rule()
    d.row(["Total", "", _rs(inv.taxableTotal), "", _rs(inv.gstTotal), _rs(inv.total)], xs, bold=True)
    return d.done()


def statement_pdf(st: Statement, artist_name: str) -> bytes:
    _require()
    d = _Doc(f"KalaSetu statement, {st.month}")
    d.text(f"Artist: {artist_name}")
    d.gap(3)
    xs = [20, 45, -140, -165, -190]
    d.row(["Order", "Artwork", "Sale", "Commission", "Net"], xs, bold=True)
    d.rule()
    for line in st.lines:
        d.row([line.orderCode, line.artworkTitle, _rs(line.price), "-" + _rs(line.commission), _rs(line.net)], xs)
    d.rule()
    d.row(["Total", "", _rs(st.salesTotal), "-" + _rs(st.commissionTotal), _rs(st.netTotal)], xs, bold=True)
    d.gap(4)
    d.text(f"Paid to you this month: {_rs(st.paidTotal)}", bold=True)
    for p in st.payouts:
        d.text(f"{_d(p.decidedAt)}  {_rs(p.amount)}  UTR {p.utr or '-'}  ({', '.join(p.orderCodes)})")
    return d.done()


def payout_receipt_pdf(p: Payout) -> bytes:
    _require()
    d = _Doc("KalaSetu payout receipt")
    d.text(f"Artist: {p.artistName or ''}")
    d.text(f"Amount: {_rs(p.amount)}", bold=True)
    d.text(f"Status: {p.status}")
    d.text(f"Requested: {_d(p.requestedAt)}    Paid: {_d(p.decidedAt)}")
    d.text(f"Paid to: {p.method.label}")
    d.text(f"UTR: {p.utr or '-'}")
    d.text(f"Orders: {', '.join(p.orderCodes)}")
    return d.done()
