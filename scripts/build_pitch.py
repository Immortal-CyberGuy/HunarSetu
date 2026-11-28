"""Create the selectable-text submission PDF from actual evidence and the pilot plan."""
import json
import os
from pathlib import Path

from reportlab.lib.colors import HexColor
from reportlab.lib.utils import simpleSplit
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas

ROOT = Path(__file__).resolve().parents[1]
RELEASE = ROOT / "release"
W, H = 960, 540
INK, GREEN, PAPER, LIGHT, MUTED = "#192E28", "#29624B", "#FAF9F3", "#E4EDE5", "#42554E"

def generate():
    RELEASE.mkdir(exist_ok=True)
    dest = RELEASE / "Talim-Saathi-Pitch.pdf"
    c = Canvas(str(dest), pagesize=(W,H))
    c.setTitle("Talim Saathi — Voice-guided carpet weaving practice")
    c.setAuthor("CodeBlooded")
    c.setSubject("Scaler × Wispr Flow · India Runs on Voice · Inclusive education")
    reg,bold,title = "Helvetica","Helvetica-Bold","Times-Bold"
    fonts=Path(os.environ.get("WINDIR","/nonexistent"))/"Fonts"
    for nm, filename in [("TSBody","segoeui.ttf"),("TSBold","segoeuib.ttf"),("TSTitle","georgiab.ttf")]:
        if (fonts/filename).exists():
            pdfmetrics.registerFont(TTFont(nm,str(fonts/filename)))
            if nm=="TSBody":reg=nm
            elif nm=="TSBold":bold=nm
            else:title=nm
    page=0
    def label(x,y,text,color=MUTED):
        c.setFillColor(HexColor(color));c.setFont(bold,12);c.drawString(x,y,text)
    def para(x,y,text,width=840,size=19,line=27,font=None,color=INK):
        c.setFillColor(HexColor(color));c.setFont(font or reg,size)
        lines=simpleSplit(text,font or reg,size,width)
        for ln in lines:
            c.drawString(x,y,ln);y-=line
        return y
    def head(section,heading):
        nonlocal page
        page+=1
        c.setFillColor(HexColor(PAPER));c.rect(0,0,W,H,fill=1,stroke=0)
        label(46,498,"TALIM SAATHI   /   "+section.upper(),GREEN)
        para(45,425,heading,873,34,41,title)
        c.setStrokeColor(HexColor("#BCCABE"));c.line(46,48,914,48)
        label(46,27,"CODEBLOODED    ·    INDIA RUNS ON VOICE    ·    INCLUSIVE EDUCATION")
        c.drawRightString(910,27,f"{page} / 7")
    def block(y,subtitle,text):
        label(47,y,subtitle.upper(),GREEN)
        return para(47,y-30,text,850,18,25)
    def source(txt,url):
        c.setFont(reg,11);c.setFillColor(HexColor(GREEN));c.drawString(47,64,txt)
        c.linkURL(url,(46,61,900,78),relative=0,thickness=0)

    head("The idea","Where was I at the loom?")
    para(47,352,"A teacher records a whole pattern in one take. The studio makes practice steps from that recording. An apprentice can replay a step and find their place by voice.",790,24,33)
    c.setFillColor(HexColor(LIGHT));c.roundRect(47,127,866,99,12,fill=1,stroke=0)
    label(67,199,"THE RESPONSE AFTER REOPENING",GREEN)
    para(67,160,"You marked group four complete. Group five was the last call I played.",820,21,27,title)
    label(47,88,"Round 2 prototype   ·   Shubham Garg   ·   Team CodeBlooded")
    c.showPage()

    head("Problem and solution","Hearing a call and finishing it are separate events.")
    block(355,"Who experiences this","A carpet-weaving apprentice in Srinagar practising a demonstrated motif on an individual sample. Both hands are on the yarn. A break between hearing and tying a call creates uncertainty.")
    block(223,"What the app adds","A voice recording can be replayed. Talim Saathi also saves the last group the learner explicitly confirmed. The apprentice asks for their place, checks the physical work and decides what to replay.")
    source("Craft context: Gaatha’s documentation of the Srinagar talim call-and-response practice.","https://gaatha.org/Craft-of-India/study-srinagar-carpet-craft/")
    c.showPage()

    head("Product","One task from beginning to end")
    for yy,k,v in [(360,"01   Prepare","Record or upload one explanation. Review the suggested cuts and captions, then publish the steps in the teacher’s own voice."),
                   (258,"02   Practise","Start once. Say “done,” “say again” or “go back.” The app plays the next selected call and gives feedback. Undo corrects an accidental advance."),
                   (150,"03   Recover","Close after group five starts. Reopen and ask “Where was I?” See and hear both saved facts. Only the learner or teacher can inspect the actual knots.")]:
        block(yy,k,v)
    c.showPage()

    head("Users and reach","Start with one lesson and one teacher")
    block(355,"First reachable users","A master weaver and apprentices who already practise an individual motif. The first proposed pilot is 12 apprentices and two master weavers. Recruitment is prospective.")
    block(238,"Audience context","IICT Srinagar reports 1,200 women trained in elementary woollen carpet weaving across districts. This is historical training reach, not the app’s user count or current market size.")
    block(146,"A bottom-up growth estimate","Reachable teachers × learners practising per teacher × observed lesson reuse. Measure each factor in the first pilot.")
    source("Source: Indian Institute of Carpet Technology, Skill Development Training Program.","https://iictsrinagarcarpet-gi.org/activities")
    c.showPage()

    head("Dependencies and risks","Voice works without a paid inference key")
    block(360,"Speech and playback","Vosk recognizes practice speech. Multilingual Whisper drafts teacher captions. Both run on the app host. Local Docker avoids a per-command API fee. Recognition varies with accent and room noise.")
    block(244,"Storage and privacy","The browser stores teaching clips and progress in IndexedDB. Clearing browser data removes local work. On an HTTPS deployment, command audio travels to that host; it is discarded after recognition.")
    block(144,"Availability and cost","A public deployment adds hosting compute and bandwidth. The Docker app remains available when hosting fails. Unclear speech leaves progress unchanged; manual controls remain accessible.")
    source("Source: Vosk model catalogue and licence information.","https://alphacephei.com/vosk/models")
    c.showPage()

    head("Evidence","Separate software checks from learner outcomes")
    vf=ROOT/"evidence"/"voice-recovery.json"
    tested=vf.exists() and json.loads(vf.read_text(encoding='utf-8')).get('passed')
    evidence=("A real browser streamed synthesized microphone audio through the local recognizer. After four confirmations and a tab close, the status response reported four confirmed and five played. A repeated call preserved the confirmation." if tested else "Reviewers can test the two saved facts by closing after four confirmations and hearing the fifth group. Technical checks and their results are documented in the repository.")
    block(357,"Technical evidence",evidence)
    block(224,"Physical-learning test","Compare an ordinary recording and Talim Saathi on two comparable motifs. Interrupt practice mid-group. A teacher checks the first knot after restarting, time to resume, skipped knots and repeated knots.")
    block(115,"Proposed threshold","Aim for at least 10 of 12 apprentices to restart correctly, with more correct restarts than ordinary audio. This is a target, not an observed outcome.")
    c.showPage()

    head("Launch plan","Prove the recovery benefit before expanding")
    block(354,"First users","Approach one master weaver or training group, record an approved short lesson with consent, and test it beside the loom. Spend time watching how learners already resume.")
    block(240,"First cohort","Measure recording effort, repeated instruction, restart accuracy and weekly reuse. Verify local-language commands with participating speakers. Use feedback to improve the command set.")
    block(125,"Growth","Offer reusable teacher-approved motif collections to additional classes. Expand to further workshops only after teachers choose to reuse lessons and physical work checks improve.")
    c.showPage();c.save()
    print(dest)
if __name__=="__main__":
    generate()
