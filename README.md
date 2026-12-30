# Canny Woods

Starter site for the GitHub Pages website hosted from this repository.

## Local structure

- `index.html` is the homepage.
- `styles.css` contains the site styles.
- `script.js` is available for lightweight client-side behavior.

## Publish with GitHub Pages

1. Push this repository to GitHub.
2. In the GitHub repository, open `Settings` -> `Pages`.
3. Set the source to deploy from the main branch root.
4. Save and wait for GitHub Pages to publish the site.

## Refresh the Science page

Run the audio_ecology analysis and inspection stages, then run `python3 -B scripts/export_ecology.py` from this website directory with NumPy, SciPy and Pillow installed. Pass the audio_ecology project directory as an argument if it lives elsewhere. Review the regenerated `assets/ecology-data.js` and `assets/calls/` before publishing, including a check for incidental speech. Remove obsolete clip pairs before publishing an updated snapshot.

The export reads CannyWoods recording effort, event scores, species lists and the project's bat overlap groups. The confidence slider filters existing events by maximum score and recomputes daily evidence in ecology.js. Check the evidence thresholds against config_analysis.yaml and the pipeline when settings change. The public data exclude locations, recorder IDs and original file paths. The site displays a snapshot and works offline.

Each example uses the first-ranked detection in the inspection manifest across all surveys. The exporter matches existing WAVs by detection ID, including saved extracts whose originals have moved. Missing examples are reported. The export uses mono PCM, normalises playback levels, resamples birds to 24 kHz and slows bats tenfold. The waveform and spectrogram use the original time scale. Only the selected species' files load in the browser. Review the methods text in science.html if analysis settings change.
