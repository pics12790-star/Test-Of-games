# Tower audio

Local recordings supplied or present in the user's Downloads folder:

- arrow-impact.wav: 394185__saturdaysoundguy__arrow-loose.wav — triggered on projectile impact; gain 0.25 before master gain 0.5. Skip the first 80 ms of lead-in.
- powerup-click.wav: 253168__suntemple__sfx-ui-button-click.wav — successful purchase. Gain 4 before master; source peak is only -24.5 dBTP.
- powerup-denied.wav: 859155__tommasomotteran__ui-interaction-error-beep-ghost-metro-ticket.wav — insufficient coins; gain 0.4 before master.
- ambient-medieval.mp3: 329773__paulmessier__medieval-sounding-music-edinburgh.wav — local medieval music recording, looped at gain 0.16 before master with one-second buffer-edge fades and a two-second startup fade.

Original WAVs are preserved. Source filenames identify creators; licence metadata was not supplied or independently verified.

## Ambient delivery compression

The runtime ambient track uses stereo MP3 at 128 kbps / 48 kHz (441,260 bytes; 27.524 seconds of decoded audio). Its original 24-bit / 48 kHz stereo PCM WAV (7,959,680 bytes) is preserved at `art/audio-sources/ambient-medieval.wav`, outside the public build assets. Download size is reduced by 94.46%. Existing playback gain, startup fade, one-second loop-edge fades, pause and mute behavior are unchanged. Decoded Web Audio memory remains similar.

Encoded using FFmpeg libmp3lame with `-map_metadata -1 -c:a libmp3lame -b:a 128k -ar 48000 -ac 2`; the MP3 retains gapless duration metadata.
