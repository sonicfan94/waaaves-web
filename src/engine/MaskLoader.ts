// Loads PNG/JPG mask images from /masks/ into GL textures usable by Pipeline.

export interface LoadedMask { name: string; texture: WebGLTexture; }

const MASK_FILES = [
  { name: "rectangle",         file: "rectangleMask1.png" },
  { name: "rectangle beveled", file: "rectangleMaskBeveled.png" },
  { name: "heart",             file: "heartMask.png" },
  { name: "septagram",         file: "septagram2.jpg" },
  { name: "mandelbrot",        file: "mandelbrotMask1.jpg" },
];

function makeTexture(gl: WebGL2RenderingContext, img: HTMLImageElement): WebGLTexture {
  const t = gl.createTexture();
  if (!t) throw new Error("createTexture failed");
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const i = new Image();
    i.crossOrigin = "anonymous";
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error("Image load failed: " + url));
    i.src = url;
  });
}

export async function loadAllMasks(gl: WebGL2RenderingContext): Promise<LoadedMask[]> {
  const out: LoadedMask[] = [];
  for (const { name, file } of MASK_FILES) {
    try {
      const img = await loadImage("/masks/" + file);
      out.push({ name, texture: makeTexture(gl, img) });
    } catch {
      // skip missing masks silently — Pipeline already has a white fallback
    }
  }
  return out;
}
