import { useEffect, useMemo, useState } from "react";
import { useI18n } from "../i18n/context";
import type { Messages } from "../i18n/en";
import { badgeSvg, inlineBadgeSvg } from "../lib/badge";
import {
  type AiUse,
  type DeclarationInput,
  type HumanSignalDocument,
  buildDocument,
  canonicalJson,
  declarationMarkdown,
  documentToJson,
  signableDocument,
} from "../lib/declaration";
import { copyText, downloadBlob, downloadText } from "../lib/download";
import { svgToPngBlob } from "../lib/rasterize";
import { createSigningKey, signDocument, verifyDocument, type SigningKey } from "../lib/sign";
import { useSession } from "../state";

function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

const EMPTY: DeclarationInput = {
  title: "",
  artist: "",
  date: todayIso(),
  declarant: "",
  aiUse: "none",
  toolsText: "",
  assistanceDetail: "",
  notes: "",
};

type Notice = "" | "key" | "key-fail" | "signed" | "sign-fail" | "png" | "clipboard";

export function DeclarePage() {
  const { inspection } = useSession();
  const { m } = useI18n();
  const [form, setForm] = useState<DeclarationInput>(EMPTY);
  const [seededFor, setSeededFor] = useState<string | null>(null);
  const [key, setKey] = useState<SigningKey | null>(null);
  const [signed, setSigned] = useState<HumanSignalDocument | null>(null);
  const [ackSecret, setAckSecret] = useState(false);
  const [busy, setBusy] = useState<"key" | "sign" | "png" | null>(null);
  const [notice, setNotice] = useState<Notice>("");
  const [copied, setCopied] = useState<"md" | "json" | null>(null);
  const [verify, setVerify] = useState<"unsigned" | "valid" | "invalid">("unsigned");

  useEffect(() => {
    if (!inspection || seededFor === inspection.sha256) return;
    setSeededFor(inspection.sha256);
    const title = inspection.tags.find((tag) => tag.label === "Title")?.value ?? "";
    const artist = inspection.tags.find((tag) => tag.label === "Artist")?.value ?? "";
    setForm((current) => ({
      ...current,
      title: current.title || title,
      artist: current.artist || artist,
    }));
  }, [inspection, seededFor]);

  const source = inspection
    ? {
        fileName: inspection.fileName,
        byteLength: inspection.byteLength,
        mediaType: inspection.mediaType,
        sha256: inspection.sha256,
        durationSeconds: inspection.durationSeconds,
      }
    : null;

  const draft = useMemo(() => buildDocument(form, source, m.declaration), [form, source, m.declaration]);
  const signatureHolds =
    signed !== null && canonicalJson(signableDocument(signed)) === canonicalJson(signableDocument(draft));
  const document = signatureHolds && signed ? signed : draft;
  const markdown = useMemo(() => declarationMarkdown(document, m.declaration), [document, m.declaration]);
  const json = useMemo(() => documentToJson(document), [document]);
  const svg = useMemo(() => badgeSvg(document, m.declaration), [document, m.declaration]);
  const inlineSvg = useMemo(() => inlineBadgeSvg(document, m.declaration), [document, m.declaration]);
  const ready = form.title.trim().length > 0 && form.artist.trim().length > 0;

  useEffect(() => {
    let cancelled = false;
    void verifyDocument(document).then((result) => {
      if (!cancelled) setVerify(result);
    });
    return () => {
      cancelled = true;
    };
  }, [document]);

  function update<K extends keyof DeclarationInput>(field: K, value: DeclarationInput[K]) {
    setForm((current) => ({ ...current, [field]: value }));
    setNotice("");
    setCopied(null);
  }

  async function makeKey() {
    setBusy("key");
    setNotice("");
    try {
      const next = await createSigningKey();
      setKey(next);
      setSigned(null);
      setAckSecret(false);
      setNotice("key");
    } catch {
      setNotice("key-fail");
    } finally {
      setBusy(null);
    }
  }

  async function sign() {
    if (!key || !ready) return;
    setBusy("sign");
    setNotice("");
    try {
      const next = await signDocument(draft, key);
      setSigned(next);
      setNotice("signed");
    } catch {
      setNotice("sign-fail");
    } finally {
      setBusy(null);
    }
  }

  async function savePng() {
    setBusy("png");
    try {
      const blob = await svgToPngBlob(svg);
      downloadBlob(blob, fileSlug(document, "png"));
    } catch {
      setNotice("png");
    } finally {
      setBusy(null);
    }
  }

  return (
    <article className="sheet">
      <p className="kicker">{m.declare.kicker}</p>
      <h1 id="declare-title" tabIndex={-1}>
        {m.declare.title}
      </h1>
      <p className="lede">{m.declare.lede}</p>

      <div className="declare">
        <form
          className="form"
          onSubmit={(event) => {
            event.preventDefault();
          }}
        >
          <label htmlFor="decl-title">
            {m.declare.fieldTitle}
            <input
              id="decl-title"
              name="title"
              required
              value={form.title}
              autoComplete="off"
              onChange={(event) => update("title", event.target.value)}
            />
          </label>
          <label htmlFor="decl-artist">
            {m.declare.fieldArtist}
            <input
              id="decl-artist"
              name="artist"
              required
              value={form.artist}
              autoComplete="off"
              onChange={(event) => update("artist", event.target.value)}
            />
          </label>
          <label htmlFor="decl-date">
            {m.declare.fieldDate}
            <input
              id="decl-date"
              name="date"
              type="date"
              value={form.date}
              onChange={(event) => update("date", event.target.value)}
            />
          </label>
          <label htmlFor="decl-name">
            {m.declare.fieldName}
            <input
              id="decl-name"
              name="declarant"
              value={form.declarant}
              autoComplete="name"
              onChange={(event) => update("declarant", event.target.value)}
            />
          </label>

          <fieldset>
            <legend>{m.declare.legend}</legend>
            <label className="choice" htmlFor="decl-ai-none">
              <input
                id="decl-ai-none"
                type="radio"
                name="ai-use"
                checked={form.aiUse === "none"}
                onChange={() => update("aiUse", "none" satisfies AiUse)}
              />
              <span>{m.declare.choiceNone}</span>
            </label>
            <label className="choice" htmlFor="decl-ai-assist">
              <input
                id="decl-ai-assist"
                type="radio"
                name="ai-use"
                checked={form.aiUse === "assistance"}
                onChange={() => update("aiUse", "assistance" satisfies AiUse)}
              />
              <span>{m.declare.choiceAssist}</span>
            </label>
          </fieldset>

          {form.aiUse === "assistance" && (
            <>
              <label htmlFor="decl-tools">
                {m.declare.tools}
                <textarea
                  id="decl-tools"
                  name="tools"
                  rows={3}
                  value={form.toolsText}
                  onChange={(event) => update("toolsText", event.target.value)}
                />
              </label>
              <label htmlFor="decl-detail">
                {m.declare.detail}
                <textarea
                  id="decl-detail"
                  name="assistance"
                  rows={3}
                  value={form.assistanceDetail}
                  onChange={(event) => update("assistanceDetail", event.target.value)}
                />
              </label>
            </>
          )}

          <label htmlFor="decl-notes">
            {m.declare.notes} <span className="optional">{m.declare.optional}</span>
            <textarea
              id="decl-notes"
              name="notes"
              rows={3}
              value={form.notes}
              onChange={(event) => update("notes", event.target.value)}
            />
          </label>

          <aside className="source-card">
            <h2>{m.declare.attached}</h2>
            {inspection ? (
              <>
                <p>
                  {inspection.fileName}
                  {inspection.origin === "fixture" ? m.declare.fixtureSuffix : ""}
                </p>
                <p className="hash">{inspection.sha256}</p>
              </>
            ) : (
              <p>{m.declare.noFile}</p>
            )}
          </aside>
        </form>

        <div className="outputs">
          <h2>{m.declare.badge}</h2>
          <div className="badge-frame" dangerouslySetInnerHTML={{ __html: inlineSvg }} />
          <div className="row-actions">
            <button type="button" className="button" disabled={!ready} onClick={() => downloadText(svg, fileSlug(document, "svg"), "image/svg+xml")}>
              {m.declare.svg}
            </button>
            <button type="button" className="button" disabled={!ready || busy === "png"} onClick={() => void savePng()}>
              {busy === "png" ? m.declare.drawing : m.declare.png}
            </button>
          </div>

          <h2>{m.declare.markdown}</h2>
          <textarea className="proof" readOnly value={markdown} aria-label={m.declare.markdownLabel} />
          <div className="row-actions">
            <button
              type="button"
              className="button ghost"
              disabled={!ready}
              onClick={() => {
                void copyText(markdown).then((ok) => setCopied(ok ? "md" : null));
                if (!navigator.clipboard) setNotice("clipboard");
              }}
            >
              {copied === "md" ? m.declare.copied : m.declare.copyMarkdown}
            </button>
            <button
              type="button"
              className="button ghost"
              disabled={!ready}
              onClick={() => downloadText(markdown, fileSlug(document, "md"), "text/markdown")}
            >
              {m.declare.downloadMd}
            </button>
          </div>

          <h2>{m.declare.json}</h2>
          <textarea className="proof" readOnly value={json} aria-label={m.declare.jsonLabel} spellCheck={false} />
          <div className="row-actions">
            <button
              type="button"
              className="button ghost"
              disabled={!ready}
              onClick={() => {
                void copyText(json).then((ok) => setCopied(ok ? "json" : null));
              }}
            >
              {copied === "json" ? m.declare.copied : m.declare.copyJson}
            </button>
            <button
              type="button"
              className="button ghost"
              disabled={!ready}
              onClick={() => downloadText(json, fileSlug(document, "json"), "application/json")}
            >
              {m.declare.downloadJson}
            </button>
          </div>
          {!ready && <p className="fine">{m.declare.needNames}</p>}
          {signatureHolds && verify === "valid" && <p className="verify ok">{m.declare.verified}</p>}
          {signed && !signatureHolds && <p className="verify">{m.declare.stale}</p>}
        </div>
      </div>

      <section className="sign-panel" aria-labelledby="sign-heading">
        <h2 id="sign-heading">{m.declare.signHeading}</h2>
        <p>{m.declare.sign1}</p>
        <p>{m.declare.sign2}</p>
        <div className="row-actions">
          <button type="button" className="button" onClick={() => void makeKey()} disabled={busy === "key"}>
            {key ? m.declare.newKey : m.declare.createKey}
          </button>
          <button type="button" className="button" onClick={() => void sign()} disabled={!key || !ready || busy === "sign"}>
            {busy === "sign" ? m.declare.signing : m.declare.signButton}
          </button>
        </div>
        {key && (
          <div className="key-box">
            <p>
              {m.declare.fingerprint} <code>{key.fingerprint}</code>
            </p>
            <div className="row-actions">
              <button
                type="button"
                className="button ghost"
                onClick={() =>
                  downloadText(JSON.stringify(key.publicKeyJwk, null, 2), "human-signal-public-key.json", "application/json")
                }
              >
                {m.declare.downloadPublic}
              </button>
            </div>
            <label className="choice" htmlFor="ack-secret">
              <input
                id="ack-secret"
                name="ack-secret"
                type="checkbox"
                checked={ackSecret}
                onChange={(event) => setAckSecret(event.target.checked)}
              />
              <span>{m.declare.ack}</span>
            </label>
            <button
              type="button"
              className="button ghost"
              disabled={!ackSecret}
              onClick={() =>
                downloadText(
                  JSON.stringify(key.privateKeyJwk, null, 2),
                  "human-signal-private-key.json",
                  "application/json",
                )
              }
            >
              {m.declare.downloadPrivate}
            </button>
          </div>
        )}
        <p className="status" role="status">
          {noticeText(notice, m)}
        </p>
      </section>
    </article>
  );
}

function noticeText(notice: Notice, m: Messages): string {
  switch (notice) {
    case "key":
      return m.declare.noticeKey;
    case "key-fail":
      return m.declare.noticeKeyFail;
    case "signed":
      return m.declare.noticeSigned;
    case "sign-fail":
      return m.declare.noticeSignFail;
    case "png":
      return m.declare.noticePng;
    case "clipboard":
      return m.declare.noticeClipboard;
    default:
      return "";
  }
}

function fileSlug(document: HumanSignalDocument, extension: string): string {
  const raw = `${document.work.artist}-${document.work.title}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return `human-signal-${raw || "declaration"}.${extension}`;
}
