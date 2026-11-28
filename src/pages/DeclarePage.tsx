import { useEffect, useMemo, useState } from "react";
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

export function DeclarePage() {
  const { inspection } = useSession();
  const [form, setForm] = useState<DeclarationInput>(EMPTY);
  const [seededFor, setSeededFor] = useState<string | null>(null);
  const [key, setKey] = useState<SigningKey | null>(null);
  const [signed, setSigned] = useState<HumanSignalDocument | null>(null);
  const [ackSecret, setAckSecret] = useState(false);
  const [busy, setBusy] = useState<"key" | "sign" | "png" | null>(null);
  const [notice, setNotice] = useState("");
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

  const draft = useMemo(() => buildDocument(form, source), [form, source]);
  const signatureHolds =
    signed !== null && canonicalJson(signableDocument(signed)) === canonicalJson(signableDocument(draft));
  const document = signatureHolds && signed ? signed : draft;
  const markdown = useMemo(() => declarationMarkdown(document), [document]);
  const json = useMemo(() => documentToJson(document), [document]);
  const svg = useMemo(() => badgeSvg(document), [document]);
  const inlineSvg = useMemo(() => inlineBadgeSvg(document), [document]);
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
      setNotice("Key created in this tab. It is not saved unless you download it.");
    } catch {
      setNotice("This browser refused to create a signing key.");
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
      setNotice("Signed. The JSON below now includes the signature. Edit the form and it drops away.");
    } catch {
      setNotice("The document could not be signed.");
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
      setNotice("PNG export failed. The SVG download still works.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <article className="sheet">
      <p className="kicker">Sheet 02 · Declare</p>
      <h1 id="declare-title" tabIndex={-1}>
        Say what you know, in your own name.
      </h1>
      <p className="lede">
        A Human-Made declaration is a statement you write. Human Signal turns it into a badge, a Markdown snippet,
        and a JSON document. It does not check the statement. An optional signature shows the JSON was not edited
        after you signed it. It does not prove who you are, and it does not prove a human performed the music.
      </p>

      <div className="declare">
        <form
          className="form"
          onSubmit={(event) => {
            event.preventDefault();
          }}
        >
          <label htmlFor="decl-title">
            Title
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
            Artist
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
            Date
            <input
              id="decl-date"
              name="date"
              type="date"
              value={form.date}
              onChange={(event) => update("date", event.target.value)}
            />
          </label>
          <label htmlFor="decl-name">
            Your name
            <input
              id="decl-name"
              name="declarant"
              value={form.declarant}
              autoComplete="name"
              onChange={(event) => update("declarant", event.target.value)}
            />
          </label>

          <fieldset>
            <legend>What are you stating?</legend>
            <label className="choice" htmlFor="decl-ai-none">
              <input
                id="decl-ai-none"
                type="radio"
                name="ai-use"
                checked={form.aiUse === "none"}
                onChange={() => update("aiUse", "none" satisfies AiUse)}
              />
              <span>No generative system produced this recording.</span>
            </label>
            <label className="choice" htmlFor="decl-ai-assist">
              <input
                id="decl-ai-assist"
                type="radio"
                name="ai-use"
                checked={form.aiUse === "assistance"}
                onChange={() => update("aiUse", "assistance" satisfies AiUse)}
              />
              <span>Generative tools assisted, and were not the sole output.</span>
            </label>
          </fieldset>

          {form.aiUse === "assistance" && (
            <>
              <label htmlFor="decl-tools">
                Tools, separated by commas or lines
                <textarea
                  id="decl-tools"
                  name="tools"
                  rows={3}
                  value={form.toolsText}
                  onChange={(event) => update("toolsText", event.target.value)}
                />
              </label>
              <label htmlFor="decl-detail">
                What they were used for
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
            Notes <span className="optional">optional</span>
            <textarea
              id="decl-notes"
              name="notes"
              rows={3}
              value={form.notes}
              onChange={(event) => update("notes", event.target.value)}
            />
          </label>

          <aside className="source-card">
            <h2>Attached file</h2>
            {inspection ? (
              <>
                <p>
                  {inspection.fileName}
                  {inspection.origin === "fixture" ? " · demonstration tone" : ""}
                </p>
                <p className="hash">{inspection.sha256}</p>
              </>
            ) : (
              <p>No file in this session. The declaration can still be written. It simply will not name a hash.</p>
            )}
          </aside>
        </form>

        <div className="outputs">
          <h2>Badge</h2>
          <div className="badge-frame" dangerouslySetInnerHTML={{ __html: inlineSvg }} />
          <div className="row-actions">
            <button type="button" className="button" disabled={!ready} onClick={() => downloadText(svg, fileSlug(document, "svg"), "image/svg+xml")}>
              SVG
            </button>
            <button type="button" className="button" disabled={!ready || busy === "png"} onClick={() => void savePng()}>
              {busy === "png" ? "Drawing…" : "PNG"}
            </button>
          </div>

          <h2>Markdown</h2>
          <textarea className="proof" readOnly value={markdown} aria-label="Markdown declaration" />
          <div className="row-actions">
            <button
              type="button"
              className="button ghost"
              disabled={!ready}
              onClick={() => {
                void copyText(markdown).then((ok) => setCopied(ok ? "md" : null));
                if (!navigator.clipboard) setNotice("Select the Markdown above and copy it manually.");
              }}
            >
              {copied === "md" ? "Copied" : "Copy Markdown"}
            </button>
            <button
              type="button"
              className="button ghost"
              disabled={!ready}
              onClick={() => downloadText(markdown, fileSlug(document, "md"), "text/markdown")}
            >
              Download .md
            </button>
          </div>

          <h2>JSON</h2>
          <textarea className="proof" readOnly value={json} aria-label="JSON declaration" spellCheck={false} />
          <div className="row-actions">
            <button
              type="button"
              className="button ghost"
              disabled={!ready}
              onClick={() => {
                void copyText(json).then((ok) => setCopied(ok ? "json" : null));
              }}
            >
              {copied === "json" ? "Copied" : "Copy JSON"}
            </button>
            <button
              type="button"
              className="button ghost"
              disabled={!ready}
              onClick={() => downloadText(json, fileSlug(document, "json"), "application/json")}
            >
              Download .json
            </button>
          </div>
          {!ready && <p className="fine">Add a title and an artist to enable the downloads.</p>}
          {signatureHolds && verify === "valid" && (
            <p className="verify ok">Checked in this tab: the signature matches this document.</p>
          )}
          {signed && !signatureHolds && (
            <p className="verify">The form changed, so the signature was set aside. Sign again if you want it.</p>
          )}
        </div>
      </div>

      <section className="sign-panel" aria-labelledby="sign-heading">
        <h2 id="sign-heading">Optional signature</h2>
        <p>
          A signature freezes this JSON to a key you create here. Someone with the public key can see that the
          fields were not edited later. The signature covers a canonical form — object keys sorted, signature
          removed — not the exact bytes of the pretty-printed file. Reordering keys does not break it. Changing a
          value does.
        </p>
        <p>
          It does not prove your legal identity, unless that public key is already trusted for some other reason.
          It does not prove a human performed the music. Human Signal never sends the key anywhere. Closing the tab
          drops it unless you exported it.
        </p>
        <div className="row-actions">
          <button type="button" className="button" onClick={() => void makeKey()} disabled={busy === "key"}>
            {key ? "Create another key" : "Create a signing key"}
          </button>
          <button type="button" className="button" onClick={() => void sign()} disabled={!key || !ready || busy === "sign"}>
            {busy === "sign" ? "Signing…" : "Sign this declaration"}
          </button>
        </div>
        {key && (
          <div className="key-box">
            <p>
              Public fingerprint <code>{key.fingerprint}</code>
            </p>
            <div className="row-actions">
              <button
                type="button"
                className="button ghost"
                onClick={() =>
                  downloadText(JSON.stringify(key.publicKeyJwk, null, 2), "human-signal-public-key.json", "application/json")
                }
              >
                Download public key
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
              <span>I understand the private key file can sign any statement, and I will keep it off shared machines.</span>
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
              Download private key
            </button>
          </div>
        )}
        <p className="status" role="status">
          {notice}
        </p>
      </section>
    </article>
  );
}

function fileSlug(document: HumanSignalDocument, extension: string): string {
  const raw = `${document.work.artist}-${document.work.title}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return `human-signal-${raw || "declaration"}.${extension}`;
}
