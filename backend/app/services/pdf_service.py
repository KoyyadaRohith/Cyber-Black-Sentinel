"""PDF generation (ReportLab) and PDF text extraction (pypdf) service."""

from datetime import datetime, timezone
import io
from typing import Any, Dict, List
from xml.sax.saxutils import escape
from pypdf import PdfReader
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer


def _draw_footer(canvas, doc):
    canvas.saveState()
    canvas.setFont("Helvetica", 8)
    canvas.setFillColorRGB(0.35, 0.42, 0.52)
    footer_left = getattr(doc, "_cbs_footer_label", "Cyber Black Sentinel")
    canvas.drawString(0.75 * inch, 0.45 * inch, footer_left)
    canvas.drawRightString(letter[0] - 0.75 * inch, 0.45 * inch, f"Page {doc.page}")
    canvas.restoreState()


class PDFService:
    @staticmethod
    def generate_pdf(title: str, sections: List[Dict[str, Any]]) -> bytes:
        """Render a structured enterprise PDF document with page numbers using ReportLab."""
        buf = io.BytesIO()
        safe_title = escape(str(title or "Security Report"))
        generated_at = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")

        doc = SimpleDocTemplate(
            buf,
            pagesize=letter,
            title=str(title or "Security Report"),
            bottomMargin=0.75 * inch,
            topMargin=0.65 * inch,
            leftMargin=0.75 * inch,
            rightMargin=0.75 * inch,
        )
        doc._cbs_footer_label = f"Cyber Black Sentinel  |  {str(title or 'Report')[:70]}  |  {generated_at}"

        styles = getSampleStyleSheet()
        story = [
            Paragraph(f"Cyber Black Sentinel – {safe_title}", styles["Title"]),
            Paragraph(f"Generated (UTC): {escape(generated_at)}", styles["Normal"]),
            Spacer(1, 14),
        ]

        for sec in sections:
            heading = escape(str(sec.get("heading", "Section")))
            body = sec.get("body", "")
            story.append(Paragraph(heading, styles["Heading2"]))
            if isinstance(body, list):
                for item in body:
                    story.append(Paragraph(f"• {escape(str(item))}", styles["Normal"]))
            else:
                text = str(body) if body else "No data available."
                story.append(Paragraph(escape(text), styles["Normal"]))
            story.append(Spacer(1, 10))

        doc.build(story, onFirstPage=_draw_footer, onLaterPages=_draw_footer)
        return buf.getvalue()

    @staticmethod
    def extract_text_from_pdf(pdf_bytes: bytes, filename: str = "document.pdf") -> Dict[str, Any]:
        """Extract readable text per page and flag scanned/unreadable PDFs clearly."""
        try:
            reader = PdfReader(io.BytesIO(pdf_bytes))
        except Exception as exc:
            return {
                "filename": filename,
                "readable": False,
                "page_count": 0,
                "text": "",
                "warning": f"Invalid or corrupted PDF file: {exc}",
            }

        pages_text = []
        empty_pages = 0
        for page in reader.pages:
            txt = (page.extract_text() or "").strip()
            if not txt:
                empty_pages += 1
            else:
                pages_text.append(txt)

        combined = "\n".join(pages_text).strip()
        if not combined:
            return {
                "filename": filename,
                "readable": False,
                "page_count": len(reader.pages),
                "text": "",
                "warning": "No extractable text found (likely scanned or image-only PDF; OCR is not included in V1.0).",
            }

        warning = None
        if empty_pages > 0:
            warning = f"{empty_pages} of {len(reader.pages)} pages had no extractable text."

        return {
            "filename": filename,
            "readable": True,
            "page_count": len(reader.pages),
            "text": combined,
            "warning": warning,
        }
