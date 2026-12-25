import io
from datetime import datetime
from typing import List
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import HRFlowable, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from sqlalchemy.orm import Session

import escalation
import models


def _fmt_duration(seconds: float) -> str:
    secs = max(0, int(seconds))
    days, rem = divmod(secs, 86400)
    hours, rem = divmod(rem, 3600)
    mins, _ = divmod(rem, 60)
    parts = []
    if days:
        parts.append(f"{days}d")
    if hours:
        parts.append(f"{hours}h")
    if mins or not parts:
        parts.append(f"{mins}m")
    return " ".join(parts)


def _safe(text: object, fallback: str = "-") -> str:
    if text is None:
        return fallback
    val = str(text).strip()
    return escape(val) if val else fallback


def build_appeal_pack_pdf(db: Session, c: models.Complaint) -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
        title=f"Appeal Pack - {c.id}",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "AppealTitle",
        parent=styles["Heading1"],
        fontSize=16,
        leading=20,
        textColor=colors.HexColor("#2B211B"),
        spaceAfter=4,
    )
    h2_style = ParagraphStyle(
        "AppealH2",
        parent=styles["Heading2"],
        fontSize=11.5,
        leading=15,
        textColor=colors.HexColor("#3D312A"),
        spaceBefore=10,
        spaceAfter=4,
    )
    body_style = ParagraphStyle(
        "AppealBody",
        parent=styles["Normal"],
        fontSize=9.2,
        leading=13,
        textColor=colors.HexColor("#1F2937"),
    )
    small_style = ParagraphStyle(
        "AppealSmall",
        parent=styles["Normal"],
        fontSize=8.2,
        leading=11.5,
        textColor=colors.HexColor("#4B5563"),
    )
    disclaimer_style = ParagraphStyle(
        "AppealDisclaimer",
        parent=styles["Normal"],
        fontSize=8.8,
        leading=12.5,
        textColor=colors.HexColor("#9A3412"),
    )

    now = escalation.utc_now()
    created_utc = escalation.ensure_utc(c.created_at) or now
    levels_map = {
        lvl.level_no: lvl.designation
        for lvl in db.query(models.EscalationLevel).all()
    }
    timeline_rows: List[models.TimelineEvent] = (
        db.query(models.TimelineEvent)
        .filter(models.TimelineEvent.complaint_id == c.id)
        .order_by(models.TimelineEvent.order_idx.asc(), models.TimelineEvent.id.asc())
        .all()
    )
    history_rows: List[models.EscalationHistory] = (
        db.query(models.EscalationHistory)
        .filter(models.EscalationHistory.complaint_id == c.id)
        .order_by(models.EscalationHistory.id.asc())
        .all()
    )
    redressal_rows: List[models.ExternalRedressalOption] = (
        db.query(models.ExternalRedressalOption)
        .order_by(models.ExternalRedressalOption.id.asc())
        .all()
    )

    story = []

    # Header
    story.append(Paragraph(f"FixMyCity &mdash; Citizen External Appeal Pack (#{_safe(c.id)})", title_style))
    story.append(
        Paragraph(
            f"Generated on {now.strftime('%Y-%m-%d %H:%M UTC')} | Escalation Status: <b>{_safe(c.escalation_status)}</b>",
            small_style,
        )
    )
    story.append(Spacer(1, 5))

    # Disclaimer banner
    disc_table = Table(
        [[Paragraph(
            "<b>Disclaimer:</b> Ye automatic taiyar kiya gaya draft hai, legal salah nahi. "
            "(This is an automatically generated draft for citizen convenience and does not constitute legal advice.)",
            disclaimer_style,
        )]],
        colWidths=[178 * mm],
    )
    disc_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#FEF3C7")),
        ("BOX", (0, 0), (-1, -1), 0.75, colors.HexColor("#D97706")),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("RIGHTPADDING", (0, 0), (-1, -1), 8),
    ]))
    story.append(disc_table)
    story.append(Spacer(1, 8))

    # 1. Complaint Details
    story.append(Paragraph("1. Complaint Details (Complaint ka Vivaran)", h2_style))
    details_data = [
        ["Ticket ID", _safe(c.id), "Status", _safe(c.status)],
        ["Category", _safe(c.category), "Department", _safe(c.department)],
        ["Ward", _safe(c.ward), "Reported On", created_utc.strftime("%Y-%m-%d %H:%M UTC")],
        ["Title", _safe(c.title), "Current Level", f"L{c.current_level or 1} - {_safe(levels_map.get(c.current_level or 1, 'Authority'))}"],
    ]
    det_tbl = Table(details_data, colWidths=[28 * mm, 61 * mm, 28 * mm, 61 * mm])
    det_tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#F3ECE2")),
        ("BACKGROUND", (2, 0), (2, -1), colors.HexColor("#F3ECE2")),
        ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
        ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8.5),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#D8CCB9")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    story.append(det_tbl)
    story.append(Spacer(1, 5))
    story.append(Paragraph(f"<b>Description:</b> {_safe(c.description)}", body_style))

    # 2. Location & GPS
    story.append(Paragraph("2. Location &amp; GPS Coordinates", h2_style))
    gps_str = (
        f"Lat: {c.latitude:.6f}, Lng: {c.longitude:.6f}"
        if c.latitude is not None and c.longitude is not None
        else "GPS coordinates not recorded"
    )
    story.append(Paragraph(f"<b>Reported Address / Landmark:</b> {_safe(c.location)}<br/><b>GPS:</b> {gps_str}", body_style))

    # 3. Full Timeline
    story.append(Paragraph("3. Complete Resolution Timeline", h2_style))
    if timeline_rows:
        tl_data = [["#", "Stage / Event", "Status", "Time", "Details"]]
        for idx, ev in enumerate(timeline_rows, start=1):
            tl_data.append([
                str(idx),
                Paragraph(_safe(ev.step), small_style),
                _safe(ev.status),
                Paragraph(_safe(ev.time_str), small_style),
                Paragraph(_safe(ev.description), small_style),
            ])
        tl_tbl = Table(tl_data, colWidths=[8 * mm, 42 * mm, 22 * mm, 32 * mm, 74 * mm], repeatRows=1)
        tl_tbl.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#3D312A")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#D8CCB9")),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ]))
        story.append(tl_tbl)
    else:
        story.append(Paragraph("No timeline events recorded.", small_style))

    # 4. Escalation History (with time spent per level)
    story.append(Paragraph("4. Escalation History &amp; Time Spent per Level", h2_style))
    if history_rows:
        eh_data = [["Transition", "Time at Prev Level", "Triggered By", "Timestamp (UTC)", "Reason"]]
        prev_at = created_utc
        for h in history_rows:
            h_at = escalation.ensure_utc(h.at) or now
            spent = _fmt_duration((h_at - prev_at).total_seconds())
            prev_at = h_at
            from_d = levels_map.get(h.from_level, f"L{h.from_level}")
            to_d = levels_map.get(h.to_level, f"L{h.to_level}")
            eh_data.append([
                Paragraph(f"L{h.from_level} ({_safe(from_d)}) &rarr; L{h.to_level} ({_safe(to_d)})", small_style),
                spent,
                _safe(h.triggered_by),
                h_at.strftime("%Y-%m-%d %H:%M"),
                Paragraph(_safe(h.reason), small_style),
            ])
        eh_tbl = Table(eh_data, colWidths=[42 * mm, 26 * mm, 24 * mm, 28 * mm, 58 * mm], repeatRows=1)
        eh_tbl.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#3D312A")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#D8CCB9")),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ]))
        story.append(eh_tbl)
    else:
        story.append(Paragraph("No escalation transitions recorded.", small_style))

    # 5. Appeal Letter Draft
    story.append(Paragraph("5. Appeal Letter Draft (Citizen Fillable)", h2_style))
    total_age = _fmt_duration((now - created_utc).total_seconds())
    letter_html = (
        "To,<br/>"
        "The Appellate Public Grievance Authority / Ombudsman,<br/><br/>"
        f"<b>Subject:</b> Escalated Civic Grievance Appeal &mdash; Ticket <b>#{_safe(c.id)}</b> "
        f"({_safe(c.category)}, {_safe(c.ward)})<br/><br/>"
        "Respected Sir/Madam,<br/><br/>"
        f"I am filing this external appeal regarding civic complaint <b>#{_safe(c.id)}</b> "
        f"(Title: <i>{_safe(c.title)}</i>), originally submitted on <b>{created_utc.strftime('%d %b %Y')}</b> "
        f"at <b>{_safe(c.location)}</b> ({_safe(c.ward)}). Despite remaining open for <b>{total_age}</b> "
        f"and exhausting all internal municipal escalation levels (currently marked <b>Escalated Outside</b>), "
        "the grievance has not been satisfactorily resolved.<br/><br/>"
        "I kindly request your office to review the attached timeline and escalation audit log and direct "
        "the concerned department for urgent redressal.<br/><br/>"
        "Yours sincerely,<br/><br/>"
        "<b>Citizen Name:</b> ____________________________________________<br/>"
        "<b>Contact / Email:</b> _________________________________________<br/>"
        "<b>Address:</b> _________________________________________________<br/>"
        "<b>Date:</b> ______________________ &nbsp;&nbsp;&nbsp;&nbsp; <b>Signature:</b> ______________________"
    )
    letter_box = Table([[Paragraph(letter_html, body_style)]], colWidths=[178 * mm])
    letter_box.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#FAF6F0")),
        ("BOX", (0, 0), (-1, -1), 0.75, colors.HexColor("#C5B69F")),
        ("TOPPADDING", (0, 0), (-1, -1), 8),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ("RIGHTPADDING", (0, 0), (-1, -1), 10),
    ]))
    story.append(letter_box)

    # 6. Where to Appeal Next
    story.append(Paragraph("6. Aage Kahan Appeal Kar Sakte Hain (Where to Appeal Next)", h2_style))
    if redressal_rows:
        opt_data = [["Portal / Authority", "Jurisdiction", "Official URL", "Description"]]
        for opt in redressal_rows:
            opt_data.append([
                Paragraph(_safe(opt.title), small_style),
                Paragraph(_safe(opt.jurisdiction), small_style),
                Paragraph(_safe(opt.url), small_style),
                Paragraph(_safe(opt.description), small_style),
            ])
        opt_tbl = Table(opt_data, colWidths=[38 * mm, 28 * mm, 50 * mm, 62 * mm], repeatRows=1)
        opt_tbl.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#3D312A")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#D8CCB9")),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ]))
        story.append(opt_tbl)
    else:
        story.append(
            Paragraph(
                "No external redressal portals have been configured yet. "
                "A SuperAdmin can add verified appeal portals in Levels &amp; SLA Settings.",
                small_style,
            )
        )

    story.append(Spacer(1, 10))
    story.append(HRFlowable(width="100%", thickness=0.5, color=colors.HexColor("#D8CCB9")))
    story.append(Spacer(1, 4))
    story.append(
        Paragraph(
            "Ye automatic taiyar kiya gaya draft hai, legal salah nahi. | FixMyCity Civic Portal",
            small_style,
        )
    )

    doc.build(story)
    return buf.getvalue()
