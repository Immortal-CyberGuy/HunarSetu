"""Build the editable HunarSetu pitch and its selectable-text PDF.

Install python-pptx, Pillow and reportlab. Run python scripts/build_pitch.py.
Font fallback uses Liberation or DejaVu on Linux; PDF fonts are embedded.
"""
from pathlib import Path
from io import BytesIO
from math import cos, radians, sin
import os

from PIL import Image, ImageOps
from pptx import Presentation
from pptx.chart.data import CategoryChartData
from pptx.dml.color import RGBColor
from pptx.enum.chart import XL_CHART_TYPE, XL_DATA_LABEL_POSITION
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, MSO_AUTO_SIZE, PP_ALIGN
from pptx.util import Pt
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "release"
ART = ROOT / "web" / "assets" / "studio"
SOURCE = ("https://mospi.gov.in/uploads/publications_reports/"
          "publications_reports1778063953577_942565ce-f832-4fc4-aa99-90b0b2a5a6e1_ASUSE_2025_Full_Report.pdf")
LESSON = "https://hunarsetu-studio.vercel.app/?course=paper-dart"
W, H = 960, 540
PAPER, WHITE = "FAF8F2", "FFFFFF"
INK, QUIET, GREEN = "172F29", "435B53", "1F5043"
COPPER, RULE, MINT, SAND = "8F4328", "B9C9BD", "E6EFE7", "F4EADB"
# ASUSE Statement 2 reports its survey estimates in hundreds of establishments.
TRADE_HIRED = 39_887
TRADE_OWN_ACCOUNT = 202_268
TRADE_TOTAL = TRADE_HIRED + TRADE_OWN_ACCOUNT
SHARES = [TRADE_HIRED / TRADE_TOTAL, TRADE_OWN_ACCOUNT / TRADE_TOTAL]


def fonts():
    win = Path(os.environ.get("WINDIR", "C:/Windows")) / "Fonts"
    mac = Path("/System/Library/Fonts/Supplemental")
    lib = Path("/usr/share/fonts/truetype/liberation2")
    djv = Path("/usr/share/fonts/truetype/dejavu")
    families = [
        (win, "Segoe UI", "segoeui.ttf", "segoeuib.ttf", "Georgia", "georgiab.ttf"),
        (mac, "Arial", "Arial.ttf", "Arial Bold.ttf", "Georgia", "Georgia Bold.ttf"),
        (lib, "Liberation Sans", "LiberationSans-Regular.ttf", "LiberationSans-Bold.ttf",
         "Liberation Serif", "LiberationSerif-Bold.ttf"),
        (djv, "DejaVu Sans", "DejaVuSans.ttf", "DejaVuSans-Bold.ttf",
         "DejaVu Serif", "DejaVuSerif-Bold.ttf"),
    ]
    for folder, sans, regular, bold, serif, display in families:
        if all((folder / name).is_file() for name in (regular, bold, display)):
            for key, name in (("body", regular), ("bold", bold), ("title", display)):
                pdfmetrics.registerFont(TTFont(key, str(folder / name)))
            return {"body": sans, "bold": sans, "title": serif}
    raise RuntimeError("Install a supported font family (Segoe UI/Georgia, Liberation, or DejaVu).")


class Deck:
    """Coordinates are points, measured from the top left in both documents."""

    def __init__(self):
        OUT.mkdir(exist_ok=True)
        self.faces = fonts()
        self.ppt = Presentation()
        self.ppt.slide_width, self.ppt.slide_height = Pt(W), Pt(H)
        self.ppt.core_properties.title = "HunarSetu | Voice-first training for small shops"
        self.ppt.core_properties.subject = "Product, audience, dependencies and launch plan"
        self.ppt.core_properties.author = "Shubham Garg"
        self.pdf = Canvas(str(OUT / "HunarSetu-Pitch.pdf"), pagesize=(W, H), pageCompression=1)
        self.pdf.setTitle(self.ppt.core_properties.title)
        self.pdf.setAuthor("Shubham Garg")
        self.pdf.setSubject(self.ppt.core_properties.subject)
        self.slide = None

    def page(self, title, size=44):
        if self.slide is not None:
            self.pdf.showPage()
        self.slide = self.ppt.slides.add_slide(self.ppt.slide_layouts[5])
        bg = self.slide.background.fill
        bg.solid()
        bg.fore_color.rgb = RGBColor.from_string(PAPER)
        self.pdf.setFillColor(HexColor("#" + PAPER))
        self.pdf.rect(0, 0, W, H, stroke=0, fill=1)
        self.text(36, 23, W - 72, title, size, "title", center=True,
                  box=self.slide.shapes.title)

    def rect(self, x, y, w, h, color):
        box = self.slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Pt(x), Pt(y), Pt(w), Pt(h))
        box.fill.solid()
        box.fill.fore_color.rgb = RGBColor.from_string(color)
        box.line.fill.background()
        self.pdf.setFillColor(HexColor("#" + color))
        self.pdf.rect(x, H - y - h, w, h, fill=1, stroke=0)

    def text(self, x, y, w, value, size, style="body", color=INK, center=False,
             link=None, box=None, spacing=1.23):
        rows = []
        for paragraph in value.split("\n"):
            row = ""
            for word in paragraph.split():
                candidate = (row + " " + word).strip()
                if row and pdfmetrics.stringWidth(candidate, style, size) > w - 4:
                    rows.append(row)
                    row = word
                else:
                    row = candidate
            rows.append(row)
        leading = size * spacing
        height = len(rows) * leading + 3
        if y + height > H or x + w > W + .01:
            raise ValueError(f"Content outside slide: {value}")
        if box is None:
            box = self.slide.shapes.add_textbox(Pt(x), Pt(y), Pt(w), Pt(height))
        else:
            box.left, box.top, box.width, box.height = map(Pt, (x, y, w, height))
        tf = box.text_frame
        tf.clear()
        tf.word_wrap = False
        tf.auto_size = MSO_AUTO_SIZE.NONE
        tf.vertical_anchor = MSO_ANCHOR.TOP
        tf.margin_top = tf.margin_right = tf.margin_bottom = tf.margin_left = 0
        for index, line in enumerate(rows):
            para = tf.paragraphs[0] if not index else tf.add_paragraph()
            para.alignment = PP_ALIGN.CENTER if center else PP_ALIGN.LEFT
            para.space_before = para.space_after = Pt(0)
            para.line_spacing = Pt(leading)
            run = para.add_run()
            run.text = line
            run.font.name = self.faces[style]
            run.font.size = Pt(size)
            run.font.bold = style != "body"
            if link:
                run.hyperlink.address = link
                run.font.underline = True
            run.font.color.rgb = RGBColor.from_string(color)
            width = pdfmetrics.stringWidth(line, style, size)
            start = x + (w - width) / 2 if center else x
            baseline = H - y - size * .95 - index * leading
            self.pdf.setFillColor(HexColor("#" + color))
            self.pdf.setFont(style, size)
            self.pdf.drawString(start, baseline, line)
            if link:
                self.pdf.setStrokeColor(HexColor("#" + color))
                self.pdf.setLineWidth(.65)
                self.pdf.line(start, baseline - 2, start + width, baseline - 2)
                self.pdf.linkURL(link, (start, baseline - 3, start + width, baseline + size), thickness=0)
        return y + height

    def photo(self, name, alt, x, y, w, h, bg=MINT, contain=False):
        with Image.open(ART / name) as original:
            rgba = original.convert("RGBA")
            canvas = Image.new("RGBA", rgba.size, "#" + bg)
            canvas.alpha_composite(rgba)
        target = (round(w * 2), round(h * 2))
        if contain:
            image = ImageOps.pad(canvas.convert("RGB"), target, Image.Resampling.LANCZOS, color="#" + bg)
        else:
            image = ImageOps.fit(canvas.convert("RGB"), target, Image.Resampling.LANCZOS)
        buf = BytesIO()
        image.save(buf, format="JPEG", quality=88, optimize=True)
        buf.seek(0)
        shape = self.slide.shapes.add_picture(buf, Pt(x), Pt(y), Pt(w), Pt(h))
        shape._element.nvPicPr.cNvPr.set("descr", alt)
        buf.seek(0)
        self.pdf.drawImage(ImageReader(buf), x, H - y - h, w, h)

    def audience_chart(self, x, y, diameter):
        values = CategoryChartData()
        values.categories = ["Regularly hires a worker", "Own-account establishment"]
        values.add_series("Trade establishments, hundreds", (TRADE_HIRED, TRADE_OWN_ACCOUNT))
        frame = self.slide.shapes.add_chart(XL_CHART_TYPE.DOUGHNUT, Pt(x), Pt(y),
                                           Pt(diameter), Pt(diameter), values)
        frame._element.nvGraphicFramePr.cNvPr.set(
            "descr", "Of India's unincorporated trade establishments, 16.5% regularly hired workers; 83.5% were own-account.")
        chart = frame.chart
        chart.has_title = False
        chart.has_legend = False
        plot = chart.plots[0]
        # python-pptx currently exposes hole size only through OOXML.
        from pptx.oxml.xmlchemy import OxmlElement
        from pptx.oxml.ns import qn
        chart_props = OxmlElement("c:spPr")
        chart_props.append(OxmlElement("a:noFill"))
        outline = OxmlElement("a:ln")
        outline.append(OxmlElement("a:noFill"))
        chart_props.append(outline)
        chart._chartSpace.insert_element_before(chart_props, "c:txPr", "c:externalData", "c:printSettings", "c:extLst")
        for tag, val in (("firstSliceAng", "270"), ("holeSize", "55")):
            node = plot._element.find(qn("c:" + tag))
            if node is None:
                node = OxmlElement("c:" + tag)
                plot._element.append(node)
            node.set("val", val)
        plot.has_data_labels = True
        labels = plot.data_labels
        labels.position = XL_DATA_LABEL_POSITION.CENTER
        labels.show_percentage = True
        labels.show_value = False
        labels.show_category_name = False
        labels.show_legend_key = False
        labels.number_format = "0.0%"
        labels.font.name = self.faces["bold"]
        labels.font.bold = True
        labels.font.size = Pt(16)
        labels.font.color.rgb = RGBColor.from_string(WHITE)
        cx, cy, r = x + diameter/2, H - y - diameter/2, diameter*.46
        angle = 180
        for i, (fraction, color) in enumerate(zip(SHARES, (COPPER, GREEN))):
            pt = plot.series[0].points[i]
            pt.format.fill.solid()
            pt.format.fill.fore_color.rgb = RGBColor.from_string(color)
            pt.format.line.color.rgb = RGBColor.from_string(PAPER)
            extent = fraction * 360
            self.pdf.setFillColor(HexColor("#" + color))
            self.pdf.setStrokeColor(HexColor("#" + PAPER))
            self.pdf.setLineWidth(2)
            self.pdf.wedge(cx-r, cy-r, cx+r, cy+r, angle-extent, extent, fill=1, stroke=1)
            mid = radians(angle-extent/2)
            self.pdf.setFillColor(HexColor("#" + WHITE))
            self.pdf.setFont("bold", 16)
            self.pdf.drawCentredString(cx + r*.775*cos(mid), cy + r*.775*sin(mid)-5,
                                      f"{fraction:.1%}")
            angle -= extent
        self.pdf.setFillColor(HexColor("#" + PAPER))
        self.pdf.circle(cx, cy, r*.55, fill=1, stroke=0)

    def finish(self):
        self.pdf.showPage()
        self.pdf.save()
        self.ppt.save(OUT / "HunarSetu-Pitch.pptx")


def build():
    d = Deck()
    d.page("HunarSetu", size=59)
    d.text(75, 109, 810, "Voice-first training for small shops", 25, center=True)
    d.rect(54, 179, 852, 292, MINT)
    d.photo("atelier-paper-dart-6.webp", "The completed A4 paper plane in the six-step lesson.",
            491, 179, 415, 292, bg=MINT, contain=True)
    d.text(91, 223, 380, "Teach a teammate while they work.", 32, "bold", GREEN)
    d.text(92, 327, 355, "Record a routine task. Turn it into steps a new worker can repeat, question and resume.",
           20)
    d.text(55, 489, 850, "Shubham Garg", 16, color=QUIET, center=True)

    d.page("The problem")
    d.photo("packing-counter.webp", "A shop owner shows a helper how to wrap a garment at the counter.",
            52, 120, 389, 349)
    d.text(482, 129, 414, "At the packing counter", 26, "bold", GREEN)
    d.text(482, 180, 406, "An owner shows a new helper how to pack an order. Both hands are busy. A customer interrupts the demonstration.",
           22)
    d.rect(482, 320, 406, 1.4, RULE)
    d.text(482, 341, 406, "On return, the helper remembers the instruction but has to check which step they finished. The owner may have to show the task again.",
           20, color=QUIET)

    d.page("The solution")
    d.text(70, 94, 820,
           "An owner records one explanation and reviews the steps. The worker can ask for the next instruction, a repeat or a camera check.",
           19, center=True)
    d.text(54, 165, 590, "How to fold a paper plane", 23, "bold", GREEN)
    d.text(708, 172, 200, "Try the six-step lesson", 15, "bold", COPPER, link=LESSON)
    cards = [
        ("atelier-paper-dart-1.webp", "Upright A4 sheet with its central crease.", "1   Make the centre crease"),
        ("atelier-paper-dart-2.webp", "Both top corners folded to the centre line.", "2   Fold the top corners in"),
        ("atelier-paper-dart-3.webp", "Second folds narrow the dart's nose.", "3   Narrow the nose"),
    ]
    for index, (image, desc, caption) in enumerate(cards):
        x = 54 + 292 * index
        d.photo(image, desc, x, 213, 266, 137, contain=True)
        d.text(x, 362, 266, caption, 17, "bold")
    d.rect(54, 410, 850, 93, SAND)
    d.text(74, 424, 179, "“Where was I?”", 20, "bold", COPPER)
    d.text(277, 422, 610,
           "After step 2 is marked complete and step 3 plays, the coach can report both. The learner checks the folds before continuing.", 18)

    d.page("The first users")
    d.text(55, 92, 850,
           "Start with garment-shop owners training a new helper to fold, pack and check orders.",
           21, center=True)
    d.audience_chart(46, 176, 287)
    d.text(104, 289, 171, "2.42 crore", 23, "bold", center=True)
    d.text(105, 322, 170, "total", 15, color=QUIET, center=True)
    d.text(364, 158, 541, "India’s unincorporated trade establishments", 23, "bold", GREEN)
    d.text(364, 224, 538, "16.5% regularly hired a worker", 23, "bold", COPPER)
    d.text(364, 259, 523, "About 39.9 lakh establishments had at least one regularly hired worker in 2025.",
           18, color=QUIET)
    d.text(364, 333, 535, "83.5% were own-account establishments", 21, "bold", GREEN)
    d.text(364, 365, 522, "About 2.02 crore operated without a regularly hired worker.",
           18, color=QUIET)
    d.rect(364, 421, 530, 1.1, RULE)
    d.text(364, 431, 535, "These national estimates cover all trade. The reachable garment-shop segment will be measured in the pilot.",
           16, color=QUIET)
    d.text(364, 488, 530, "Source: MoSPI, ASUSE 2025, Statement 2", 14, "bold", COPPER, link=SOURCE)

    d.page("What it depends on")
    d.text(60, 96, 840, "When a service is unavailable or becomes expensive, the worker still has a way to continue.",
           19, center=True)
    d.rect(51, 164, 858, 43, GREEN)
    d.text(67, 174, 368, "Dependency and purpose", 18, "bold", WHITE)
    d.text(470, 174, 417, "Fallback", 18, "bold", WHITE)
    dependencies = [
        ("Browser and speech models",
         "The recorder drafts steps. Browser storage holds lessons and progress.",
         "Review and type captions if transcription is unavailable. Transfer recorded lessons with a file."),
        ("Google Gemini and Gemini Live",
         "Power spoken replies, translation and camera feedback.",
         "Limit live use as costs rise. Read saved steps and mark progress with buttons during an outage."),
        ("YouTube and Gemini",
         "Turn an accessible tutorial into steps with source timestamps when available.",
         "Paste English instructions or upload captions to create a lesson without video analysis."),
    ]
    for i, (label, purpose, fallback) in enumerate(dependencies):
        y = 222 + 97 * i
        d.text(67, y, 380, label, 19, "bold", GREEN)
        d.text(67, y+29, 364, purpose, 16, color=QUIET)
        d.text(470, y+2, 415, fallback, 18)
        if i < len(dependencies)-1:
            d.rect(51, y+82, 858, 1.1, RULE)

    d.page("Launch plan")
    d.text(60, 96, 840, "Begin in one garment market and grow through owners who use the lessons again.",
           20, center=True)
    stages = [
        ("Recruit", "Visit five shops. Ask each owner to record one task they regularly show new helpers."),
        ("Test on shift", "Invite two helpers per shop. Observe where each restarts after a planned interruption."),
        ("Grow by referral", "Ask returning owners for introductions. Bring the findings to their local traders’ association."),
    ]
    for i, (label, detail) in enumerate(stages):
        x = 54 + 294 * i
        d.rect(x, 174, 258, 3, COPPER if i == 0 else RULE)
        d.text(x, 194, 261, label, 24, "bold", GREEN)
        d.text(x, 240, 259, detail, 18, color=QUIET)
    d.rect(54, 357, 850, 142, MINT)
    d.text(75, 372, 808, "Pilot targets before expansion", 18, "bold", GREEN)
    d.text(75, 405, 145, "8 of 10", 32, "bold", COPPER)
    d.text(75, 454, 338, "helpers restart at the correct step.", 17)
    d.text(483, 405, 146, "3 of 5", 32, "bold", COPPER)
    d.text(483, 454, 389, "owners record a second lesson.", 17)
    d.finish()


if __name__ == "__main__":
    build()
