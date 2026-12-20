# App Store release and uploads

Read `docs/app-store/HANDOFF.md` and `docs/app-store/release-state.json` before
continuing App Store work. The owner paused submission on 2026-12-19 PST because
this computer cannot upload; continue on a different computer. Do not retry Apple
uploads or formal submission on the blocked computer or diagnose an unverified
hardware/network cause. Keep private contacts and signing material out of Git.

Before any screenshot or binary upload, run `npm run ios:preflight` and complete
the local machine check described in the handoff, then run
`npm run ios:preflight -- --for-upload`. For a new binary also use `--binary` and
verify current Apple SDK requirements, signing and account setup. Local file
checks, a successful file chooser, and an upload acknowledgement do not prove
Apple finished processing a file. Verify the first actual release asset finishes
processing before starting the remaining uploads. Save, reload and compare every
listing localization before Add for Review. Treat TestFlight, Ready for Review,
Waiting for Review and public release as separate states. Never report formal
submission until the final Submit for Review action and saved status are verified.

# Bible narration

After adding or changing curated passages in `data/verses.json`, or changing their CUV text in `public/cuv/`, run `python3 scripts/fangfang_narration.py status`. This updates `data/narration-cuv-fangfang.json`, marking new verses as missing and changed verses for rerecording. It does not generate audio or upload files.

Read `docs/NARRATION.md` when generating, checking, packaging, or publishing Fangfang narration. Keep voice references and WAV masters outside Git; publish only checked or owner-reviewed MP3s and their catalog under `public/audio/cuv-fangfang/`. Owner audition approval must refer to the exact current take; never infer approval for a new or replaced recording. Mark recordings as published only after verifying their public files.

# WEB narration

After adding or changing curated passages, also run `python3 scripts/web_narration.py status`. Read `docs/WEB-NARRATION.md` before generating, checking, packaging, or publishing Louise WEB narration. Use the bundled public-domain WEB Classic text, the existing authorized Louise English profile, and `public/audio/web-louise/` for checked or explicitly owner-reviewed MP3s. Keep English owner review separate from CUV review; mark published only after public verification.
