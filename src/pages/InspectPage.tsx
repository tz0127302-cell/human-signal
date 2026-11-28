import { useEffect, useRef, useState } from "react";
import { Spectrogram } from "../components/Spectrogram";
import { Waveform } from "../components/Waveform";
import { toArrayBuffer } from "../lib/bytes";
import { copyText, downloadBlob } from "../lib/download";
import { buildFixture } from "../lib/fixture";
import { formatBytes, formatDuration, formatSampleRate, sha256Groups } from "../lib/format";
import { describe, fill } from "../lib/heuristics";
import { displayMatch, displayTagLabel, noteText } from "../i18n/display";
import { useI18n } from "../i18n/context";
import { useSession } from "../state";

export function InspectPage({ active }: { active: boolean }) {
  const session = useSession();
  const { m } = useI18n();
  const { inspection } = session;
  const signals = inspection?.metrics ? describe(inspection.metrics, m.signals) : [];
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
      <p className="kicker">{m.inspect.kicker}</p>
      <h1 id="inspect-title" tabIndex={-1}>
        {m.inspect.title}
      </h1>
      <p className="lede">{m.inspect.lede}</p>
      <p className="honesty">{m.inspect.honesty}</p>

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
          <span className="drop-kicker">{m.inspect.localFile}</span>
          <span className="drop-title">{m.inspect.dropTitle}</span>
          <span className="drop-sub">{m.inspect.dropSub}</span>
        </label>
      </div>

      <div className="row-actions">
        <button type="button" className="button" onClick={() => void session.inspectFixture()}>
          {m.inspect.loadTone}
        </button>
        <button
          type="button"
          className="button ghost"
          onClick={() => {
            const fixture = buildFixture();
            downloadBlob(new Blob([toArrayBuffer(fixture.bytes)], { type: "audio/wav" }), fixture.name);
          }}
        >
          {m.inspect.downloadTone}
        </button>
      </div>
      <p className="fine">{m.inspect.toneFine}</p>

      <p className="status" role="status">
        {session.status === "working" ? m.inspect.working : ""}
        {session.status === "error" ? m.inspect.readFailed : ""}
      </p>

      {inspection && (
        <div className="report">
          {inspection.origin === "fixture" && (
            <p className="fixture-note">{m.inspect.fixtureNote}</p>
          )}

          <section aria-labelledby="file-heading">
            <h2 id="file-heading">{m.inspect.fileHeading}</h2>
            <dl className="facts">
              <dt>{m.inspect.name}</dt>
              <dd>{inspection.fileName}</dd>
              <dt>{m.inspect.format}</dt>
              <dd>{inspection.formatId === "unknown" ? m.inspect.unknownFormat : inspection.formatLabel}</dd>
              <dt>{m.inspect.size}</dt>
              <dd>{formatBytes(inspection.byteLength)}</dd>
              <dt>{m.inspect.duration}</dt>
              <dd>{formatDuration(inspection.durationSeconds)}</dd>
              <dt>{m.inspect.sampleRate}</dt>
              <dd>{formatSampleRate(inspection.sampleRate)}</dd>
              <dt>{m.inspect.channels}</dt>
              <dd>{inspection.channels === null ? "—" : inspection.channels === 1 ? m.inspect.mono : `${inspection.channels}`}</dd>
              <dt>{m.inspect.bitDepth}</dt>
              <dd>
                {inspection.bitDepth ? fill(m.inspect.bitDepthValue, { bits: inspection.bitDepth }) : m.inspect.bitDepthMissing}
              </dd>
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
                  {copied ? m.inspect.copied : m.inspect.copy}
                </button>
              </dd>
            </dl>
            {inspection.containerNotes.length > 0 && (
              <ul className="notes">
                {inspection.containerNotes.map((note) => (
                  <li key={note.code + ("version" in note ? String(note.version) : "")}>{noteText(note, m)}</li>
                ))}
              </ul>
            )}
            {inspection.decodeError && <p className="callout">{m.inspect.undecodable}</p>}
          </section>

          {inspection.decoded && inspection.playback && (
            <section aria-labelledby="picture-heading">
              <div className="section-head">
                <h2 id="picture-heading">{m.inspect.picture}</h2>
                <button type="button" className="button" aria-pressed={playing} onClick={() => void togglePlay()}>
                  {playing ? m.inspect.stop : m.inspect.play}
                </button>
              </div>
              <Waveform peaks={inspection.peaks} progress={progress} theme={session.theme} label={m.inspect.waveformLabel} />
              <div className="axis" aria-hidden="true">
                <span>0:00</span>
                <span>{formatDuration(inspection.durationSeconds)}</span>
              </div>
              {inspection.spectrogram && (
                <>
                  <Spectrogram
                    data={inspection.spectrogram}
                    theme={session.theme}
                    label={fill(m.inspect.spectrogramLabel, {
                      duration: inspection.spectrogram.duration.toFixed(1),
                      nyquist: Math.round(inspection.spectrogram.nyquist).toLocaleString(m.signals.numberLocale),
                    })}
                  />
                  <div className="axis" aria-hidden="true">
                    <span>{m.inspect.hzLow}</span>
                    <span>
                      {fill(m.inspect.hzHigh, {
                        nyquist: Math.round(inspection.spectrogram.nyquist).toLocaleString(m.signals.numberLocale),
                        span: inspection.timbreCapped ? m.inspect.firstWindow : formatDuration(inspection.spectrogram.duration),
                      })}
                    </span>
                  </div>
                </>
              )}
              <p className="caption">
                {m.inspect.caption} {inspection.timbreCapped ? m.inspect.captionCapped : m.inspect.captionFull}
              </p>
            </section>
          )}

          <section aria-labelledby="tags-heading">
            <h2 id="tags-heading">{m.inspect.tagsHeading}</h2>
            {inspection.flags.length > 0 ? (
              <ul className="flags">
                {inspection.flags.map((flag) => (
                  <li key={`${flag.id}:${flag.matched}:${flag.value}`}>
                    <span className="stamp">{m.inspect.stamp}</span>
                    <p className="flag-key">
                      {displayTagLabel(flag.label, m)} <span>· {flag.id}</span>
                    </p>
                    <p className="flag-value">{flag.value}</p>
                    <p className="fine">{fill(m.inspect.flagNote, { matched: displayMatch(flag.matched, m) })}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p>{m.inspect.noFlags}</p>
            )}
            {inspection.tags.length > 0 ? (
              <dl className="facts tags">
                {inspection.tags.map((tag) => (
                  <span className="tag-row" key={`${tag.id}:${tag.value}`}>
                    <dt>
                      {displayTagLabel(tag.label, m)}
                      <span className="tag-id">{tag.id}</span>
                    </dt>
                    <dd>{tag.value}</dd>
                  </span>
                ))}
              </dl>
            ) : (
              <p className="fine">{m.inspect.noTags}</p>
            )}
            <p className="limit">
              <span>{m.inspect.tagLimitLabel}</span>
              {m.inspect.tagLimit}
            </p>
          </section>

          <section aria-labelledby="signals-heading">
            <h2 id="signals-heading">{m.inspect.signalsHeading}</h2>
            <p>{m.inspect.signalsIntro}</p>
            {signals.length === 0 ? (
              <p className="callout">{m.inspect.noSignals}</p>
            ) : (
              <ol className="signals">
                {signals.map((signal) => (
                  <li key={signal.id} className="signal">
                    <header>
                      <span className="num">{signal.index}</span>
                      <h3>{signal.title}</h3>
                      <span className="value">{signal.value}</span>
                    </header>
                    <p>{signal.reading}</p>
                    <p className="limit">
                      <span>{m.inspect.limitLabel}</span>
                      {signal.limit}
                    </p>
                  </li>
                ))}
              </ol>
            )}
            <details className="method">
              <summary>{m.inspect.methodSummary}</summary>
              <p>{m.inspect.method1}</p>
              <p>{m.inspect.method2}</p>
            </details>
          </section>

          <p className="next">
            <a className="button" href="#/declare">
              {m.inspect.next}
            </a>
          </p>
        </div>
      )}
    </article>
  );
}
