// Records the canvas to a .webm via MediaRecorder + canvas.captureStream().

export class Recorder {
  private canvas: HTMLCanvasElement;
  private mediaRecorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
  }

  get isRecording(): boolean {
    return this.mediaRecorder?.state === "recording";
  }

  start(fps = 30): boolean {
    if (this.isRecording) return false;
    const stream = this.canvas.captureStream(fps);
    const mime = pickMime();
    if (!mime) {
      console.error("No supported MediaRecorder mime type");
      return false;
    }
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 });
    this.chunks = [];
    rec.ondataavailable = (e) => { if (e.data.size > 0) this.chunks.push(e.data); };
    rec.onstop = () => this.download();
    rec.start(250);
    this.mediaRecorder = rec;
    return true;
  }

  stop() {
    if (!this.isRecording) return;
    this.mediaRecorder?.stop();
  }

  private download() {
    const blob = new Blob(this.chunks, { type: this.mediaRecorder?.mimeType ?? "video/webm" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const ext = blob.type.includes("mp4") ? "mp4" : "webm";
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    a.href = url;
    a.download = `waaaves-${stamp}.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.chunks = [];
    this.mediaRecorder = null;
  }
}

function pickMime(): string | null {
  const candidates = [
    "video/mp4;codecs=h264",
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
  ];
  for (const m of candidates) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m)) return m;
  }
  return null;
}
