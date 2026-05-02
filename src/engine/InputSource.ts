// Unified input: either webcam (getUserMedia) or an uploaded video file.
// Each frame, update() copies the current video frame into a GL texture
// sized to the engine's render dimensions.

export type InputKind = "webcam" | "file";

export class InputSource {
  readonly gl: WebGL2RenderingContext;
  readonly width: number;
  readonly height: number;
  readonly texture: WebGLTexture;
  private video: HTMLVideoElement;
  private kind: InputKind = "webcam";
  private lastReadyState = 0;

  constructor(gl: WebGL2RenderingContext, width: number, height: number) {
    this.gl = gl;
    this.width = width;
    this.height = height;
    const tex = gl.createTexture();
    if (!tex) throw new Error("createTexture failed");
    gl.bindTexture(gl.TEXTURE_2D, tex);
    // Allocate storage now so first frames before video is ready don't crash samplers.
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.texture = tex;

    const v = document.createElement("video");
    v.autoplay = true;
    v.muted = true;
    v.playsInline = true;
    v.crossOrigin = "anonymous";
    this.video = v;
  }

  async useWebcam() {
    this.kind = "webcam";
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: this.width }, height: { ideal: this.height }, facingMode: "user" },
      audio: false,
    });
    this.video.srcObject = stream;
    await this.video.play().catch(() => {});
  }

  async useFile(file: File | Blob) {
    this.kind = "file";
    const url = URL.createObjectURL(file);
    this.video.srcObject = null;
    this.video.src = url;
    this.video.loop = true;
    await this.video.play().catch(() => {});
  }

  // Upload current frame to the GL texture. Returns false if no fresh frame.
  update(): boolean {
    const v = this.video;
    if (v.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return false;
    // Skip duplicate uploads when video hasn't advanced.
    if (v.readyState === this.lastReadyState && v.currentTime === 0) return false;
    this.lastReadyState = v.readyState;
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    // Don't flip on upload. The pipeline's final blit to the canvas inverts Y
    // once to convert FBO bottom-up coords to screen top-down — flipping here
    // would double-flip and present the image upside down.
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v);
    } catch (e) {
      // Some browsers reject texImage2D from a not-yet-ready video; skip silently.
      return false;
    }
    return true;
  }
}
