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
from pptx.enum.shapes import MSO_SHAPE, MSO_CONNECTOR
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
PAPER, WHITE = "FAF7EE", "FFFFFF"
INK, QUIET, GREEN = "232E2E", "4C5B56", "173D3D"
COPPER, RULE, MINT, SAND = "964724", "C9CBB9", "E8EEDD", "EFE0CC"
LIME = "D6E9AF"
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
        self.line(47, 18, 455, 18, RULE, .75)
        self.icon("voice", 472, 9, 16, COPPER)
        self.line(505, 18, 913, 18, RULE, .75)
        self.text(36, 32, W - 72, title, size, "title", center=True,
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

    def photo(self, name, alt, x, y, w, h, bg=MINT, contain=False, crop=None):
        with Image.open(ART / name) as original:
            rgba = original.convert("RGBA")
            if crop:
                iw, ih = rgba.size
                a, b, c, e = crop
                rgba = rgba.crop((round(iw*a), round(ih*b), round(iw*c), round(ih*e)))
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

    def line(self, x1, y1, x2, y2, color, weight=1):
        connector = self.slide.shapes.add_connector(MSO_CONNECTOR.STRAIGHT,
            Pt(x1), Pt(y1), Pt(x2), Pt(y2))
        connector.line.color.rgb = RGBColor.from_string(color)
        connector.line.width = Pt(weight)
        self.pdf.setStrokeColor(HexColor("#" + color))
        self.pdf.setLineWidth(weight)
        self.pdf.line(x1, H - y1, x2, H - y2)

    def dot(self, x, y, radius, fill, outline=None, weight=1):
        box = self.slide.shapes.add_shape(MSO_SHAPE.OVAL, Pt(x-radius), Pt(y-radius),
                                          Pt(radius*2), Pt(radius*2))
        box.fill.solid()
        box.fill.fore_color.rgb = RGBColor.from_string(fill)
        if outline:
            box.line.color.rgb = RGBColor.from_string(outline)
            box.line.width = Pt(weight)
        else:
            box.line.fill.background()
        self.pdf.setFillColor(HexColor("#" + fill))
        self.pdf.setStrokeColor(HexColor("#" + (outline or fill)))
        self.pdf.setLineWidth(weight)
        self.pdf.circle(x, H-y, radius, stroke=int(bool(outline)), fill=1)

    def icon(self, kind, x, y, size=22, color=GREEN):
        # Optical symbols share a simple 24-point line grid.
        strokes = {
            "voice": [[(3,10),(3,14)],[(7,6),(7,18)],[(12,2),(12,22)],[(17,7),(17,17)],[(21,10),(21,14)]],
            "camera": [[(2,8),(7,8),(9,5),(15,5),(17,8),(22,8),(22,20),(2,20),(2,8)],
                       [(9,12),(12,10),(15,12),(15,15),(12,17),(9,15),(9,12)]],
            "video": [[(3,4),(21,4),(21,20),(3,20),(3,4)],[(10,8),(16,12),(10,16),(10,8)]],
            "store": [[(2,10),(5,4),(19,4),(22,10),(2,10)],[(4,11),(4,21),(20,21),(20,11)],[(9,21),(9,14),(15,14),(15,21)]],
            "page": [[(5,3),(15,3),(20,8),(20,21),(5,21),(5,3)],[(15,3),(15,8),(20,8)],[(8,12),(16,12)],[(8,16),(15,16)]],
            "next": [[(3,12),(21,12)],[(15,6),(21,12),(15,18)]],
            "check": [[(4,12),(9,17),(20,6)]],
        }
        for stroke in strokes[kind]:
            for a, b in zip(stroke, stroke[1:]):
                self.line(x+a[0]*size/24, y+a[1]*size/24,
                          x+b[0]*size/24, y+b[1]*size/24, color, size*.075)

    def eyebrow(self, x, y, w, label, color=COPPER):
        return self.text(x, y, w, label.upper(), 13, "bold", color)

    def screen(self, name, alt, x, y, w, h, section=(0, 0, 1, 1)):
        """Place a real, cropped in-product capture with a native background frame."""
        self.rect(x+5, y+6, w, h, "D3D6C5")
        self.rect(x-1, y-1, w+2, h+2, GREEN)
        self.photo(ROOT / "evidence" / name, alt, x, y, w, h, crop=section)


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
    d.text(56, 108, 848, "Voice-first training for small shops", 25, center=True)
    d.rect(45, 169, 870, 309, GREEN)
    d.icon("voice", 71, 197, 30, LIME)
    d.text(72, 250, 340, "Teach it once.", 36, "title", WHITE)
    d.text(74, 315, 325, "An owner records a routine task. A new worker practises it step by step, in their own language.", 21, color=WHITE)
    d.screen("learner-home.png", "HunarSetu home screen showing the owner training a shop helper.",
             440, 214, 446, 216, (0, 0, 1, .69))
    d.text(56, 493, 848, "Shubham Garg", 15, color=QUIET, center=True)

    d.page("The Problem")
    d.rect(51, 119, 396, 360, SAND)
    d.photo("packing-counter.webp", "An owner and a new helper folding garments at the shop counter.",
            45, 111, 396, 360)
    d.eyebrow(479, 129, 417, "At a garment counter")
    d.text(478, 169, 425, "A customer interrupts a packing lesson.", 31, "title", GREEN)
    d.text(480, 279, 410, "The owner has shown a new helper how to fold a shirt and wrap an order. Both have their hands full.", 19)
    d.line(480, 368, 907, 368, RULE)
    d.text(480, 391, 415, "Back at the counter, the helper remembers hearing the next instruction. Which step did they finish? The owner may have to show it again.", 18, color=QUIET)

    d.page("The Solution")
    d.text(58, 102, 844, "Record a task or import a tutorial. Review the steps, share the lesson and let the worker practise hands-free.", 19, center=True)
    d.eyebrow(51, 168, 530, "How to fold a paper plane")
    d.text(694, 162, 220, "Try the six-step lesson", 15, "bold", COPPER, link=LESSON)
    d.rect(47, 203, 866, 166, MINT)
    labels = ["Make the centre crease", "Fold in the top corners", "Narrow the nose"]
    for i, label in enumerate(labels):
        x = 54 + i * 291
        d.fold_diagram(x+8, 211, 252, 127, i+1)
        d.text(x+4, 341, 263, label, 16, "bold", GREEN, center=True)
        if i != 2:
            d.icon("next", x+261, 269, 21, COPPER)
    examples = [
        ("camera", "Fold a paper plane", "Show the fold to the live camera and ask where the corners should meet."),
        ("video", "Tie a necktie", "Import a YouTube tutorial, review the steps and save it to your lessons."),
        ("voice", "Prerecorded Talim", "Replay the colour and knot-count calls in a sample carpet-weaving lesson."),
    ]
    for i, (symbol, heading, explanation) in enumerate(examples):
        x = 51 + i * 290
        d.line(x, 397, x + 269, 397, RULE)
        d.icon(symbol, x, 415, 22, COPPER)
        d.text(x + 32, 413, 239, heading, 19, "bold", GREEN)
        d.text(x, 452, 268, explanation, 16)

    d.page("What Makes HunarSetu Different", size=40)
    d.text(56, 103, 848, "The coach remembers the last step a worker confirmed.", 22, center=True)
    d.rect(46, 159, 868, 168, GREEN)
    d.icon("voice", 72, 187, 29, LIME)
    d.eyebrow(123, 190, 749, "When the learner asks “Where was I?”", LIME)
    d.text(122, 232, 751, "“You marked step two complete.\nStep three was the last instruction played.”", 25, "title", WHITE)
    d.icon("voice", 51, 370, 23)
    d.text(88, 366, 361, "Ask in your own language", 20, "bold", GREEN)
    d.text(88, 409, 351, "Hear the current step explained in Hindi while both hands stay on the task.", 18)
    d.line(474, 359, 474, 473, RULE)
    d.icon("camera", 505, 370, 23)
    d.text(541, 366, 370, "Show the coach your work", 20, "bold", GREEN)
    d.text(541, 409, 354, "Point the live camera at a fold and ask where the edges should line up.", 18)

    d.page("Who Uses It First")
    d.text(50, 101, 860, "Garment shops that regularly train new helpers at the packing counter.", 20, center=True)
    d.line(52, 190, 341, 190, COPPER, 1.5)
    d.eyebrow(52, 211, 270, "Creates the lesson")
    d.text(51, 252, 275, "The shop owner", 25, "title", GREEN)
    d.text(53, 306, 267, "Records how an order should be packed, reviews the steps and shares the lesson with each new helper.", 19)
    d.screen("studio-mobile.png", "Mobile practice screen for the paper-dart lesson.",
             401, 160, 156, 323, (0, 0, 1, .96))
    d.line(619, 190, 909, 190, COPPER, 1.5)
    d.eyebrow(619, 211, 272, "Practises on shift")
    d.text(618, 252, 285, "The new helper", 25, "title", GREEN)
    d.text(620, 306, 271, "Works through the steps, asks for a repeat and picks up where they left off after serving a customer.", 19)
    d.text(45, 503, 870, "First routines include folding a garment, wrapping an order and checking its contents.", 15, color=QUIET, center=True)

    d.page("Market Opportunity")
    d.text(51, 101, 858, "How many Indian trade businesses regularly hire a worker?", 20, center=True)
    d.audience_chart(63, 148, 294)
    d.text(125, 269, 170, "2.42 crore", 23, "bold", GREEN, center=True)
    d.text(124, 302, 172, "establishments", 14, color=QUIET, center=True)
    d.line(399, 166, 399, 447, RULE)
    d.text(440, 158, 440, "39.9 lakh", 49, "title", COPPER)
    d.text(444, 235, 443, "About 16.5% of India’s unincorporated trade establishments regularly hired a worker in 2025.", 20)
    d.text(444, 326, 448, "The other 83.5% operated without a regularly hired worker.", 17, color=QUIET)
    d.line(444, 388, 900, 388, RULE)
    d.text(444, 407, 451, "The survey covers all trade. The pilot will size the garment-shop segment in one market.", 16, color=QUIET)
    d.text(52, 485, 856, "Source: Ministry of Statistics and Programme Implementation, ASUSE 2025, Statement 2", 14, "bold", COPPER, center=True, link=SOURCE)

    d.page("Tech Stack & Reliability")
    d.rect(47, 116, 866, 42, GREEN)
    d.eyebrow(66, 129, 238, "Service", WHITE)
    d.eyebrow(331, 129, 253, "What it enables", WHITE)
    d.eyebrow(614, 129, 271, "If cost or access changes", WHITE)
    services = [
        ("voice", "Gemini and\nGemini Live", "Spoken replies, translation and live camera feedback.", "Limit live sessions as costs rise. Read saved steps and mark progress by hand."),
        ("video", "YouTube\nand Gemini", "Tutorials become lessons, with source timestamps when available.", "Paste English instructions or upload captions if video analysis fails."),
        ("page", "Browser recording\nand storage", "Record a demonstration and keep lessons and progress on the device.", "Type missing captions. Export a recorded lesson to move it to another device."),
    ]
    for i, (icon, name, role, fallback) in enumerate(services):
        y = 164 + i * 97
        if i == 1:
            d.rect(47, y, 866, 97, MINT)
        d.icon(icon, 66, y + 26, 24)
        d.text(104, y + 18, 213, name, 19, "bold", GREEN)
        d.text(331, y + 12, 254, role, 17)
        d.text(614, y + 12, 273, fallback, 17)
        d.line(47, y+97, 913, y+97, RULE)
    d.text(48, 483, 864, "Hosted on Vercel. Docker Compose starts the app without API keys.", 16, "bold", GREEN, center=True)

    d.page("Proposed Business Model")
    d.rect(53, 134, 352, 339, SAND)
    d.rect(46, 127, 352, 339, GREEN)
    d.icon("store", 73, 154, 31, LIME)
    d.eyebrow(74, 213, 296, "The shop owner pays", LIME)
    d.text(72, 248, 294, "One monthly\nplan per shop", 30, "title", WHITE)
    d.line(75, 362, 368, 362, "718F7E")
    d.text(75, 385, 290, "Every new helper can use the same lessons.", 18, color=WHITE)
    d.eyebrow(446, 141, 432, "What the plan includes")
    d.text(444, 175, 460, "Reusable lessons and live coaching", 24, "title", GREEN)
    d.text(446, 247, 451, "An allowance for voice and camera sessions links usage to the cost of providing live help.", 18)
    d.line(446, 323, 907, 323, RULE)
    d.eyebrow(446, 346, 432, "How we would test the price")
    d.text(444, 379, 457, "Offer a paid pilot extension", 23, "title", GREEN)
    d.text(446, 427, 451, "Ask owners who reused a lesson. Track who accepts and how much live coaching they use.", 18)

    d.page("Go-to-Market & Growth")
    d.text(54, 103, 852, "Start in one garment market and grow through the owners who use HunarSetu again.", 20, center=True)
    stages = [
        ("store", "Recruit five shops", "Visit owners at the counter. Help each record one task they repeatedly teach."),
        ("voice", "Test on shift", "Invite two helpers per shop. Pause the task once and observe where each helper resumes."),
        ("next", "Grow by referral", "Ask returning owners to introduce a neighbour. Bring the findings to their traders’ association."),
    ]
    d.line(78, 214, 678, 214, RULE, 2)
    for i, (kind, label, description) in enumerate(stages):
        x = 50 + 295*i
        d.dot(x+28, 214, 27, GREEN if i < 2 else COPPER)
        d.icon(kind, x+14, 200, 28, WHITE)
        d.text(x, 270, 273, label, 22, "title", GREEN)
        d.text(x+2, 321, 257, description, 18)
    d.rect(46, 445, 868, 54, MINT)
    d.text(62, 461, 836, "One owner records one real task for two first-time learners.", 17, "bold", GREEN, center=True)

    d.page("How We’ll Know It Works")
    d.text(50, 103, 860, "Pilot targets for the first five shops and ten helpers.", 20, center=True)
    d.line(479, 168, 479, 446, RULE)
    goals = [
        (55, "Worker recovery", "8 of 10", 8, 10, "helpers resume at the correct step", "After a planned pause, compare the helper’s first action with the next unfinished step.", GREEN),
        (518, "Owner adoption", "3 of 5", 3, 5, "owners record a second lesson", "Count owners who choose another shop task and record it during the pilot.", COPPER),
    ]
    for x, small, value, target, total, label, measure, accent in goals:
        d.eyebrow(x, 176, 380, small, accent)
        d.text(x-2, 210, 390, value, 48, "title", accent)
        for j in range(total):
            d.dot(x+7+23*j, 291, 6, accent if j < target else PAPER, accent, 1.3)
        d.text(x, 321, 375, label, 22, "bold")
        d.text(x, 395, 374, measure, 17, color=QUIET)
    d.rect(46, 474, 868, 36, GREEN)
    d.text(56, 481, 848, "Use both results to decide whether to recruit the next group of shops.", 15, "bold", WHITE, center=True)
    d.finish()


if __name__ == "__main__":
    build()
