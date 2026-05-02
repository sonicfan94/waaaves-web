// Minimal WebGL2 shader program wrapper. Compiles vertex + fragment, caches
// uniform locations, exposes typed setters used by the pipeline.

export class Program {
  readonly gl: WebGL2RenderingContext;
  readonly handle: WebGLProgram;
  private uniformLocs = new Map<string, WebGLUniformLocation | null>();
  private warnedMissing = new Set<string>();

  constructor(gl: WebGL2RenderingContext, vertSrc: string, fragSrc: string, label = "program") {
    this.gl = gl;
    const vert = compileShader(gl, gl.VERTEX_SHADER, vertSrc, label + ".vert");
    const frag = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc, label + ".frag");
    const prog = gl.createProgram();
    if (!prog) throw new Error("createProgram failed");
    gl.attachShader(prog, vert);
    gl.attachShader(prog, frag);
    gl.bindAttribLocation(prog, 0, "aPosition");
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog) ?? "";
      gl.deleteProgram(prog);
      throw new Error(`Link failed (${label}): ${log}`);
    }
    gl.deleteShader(vert);
    gl.deleteShader(frag);
    this.handle = prog;
  }

  use() { this.gl.useProgram(this.handle); }

  loc(name: string): WebGLUniformLocation | null {
    if (this.uniformLocs.has(name)) return this.uniformLocs.get(name)!;
    const l = this.gl.getUniformLocation(this.handle, name);
    this.uniformLocs.set(name, l);
    if (!l && !this.warnedMissing.has(name)) {
      this.warnedMissing.add(name);
      // Driver will optimize out unused uniforms; this is informational only.
    }
    return l;
  }

  // Typed setters
  uf(name: string, v: number)              { const l = this.loc(name); if (l) this.gl.uniform1f(l, v); }
  ui(name: string, v: number)              { const l = this.loc(name); if (l) this.gl.uniform1i(l, v | 0); }
  uf2(name: string, x: number, y: number)  { const l = this.loc(name); if (l) this.gl.uniform2f(l, x, y); }
  uf3(name: string, x: number, y: number, z: number) { const l = this.loc(name); if (l) this.gl.uniform3f(l, x, y, z); }
  uf4(name: string, x: number, y: number, z: number, w: number) { const l = this.loc(name); if (l) this.gl.uniform4f(l, x, y, z, w); }
  ufv2(name: string, v: readonly [number, number]) { this.uf2(name, v[0], v[1]); }
  ufv3(name: string, v: readonly [number, number, number]) { this.uf3(name, v[0], v[1], v[2]); }
  ufv4(name: string, v: readonly [number, number, number, number]) { this.uf4(name, v[0], v[1], v[2], v[3]); }

  // Bind a texture to a unit and set the corresponding sampler uniform.
  uTex(name: string, unit: number, tex: WebGLTexture | null) {
    this.gl.activeTexture(this.gl.TEXTURE0 + unit);
    this.gl.bindTexture(this.gl.TEXTURE_2D, tex);
    this.ui(name, unit);
  }
}

function compileShader(gl: WebGL2RenderingContext, type: number, src: string, label: string): WebGLShader {
  const sh = gl.createShader(type);
  if (!sh) throw new Error("createShader failed");
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh) ?? "";
    gl.deleteShader(sh);
    throw new Error(`Shader compile failed (${label}):\n${log}\n--- source ---\n${numberLines(src)}`);
  }
  return sh;
}

function numberLines(s: string): string {
  return s.split("\n").map((line, i) => `${(i + 1).toString().padStart(4, " ")}  ${line}`).join("\n");
}
