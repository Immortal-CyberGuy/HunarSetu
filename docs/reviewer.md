# Two-minute reviewer test

1. Run `docker compose up` and open **http://localhost:3000/**. Without credentials, select **Use buttons**. Read the first step, mark it complete and reopen the same lesson. The completed count updates and the last spoken count stays empty.
2. To test voice, use a host with its server-side `GEMINI_API_KEY` configured. Open **Language & voice**, choose a reply language, enable Gemini and select **Start voice practice**. Allow microphone access.
3. In the six-step knot exercise, say **I finished this step** and confirm when asked. Complete the first four steps and hear the fifth. Close and reopen the tab in the same browser profile. Enable Gemini again, resume, and ask **Where did I leave off?** The coach should report four marked complete and five last played.
4. Choose another reply language and request a repeat of the current step. The count stays the same while the coach reads the instruction in the selected language. Say **I’m not done yet** and check that the step stays open.
5. Open the Hindi plain-weave lesson to try the same flow with another set of instructions. To test a shared recorded lesson, open its learner link and enable Gemini. If a step has no caption, the API can transcribe the recording and narrate the instruction in the selected language.

The program remembers reported progress; it cannot inspect a knot. The sample calls are synthetic illustrative examples. A physical demonstration by a learner or teacher supplies a different kind of evidence from software and recorded-input testing.
