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
          "publications_reports1778063953577_942565ce-f832-4fc4-aa99-90b0b2a5a6e1_ASUSE_2025_Full_Report.pdf#page=44")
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

    def fold_diagram(self, x, y, w, h, stage):
        """Draw the same overhead fold geometry in native PowerPoint shapes and in the PDF."""
        self.rect(x, y, w, h, MINT)
        cx, top = x + w / 2, y + (h - 116) / 2
        edge, crease = "45675A", "608173"

        def polygon(points, color, description):
            path = self.slide.shapes.build_freeform(*points[0], scale=Pt(1))
            path.add_line_segments(points[1:], close=True)
            shape = path.convert_to_shape(Pt(cx), Pt(top))
            shape._element.nvSpPr.cNvPr.set("descr", description)
            shape.fill.solid()
            shape.fill.fore_color.rgb = RGBColor.from_string(color)
            shape.line.color.rgb = RGBColor.from_string(edge)
            shape.line.width = Pt(1.5)
            outline = self.pdf.beginPath()
            outline.moveTo(cx + points[0][0], H - top - points[0][1])
            for px, py in points[1:]:
                outline.lineTo(cx + px, H - top - py)
            outline.close()
            self.pdf.setFillColor(HexColor("#" + color))
            self.pdf.setStrokeColor(HexColor("#" + edge))
            self.pdf.setLineWidth(1.5)
            self.pdf.drawPath(outline, stroke=1, fill=1)

        shoulder = (0, 41, 99)[stage - 1]
        outline = [(-41, 0), (41, 0)] if stage == 1 else [(-41, shoulder), (0, 0), (41, shoulder)]
        polygon(outline + [(41, 116), (-41, 116)], WHITE, "Overhead outline of the paper")
        if stage > 1:
            meeting = 41 if stage == 2 else 58
            polygon([(0, 0), (-41, shoulder), (0, meeting)], "CCDCD2", "Left flap folded to the centre")
            polygon([(0, 0), (41, shoulder), (0, meeting)], "E1EBE1", "Right flap folded to the centre")
        else:
            meeting = 0
        for dash in range(meeting + 3, 114, 9):
            self.rect(cx - 0.8, top + dash, 1.6, min(5, 115 - dash), crease)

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
    d.text(75, 107, 810, "Voice-first training for small shops", 25, center=True)
    d.rect(54, 172, 852, 306, MINT)
    d.photo("atelier-paper-dart-6.webp", "Paper plane made in the six-step practice lesson.",
            490, 172, 416, 306, bg=MINT, contain=True)
    d.text(91, 207, 370, "Teach it once.", 36, "bold", GREEN)
    d.text(93, 281, 350,
           "An owner records a routine task. A new worker practises it step by step, in their own language.",
           23)
    d.text(55, 489, 850, "Shubham Garg", 16, color=QUIET, center=True)

    d.page("The Problem")
    d.photo("packing-counter.webp", "A garment-shop owner demonstrates packing at the counter.",
            52, 118, 389, 362)
    d.text(482, 128, 422, "A customer interrupts a packing lesson.", 28, "bold", GREEN)
    d.text(482, 232, 407, "The owner has shown a new helper how to fold a shirt and wrap the order. Both have their hands full.", 20)
    d.rect(482, 345, 406, 1.4, RULE)
    d.text(482, 369, 409, "When they return, the helper remembers hearing the next instruction. Which step did they finish? The owner may have to demonstrate it again.", 19, color=QUIET)

    d.page("The Solution")
    d.text(61, 94, 838, "The owner records a task or imports a tutorial, reviews the steps and shares the lesson. The worker can practise hands-free.", 19, center=True)
    d.text(54, 170, 570, "How to fold a paper plane", 23, "bold", GREEN)
    d.text(707, 176, 200, "Try the six-step lesson", 15, "bold", COPPER, link=LESSON)
    folds = ["1   Make the centre crease", "2   Fold in the top corners", "3   Narrow the nose"]
    for index, caption in enumerate(folds):
        x = 54 + 292 * index
        d.fold_diagram(x, 212, 266, 133, index + 1)
        d.text(x, 356, 268, caption, 17, "bold")
    d.rect(54, 408, 852, 95, SAND)
    d.text(74, 425, 157, "At fold two", 20, "bold", COPPER)
    d.text(242, 422, 638, "The learner shows the fold and asks where the corners should meet. The coach points them to the centre crease. The learner checks the paper and marks the step done.", 17)

    d.page("What Makes HunarSetu Different", size=40)
    d.text(60, 96, 840, "After an interruption, the coach remembers what the worker confirmed.", 21, center=True)
    d.rect(54, 157, 852, 161, GREEN)
    d.text(84, 180, 790, "When the learner asks “Where was I?”", 17, color=WHITE)
    d.text(84, 221, 790, "“You marked step two complete.\nStep three was the last instruction played.”", 27, "bold", WHITE)
    d.text(60, 357, 399, "Ask in your own language", 22, "bold", GREEN)
    d.text(60, 399, 393, "Ask for the same step in Hindi and hear the explanation while both hands stay on the task.", 18)
    d.rect(482, 359, 1.3, 114, RULE)
    d.text(512, 357, 388, "Show what is hard to describe", 22, "bold", GREEN)
    d.text(512, 399, 386, "In live coaching, point the camera at a fold and ask where the edges should line up.", 18)

    d.page("Who Uses It First")
    d.text(62, 96, 836, "Start at the packing counter of a garment shop that regularly trains new helpers.", 20, center=True)
    d.rect(54, 169, 414, 242, MINT)
    d.rect(486, 169, 420, 242, SAND)
    d.text(79, 194, 364, "The shop owner", 27, "bold", GREEN)
    d.text(79, 255, 354, "Records how the shop wants an order packed, reviews each step and shares the lesson with the next helper.", 21)
    d.text(511, 194, 365, "The new helper", 27, "bold", COPPER)
    d.text(511, 255, 351, "Works through the lesson at the counter, asks to see or hear a step again, and picks up after serving a customer.", 21)
    d.text(60, 450, 840, "First routines: fold a garment, wrap an order and check its contents before handover.", 19, "bold", GREEN, center=True)

    d.page("Market Opportunity")
    d.text(57, 96, 846, "How many Indian trade businesses regularly hire a worker?", 21, center=True)
    d.audience_chart(48, 147, 309)
    d.text(106, 273, 193, "2.42 crore", 24, "bold", center=True)
    d.text(106, 308, 193, "establishments", 15, color=QUIET, center=True)
    d.text(388, 149, 512, "39.9 lakh", 41, "bold", COPPER)
    d.text(390, 211, 505, "About 16.5% of India’s unincorporated trade establishments regularly hired a worker in 2025.", 20)
    d.text(390, 301, 505, "The other 83.5% were own-account establishments, operating without a regularly hired worker.", 18, color=QUIET)
    d.rect(390, 378, 505, 1.4, RULE)
    d.text(390, 398, 505, "The survey covers all trade. The pilot will size our first segment: garment shops in one market that train helpers.", 17)
    d.text(62, 485, 836, "Source: Ministry of Statistics and Programme Implementation, ASUSE 2025, Statement 2", 14, "bold", COPPER, center=True, link=SOURCE)

    d.page("Tech Stack & Reliability")
    d.rect(51, 114, 858, 43, GREEN)
    d.text(67, 124, 374, "Technology and role", 18, "bold", WHITE)
    d.text(475, 124, 413, "If cost or availability changes", 18, "bold", WHITE)
    dependencies = [
        ("Gemini and Gemini Live",
         "Speech, translation and live camera feedback.",
         "Limit live sessions as costs rise. Workers can read saved steps and mark progress by hand."),
        ("YouTube and Gemini",
         "Turn a supported video into a lesson with source timestamps when available.",
         "If video analysis fails, paste English instructions or upload captions to build the steps."),
        ("Browser recording and storage",
         "Capture a demonstration and keep lessons and progress on the device.",
         "Type captions if transcription fails. Export a recorded lesson to move it to another device."),
    ]
    for i, (name, role, fallback) in enumerate(dependencies):
        y = 174 + 99 * i
        d.text(67, y, 372, name, 19, "bold", GREEN)
        d.text(67, y + 31, 373, role, 17)
        d.text(475, y + 6, 411, fallback, 17)
        if i < len(dependencies) - 1:
            d.rect(51, y + 84, 858, 1.2, RULE)
    d.text(55, 479, 850, "Deployment: hosted on Vercel. Docker Compose starts the app without API keys.", 16, "bold", GREEN, center=True)

    d.page("Proposed Business Model")
    d.rect(54, 133, 353, 317, GREEN)
    d.text(79, 161, 300, "Who pays?", 19, color=WHITE)
    d.text(79, 208, 299, "One monthly plan per shop", 33, "bold", WHITE)
    d.text(79, 340, 293, "The owner pays. Each new helper can use the same lessons.", 19, color=WHITE)
    d.text(443, 144, 451, "What the subscription covers", 23, "bold", GREEN)
    d.text(443, 192, 448, "A reusable lesson library plus an allowance for live AI coaching. The allowance links the plan to the cost of voice and camera sessions.", 19)
    d.rect(443, 317, 448, 1.2, RULE)
    d.text(443, 339, 448, "How we would test the price", 23, "bold", GREEN)
    d.text(443, 389, 449, "At the end of the pilot, offer owners who reused a lesson a paid trial. Record who accepts and how much live coaching they used.", 19)

    d.page("Go-to-Market & Growth")
    d.text(58, 99, 844, "Recruit in one garment market, where owners can introduce us to nearby shops.", 21, center=True)
    stages = [
        ("Recruit five shops", "Visit owners at the counter. Ask each to choose one task they repeatedly teach and help them record it."),
        ("Test on shift", "Invite two helpers per shop. Pause the task once, then observe where each helper resumes."),
        ("Grow by referral", "Ask owners who use the lesson again to introduce a neighbouring shop. Share the pilot findings with the local traders’ association."),
    ]
    for i, (label, description) in enumerate(stages):
        x = 54 + 292 * i
        d.rect(x, 179, 268, 3, COPPER if i == 0 else GREEN)
        d.text(x, 208, 267, label, 22, "bold", GREEN)
        d.text(x, 263, 259, description, 18)
    d.rect(54, 423, 852, 68, MINT)
    d.text(72, 442, 816, "Keep onboarding simple: one owner, one real task, two first-time learners.", 19, "bold", GREEN, center=True)

    d.page("How We’ll Know It Works")
    d.text(56, 94, 848, "Pilot targets for the first five shops and ten helpers", 20, center=True)
    metrics = [
        (54, MINT, GREEN, "8 of 10", "helpers resume at the correct step",
         "After the planned pause, compare the helper’s first action with the next unfinished step."),
        (487, SAND, COPPER, "3 of 5", "owners record a second lesson",
         "Count owners who choose a different shop task and record another lesson during the pilot."),
    ]
    for x, fill, accent, value, goal, measure in metrics:
        d.rect(x, 158, 419, 292, fill)
        d.text(x + 25, 178, 369, value, 50, "bold", accent)
        d.text(x + 25, 260, 367, goal, 23, "bold")
        d.text(x + 25, 345, 361, measure, 18)
    d.text(57, 478, 846, "Use both results to decide whether to recruit the next group of shops.", 17, color=QUIET, center=True)
    d.finish()


if __name__ == "__main__":
    build()
