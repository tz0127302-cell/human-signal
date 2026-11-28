# Human Signal

A transparency sheet for a file you already have — measurements, tags, and a statement you write yourself. It does not detect AI-generated music, and it will not pretend to.

[中文简介](#中文简介)

![Human Signal open on the inspect sheet](docs/images/home.png)

*The built app, 28 November 2026. The countdown is computed in the browser from the calendar date 9 December 2026.*

Load a file, or the original three-second test tone, and the page writes a session sheet. Nothing is uploaded.

![Inspection of the built-in test tone: waveform, log spectrogram, tags, and six signals with limits](docs/images/sheet.png)

*That sheet is the built-in test tone: a sine chord synthesized in the page and tagged “Synthetic fixture.” It is not a song, and the numbers describe the tone only.*

![A Human-Made declaration: form, badge, Markdown, and signed JSON](docs/images/declare.png)

*The same tone, declared as human-directed work that used generative tools only as assistance. The JSON is signed in the browser. The badge says what that is not: a detection result, or a certificate.*

**Live demo:** [https://tz0127302-cell.github.io/human-signal/](https://tz0127302-cell.github.io/human-signal/) once GitHub Pages is enabled for this repository. The deploy workflow is in `.github/workflows/pages.yml`. In the repository settings, set Pages to deploy from GitHub Actions.

## What it is for

Tidal will start rejecting and removing tracks it decides are wholly AI-generated on 9 December 2026 — on the order of 29 million tracks, with appeals, because false positives are a real risk. Musicians in that week need a way to say what they know about their own work, and a way to look at a file without a machine declaring them guilty or innocent.

Human Signal is that look, and that statement. It is a browser-only toolkit. There is no account, no analytics, and no network call on the path that inspects a file or writes a declaration. The policy page is a reading list of ordinary links.

The interface is in English and Simplified Chinese. A control in the header reads **English / 中文**. The choice is saved in this browser. On a first visit, a browser language starting with `zh` opens in Chinese.

界面有英文和简体中文。页眉的 **English / 中文** 可以切换，选择会记在这个浏览器里。第一次打开时，如果浏览器语言以 `zh` 开头，默认是中文。截图见 `docs/images/zh-inspect.png`、`zh-sheet.png`、`zh-declare.png`、`zh-policy.png`。

## Features

- Drop or choose an audio file (MP3, WAV, FLAC, M4A, Ogg, and whatever else the browser can decode). A button loads a short original test tone, and another downloads that tone as WAV, so the app ships with no copyrighted music.
- Session sheet: waveform, log-frequency spectrogram, duration, sample rate, channels, file size, container format, bit depth when the header has it, and a SHA-256 of the bytes.
- Tags from ID3v2, ID3v1, Vorbis and Opus comments, MP4 `ilst`, WAVE INFO, and AIFF `NAME` / `AUTH` / `ANNO`. Phrases such as “AI generated,” and distinctive generator names (Suno, Udio, AIVA, and others), are marked as a **string match**. Ordinary words such as “audio” and “studio” are not.
- Six signals, each with a reading and a limit: silence, clipping, peak, level (RMS and crest), repetition of the loudness envelope, and spectral flatness. They are measurements. They are not a vote.
- A Human-Made declaration: title, artist, date, your name, and either “no generative system produced this” or “tools assisted, and were not the sole output.” The page emits an SVG badge, a PNG of that badge, a Markdown snippet, and a JSON document (`humanSignal` 1.0.0, `kind: "self-attestation"`).
- Optional ECDSA P-256 signature via Web Crypto. The private key stays in the tab unless you export it. The signature shows that this exact canonical JSON was signed by the holder of the key. It does not prove your legal identity, and it does not prove a human performed the music. Editing the form drops the signature.
- A sourced explainer of the Tidal change: the date, wholly generated versus assisted, the figures Tidal and the press actually published, Ircam Amplify plus metadata, and the appeal path. No extra statistics.

## Methodology and limitations

Decoding uses the browser’s built-in decoder. If a browser cannot open a file, tags are still shown when the container could be read, and the signals are left blank rather than invented.

| Signal | What is measured | What it cannot say |
| --- | --- | --- |
| Silence | Share of sample-frames under −60 dBFS on every channel | Rests, fades, and field recordings are silence too. The threshold is ours. |
| Clipping | Share of frames at or above 0.99 on any channel | Loud masters and intentional distortion do this. It is not a generator fingerprint. |
| Peak | Maximum absolute sample, in dBFS | Headroom in this decoded file. Not authorship. |
| Level | RMS of the mono average, and the gap up to the true peak | Not ITU-R BS.1770. No K-weighting, no gate. Mastering sets it. |
| Repetition | Best normalized correlation of a 20 ms loudness envelope, lags from 0.4 s to at most 16 s | Choruses, drum loops, and ostinatos all score high. Below 0.45 the lag is not named. A flat envelope is reported as flat. |
| Spectral flatness | Geometric mean over arithmetic mean of an FFT magnitude, Hann frames of 2,048 samples, silent frames skipped | Timbre. A snare and a flute sit far apart. Neither position identifies the author. |

Spectrum, flatness, and repetition use at most the first 120 seconds. Peak, silence, clipping, and level use the whole file. The spectrogram is the same window, drawn on a log frequency axis from about 40 Hz, with contrast stretched so a quiet file still shows a shape.

Tag matching is a list of phrases and product names. A hit means those letters were in a tag someone wrote. Tags are easy to add and easy to strip. A miss means nothing about who made the music.

The signature canonicalizes JSON with sorted keys and omits the signature field (`json-sorted-keys-v1`). It is not a claim over the pretty-printed bytes, so reordering keys does not break a check, and changing a value does.

## The week of 9 December 2026

Starting that day, Tidal’s support notice says any wholly AI-generated track submitted to the service will be rejected and removed. The Verge, TechCrunch, and Pitchfork reported a deletion on the order of 29 million songs. Tidal has said tracks made with AI assistance, where AI is not the sole output, stay; that metadata claiming a track was generated solely with AI is grounds for rejection; and that detection uses Ircam Amplify together with metadata. Pitchfork quoted a Tidal spokesperson: false positives are an inherent risk, and there is an appeal. Pitchfork also noted that the detector’s advertised 1 percent false-positive rate, applied to 29 million removals, is somewhere close to 290,000 songs — their arithmetic, not a count Tidal published.

The in-app page states this more carefully, with the links. Read Tidal’s own policy before relying on a paraphrase. This repository does not add figures of its own.

## Citations

- [Tidal Support, “AI Policy”](https://support.tidal.com/hc/en-us/articles/48031883413521-AI-Policy) — updated 24 November 2026. The removal notice and the appeal form.
- [Tidal magazine, “AI Music Is Banned”](https://tidal.com/magazine/article/ai-music-is-banned/1-99745) — Tidal’s own essay.
- [Emma Roth, The Verge, 24 November 2026](https://www.theverge.com/entertainment/1041362/tidal-ai-music-ban) — 29 million deletions, the daily rejection estimate, 43 percent of recent deliveries, 96 percent with zero plays, Ircam Amplify, and the assisted-work exception.
- [TechCrunch, 24 November 2026](https://techcrunch.com/2026/11/24/tidal-to-ban-and-remove-millions-of-ai-generated-tracks-as-ai-slop-inundates-music-streaming/) — corroborates the date, the scale, the 43 percent figure, metadata rejection, and the assisted-work exception.
- [Jazz Monroe, Pitchfork, 24 November 2026](https://pitchfork.com/story/tidal-bans-ai-songs/) — the false-positive arithmetic and the spokesperson on appeals.

## Run locally

Node 20 or newer.

```bash
npm install
npm run dev
```

```bash
npm test
npm run build
npm run preview
```

`npm run build` typechecks, then builds. Set `VITE_BASE=/human-signal/` for a project-site deploy; the Pages workflow does this. A local preview uses `/`.

Inspect and Declare do not need a network. Fonts are bundled. The policy page only links out.

## Contributing

Issues and small pull requests are welcome. Two rules:

1. Do not add a verdict, a probability, a certificate, or a score that a track is or is not AI-generated. A new measurement needs a plain-language limit printed beside it.
2. Do not invent statistics about Tidal, detectors, or the catalog. Quote a source, or leave the number out.

Keep the audio on the client. Do not add telemetry.

## License

[MIT](LICENSE). Fraunces, Newsreader, and IBM Plex Mono are used under the SIL Open Font License via `@fontsource`.

## 中文简介

Human Signal 是一个只在浏览器里运行的透明工具，给这段时间里的音乐人和听众用。它**不会**判断一首曲子是不是 AI 生成的，也不给概率、分数或证书。Tidal 将于 2026 年 12 月 9 日起拒绝并下架它判定为完全由 AI 生成的曲目（报道中的规模约为 2900 万首）；AI 仅作辅助、且并非唯一产出的作品仍然允许。检测会出错，平台自己也保留申诉，所以这个工具只做两件事：把文件愿意透露的信息摊开，以及让你自己写下声明。

你可以在本地打开 mp3、wav、flac、m4a、ogg（以浏览器能解码的为准），查看波形、频谱、时长、采样率、声道、文件大小、标签，以及静音比例、削波、峰值、电平、重复程度、频谱平坦度。每一项都写明它在量什么、不能说明什么。若标签里出现常见的生成器名称或 “AI generated” 一类字样，页面会标成**字符串匹配**，不是鉴定结论。

你也可以填写一份「人工作品」自述（曲名、艺人、日期、是否使用过生成式工具作辅助），导出 SVG / PNG 徽章、Markdown 和 JSON。可选：在浏览器里用 Web Crypto 生成密钥并为 JSON 签名。签名只表示这份文本在签署后没有被改动。它不能证明你的法律身份，也不能证明音乐出自人手。检查和声明都不需要联网，也没有账号。
