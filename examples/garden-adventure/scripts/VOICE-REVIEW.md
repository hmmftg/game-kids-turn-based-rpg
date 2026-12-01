# Persian narration review

This pilot is deliberately separate from production gameplay. The draft source
is [narration.json](../src/content/voice/narration.json). See the
[design bible](../../../docs/SHAHNAMEH-DESIGN-BIBLE.md) for literary anchors
and the proposed hooks. Neither the new title nor the voice lines are approved
game content yet.

## Review on GitHub Actions

Open the **Shahnameh narration review** workflow for the PR, then download
the `shahnameh-narration-review-draft` artifact. Extract it and open
`review.html` in a browser. Each card contains its Persian text, source
classification, a synthetic recording and a review decision/note. Click the
export button before leaving the page and return the resulting
`narrative-review.json` in the discussion. No feedback is sent automatically.
The HTML includes the WAV bytes; it needs no web server or runtime TTS.

## Local text-only or audio review

From the repository root, using Python 3 and a fresh output directory:

```powershell
$review = Join-Path $env:TEMP "shahnameh-review-$([guid]::NewGuid())"
python examples/garden-adventure/scripts/generate-voices.py --output $review
Start-Process (Join-Path $review "review.html")
```

With a local `espeak` executable providing Persian (`fa`), add
`--engine espeak`. This is a robotic scratch voice for narration review,
not the final voice. The output also contains individual WAVs and hashes.

## Optional neural voice evaluation

Install [Piper](https://github.com/OHF-Voice/piper1-gpl) separately and obtain
locally compatible Persian ONNX voice files and their matching
`.onnx.json` configs. Read each model card and verify the underlying dataset
terms before redistribution. The generator does not download any models.

```powershell
$review = Join-Path $env:TEMP "shahnameh-piper-$([guid]::NewGuid())"
python examples/garden-adventure/scripts/generate-voices.py `
  --engine piper `
  --narrator-model "D:\voices\narrator.onnx" `
  --simurgh-model "D:\voices\simurgh.onnx" `
  --output $review
Start-Process (Join-Path $review "review.html")
```

Paths above are placeholders; the same local model can be supplied for both
speakers while testing. Change the models in a second run to compare them.
The neural adapter has not been exercised in the current environment.
Do not place generated artifacts in `public/` or commit them until the
text, recording, voice rights and game playback budget are approved.
