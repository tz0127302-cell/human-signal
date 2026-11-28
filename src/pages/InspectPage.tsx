import { useEffect, useRef, useState } from "react";
import { Spectrogram } from "../components/Spectrogram";
import { Waveform } from "../components/Waveform";
import { toArrayBuffer } from "../lib/bytes";
import { copyText, downloadBlob } from "../lib/download";
import { buildFixture } from "../lib/fixture";
import { formatBytes, formatDuration, formatSampleRate, sha256Groups } from "../lib/format";
import { useSession } from "../state";

export function InspectPage({ active }: { active: boolean }) {
  const session = useSession();
  const { inspection } = session;
  const [over, setOver] = useState(false);
  const [copied, setCopied] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const startedAt = useRef(0);

  useEffect(() => {
    if (!active) stop();
  }, [active]);

  useEffect(() => {
    stop();
  }, [inspection?.sha256]);

  useEffect(() => {
    return () => {
      sourceRef.current?.stop();
      void audioRef.current?.close();
    };
  }, []);

  useEffect(() => {
    if (!playing || !inspection?.durationSeconds) return;
    let frame = 0;
    const tick = () => {
      const context = audioRef.current;
      if (!context) return;
      const elapsed = context.currentTime - startedAt.current;
      const next = elapsed / inspection.durationSeconds!;
      if (next >= 1) {
        setProgress(1);
        return;
      }
      setProgress(next);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, inspection]);

  function stop() {
    try {
      sourceRef.current?.stop();
    } catch {
      /* Already stopped. */
    }
    sourceRef.current = null;
    setPlaying(false);
    setProgress(0);
  }

  async function togglePlay() {
    if (!inspection?.playback) return;
    if (playing) {
      stop();
      return;
    }
    const context = audioRef.current ?? new AudioContext();
    audioRef.current = context;
    if (context.state === "suspended") await context.resume();
    const { channels, sampleRate } = inspection.playback;
    const buffer = context.createBuffer(channels.length, channels[0].length, sampleRate);
    channels.forEach((channel, index) => buffer.getChannelData(index).set(channel));
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.onended = () => {
      setPlaying(false);
      setProgress(0);
    };
    startedAt.current = context.currentTime;
    source.start();
    sourceRef.current = source;
    setPlaying(true);
  }

  async function takeFile(file: File | undefined) {
    if (!file) return;
    stop();
    await session.inspectFile(file);
  }

  return (
    <article className="sheet">
      <p className="kicker">Sheet 01 · Inspect</p>
      <h1 id="inspect-title" tabIndex={-1}>
        Lay the file on the glass.
      </h1>
      <p className="lede">
        Human Signal reads an audio file in this browser and writes down what the bytes and the samples will
        support: duration, level, a picture of the spectrum, the tags someone saved, and a few plain measurements.
        It will not tell you whether a person made the music.
      </p>
      <p className="honesty">There is no detector here. Every number has a limit printed under it.</p>

      <div
        className={over ? "drop is-hot" : "drop"}
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          void takeFile(event.dataTransfer.files[0]);
        }}
      >
        <input
          ref={inputRef}
          id="audio-file"
          name="audio"
          className="file-input"
          type="file"
          accept="audio/*,.mp3,.wav,.flac,.m4a,.ogg,.opus,.aiff,.aif,.aac"
          onChange={(event) => {
            void takeFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <label htmlFor="audio-file">
          <span className="drop-kicker">Local file</span>
          <span className="drop-title">Drop audio here, or choose a file</span>
          <span className="drop-sub">MP3, WAV, FLAC, M4A, Ogg — whatever this browser can decode. Nothing is uploaded.</span>
        </label>
      </div>

      <div className="row-actions">
        <button type="button" className="button" onClick={() => void session.inspectFixture()}>
          Load the test tone
        </button>
        <button
          type="button"
          className="button ghost"
          onClick={() => {
            const fixture = buildFixture();
            downloadBlob(new Blob([toArrayBuffer(fixture.bytes)], { type: "audio/wav" }), fixture.name);
          }}
        >
          Download the tone (WAV)
        </button>
      </div>
      <p className="fine">
        The test tone is a three-second sine chord synthesized in this page. It is an original fixture, not a song,
        and the sheet it produces is not evidence of anything except the tone.
      </p>

      <p className="status" role="status">
        {session.status === "working" ? "Reading the file in this tab. Nothing is uploaded." : ""}
        {session.status === "error" ? session.error : ""}
      </p>

      {inspection && (
        <div className="report">
          {inspection.origin === "fixture" && (
            <p className="fixture-note">
              Demonstration tone. The tags say “Synthetic fixture” because this page wrote them. Readings below
              describe that tone only.
            </p>
          )}

          <section aria-labelledby="file-heading">
            <h2 id="file-heading">The file</h2>
            <dl className="facts">
              <dt>Name</dt>
              <dd>{inspection.fileName}</dd>
              <dt>Format</dt>
              <dd>{inspection.formatLabel}</dd>
              <dt>Size</dt>
              <dd>{formatBytes(inspection.byteLength)}</dd>
              <dt>Duration</dt>
              <dd>{formatDuration(inspection.durationSeconds)}</dd>
              <dt>Sample rate</dt>
              <dd>{formatSampleRate(inspection.sampleRate)}</dd>
              <dt>Channels</dt>
              <dd>{inspection.channels === null ? "—" : inspection.channels === 1 ? "1 · mono" : `${inspection.channels}`}</dd>
              <dt>Bit depth</dt>
              <dd>{inspection.bitDepth ? `${inspection.bitDepth}-bit in the container` : "Not in a header we read"}</dd>
              <dt>SHA-256</dt>
              <dd className="hash">
                <span>{sha256Groups(inspection.sha256)}</span>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => {
                    void copyText(inspection.sha256).then(setCopied);
                  }}
                >
                  {copied ? "Copied" : "Copy"}
                </button>
              </dd>
            </dl>
            {inspection.containerNotes.length > 0 && (
              <ul className="notes">
                {inspection.containerNotes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            )}
            {inspection.decodeError && <p className="callout">{inspection.decodeError}</p>}
          </section>

          {inspection.decoded && inspection.playback && (
            <section aria-labelledby="picture-heading">
              <div className="section-head">
                <h2 id="picture-heading">Picture</h2>
                <button type="button" className="button" aria-pressed={playing} onClick={() => void togglePlay()}>
                  {playing ? "Stop" : "Play decoded audio"}
                </button>
              </div>
              <Waveform peaks={inspection.peaks} progress={progress} theme={session.theme} />
              <div className="axis" aria-hidden="true">
                <span>0:00</span>
                <span>{formatDuration(inspection.durationSeconds)}</span>
              </div>
              {inspection.spectrogram && (
                <>
                  <Spectrogram data={inspection.spectrogram} theme={session.theme} />
                  <div className="axis" aria-hidden="true">
                    <span>~40 Hz</span>
                    <span>
                      {Math.round(inspection.spectrogram.nyquist).toLocaleString("en-US")} Hz ·{" "}
                      {inspection.timbreCapped ? "first 120 s" : formatDuration(inspection.spectrogram.duration)}
                    </span>
                  </div>
                </>
              )}
              <p className="caption">
                The waveform is the loudest sample in each slice, any channel. The spectrogram is a short-time
                magnitude picture of the mono mix, darker where there is more energy, with frequency on a log scale
                from about 40 Hz so a low tone is not crushed against the floor. Contrast is stretched so a quiet
                file still shows a shape. {inspection.timbreCapped ? "The picture uses the first 120 seconds." : "The picture uses the whole file."}
              </p>
            </section>
          )}

          <section aria-labelledby="tags-heading">
            <h2 id="tags-heading">Tags</h2>
            {inspection.flags.length > 0 ? (
              <ul className="flags">
                {inspection.flags.map((flag) => (
                  <li key={`${flag.id}:${flag.matched}:${flag.value}`}>
                    <span className="stamp">String match</span>
                    <p className="flag-key">
                      {flag.label} <span>· {flag.id}</span>
                    </p>
                    <p className="flag-value">{flag.value}</p>
                    <p className="fine">
                      The text matches “{flag.matched}”. Whoever wrote the tag chose those words. The audio is not
                      scored.
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p>
                No common generator name, and no phrase like “AI generated”, turned up in the tags we could read.
              </p>
            )}
            {inspection.tags.length > 0 ? (
              <dl className="facts tags">
                {inspection.tags.map((tag) => (
                  <span className="tag-row" key={`${tag.id}:${tag.value}`}>
                    <dt>
                      {tag.label}
                      <span className="tag-id">{tag.id}</span>
                    </dt>
                    <dd>{tag.value}</dd>
                  </span>
                ))}
              </dl>
            ) : (
              <p className="fine">
                No text tags in the ID3, Vorbis or Opus comments, MP4 ilst, WAVE INFO, or AIFF text chunks we read.
              </p>
            )}
            <p className="limit">
              <span>Limit</span>
              A missing tag does not mean a human made the track. A present tag does not prove a model did. Tags are
              written by exporters and are easy to edit. Short product names can also collide with ordinary words;
              the stamp means “these letters matched”, nothing more.
            </p>
          </section>

          <section aria-labelledby="signals-heading">
            <h2 id="signals-heading">Signals</h2>
            <p>
              Six measurements. Silence and clipping look at every channel. Level uses a mono average. Repetition
              compares the loudness envelope with itself. Spectral flatness says whether energy is concentrated or
              spread out. None of them is a vote.
            </p>
            {inspection.signals.length === 0 ? (
              <p className="callout">No sample data, so there are no signals. The file facts above are all this sheet can say.</p>
            ) : (
              <ol className="signals">
                {inspection.signals.map((signal) => (
                  <li key={signal.id} className="signal">
                    <header>
                      <span className="num">{signal.index}</span>
                      <h3>{signal.title}</h3>
                      <span className="value">{signal.value}</span>
                    </header>
                    <p>{signal.reading}</p>
                    <p className="limit">
                      <span>Limit</span>
                      {signal.limit}
                    </p>
                  </li>
                ))}
              </ol>
            )}
            <details className="method">
              <summary>How these numbers are made</summary>
              <p>
                Decoding uses the browser’s built-in audio decoder. Peak is the maximum absolute sample on any
                channel, in dBFS. Silence is the share of sample-frames where every channel is under −60 dBFS.
                Clipping is the share at or above 0.99. RMS is the root-mean-square of the mono average, also in
                dBFS — not ITU-R BS.1770 loudness. Crest is the gap between that RMS and the true peak.
              </p>
              <p>
                Spectral flatness is the geometric mean of an FFT magnitude divided by the arithmetic mean, averaged
                over 2,048-sample Hann frames that rise above the silence floor, skipping DC. Repetition is the
                best normalized correlation of a 20 ms loudness envelope, searching lags from 0.4 seconds to half
                the excerpt (at most 16 seconds). A flat envelope is reported as flat, because the correlation would
                be meaningless. Spectrum, flatness, and repetition stop at 120 seconds; the level numbers use the
                whole file.
              </p>
            </details>
          </section>

          <p className="next">
            <a className="button" href="#/declare">
              Write a declaration for this file
            </a>
          </p>
        </div>
      )}
    </article>
  );
}
