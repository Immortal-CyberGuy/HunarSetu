# Resume from the last verified phase

1. Open [the parent tracker](../02%20-%20Product%20Specification%20and%20Submission%20Checklist.md). The current checkpoint and the work-ID table identify the next action. Use [the PRD](../03%20-%20Talim%20Saathi%20Product%20Requirements%20Document.md) for design behavior only.
2. Start the app from this checkout with `docker compose up`, or on the prepared Windows machine run `powershell -ExecutionPolicy Bypass -File scripts/start-local.ps1`. Open `http://localhost:3000/`. A new browser origin/profile has its own local recordings.
3. The trained models and .venv are generated local artifacts. Git ignores them. Their pinned installer, checksums, code and sample audio are tracked.
4. Run `npm test` and the commands in [validation](validation.md). The genuine-decoder records are in evidence/, the delivered MP4/PDF are in release/, and the Docker verification workflow is in .github/workflows/verify.yml.
5. To finish submission, retain the tested source revision, publish the public repository and run its CI on an actual Linux Docker engine. Upload the local video to YouTube as public/unlisted, open it signed out, select the team's actual state, check the PDF in the portal and submit from the team account. Record the URLs, commit and dashboard outcome in the parent. Do not mark publication or a human pilot complete without evidence.
