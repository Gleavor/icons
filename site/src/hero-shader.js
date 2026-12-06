// The hero background: the "Moving gradient" shader from the Gleavor wireframe in Figma (node 2172:455), with its
// parameters unchanged. The studio site (gleavor.com) runs the same loop; keep the two in step.
//
// Until 6 Dec 2026 this site ran the shader through @figma/expressive-components (React). That runtime redraws at
// full screen resolution on every display frame, and grain on top would need a CSS layer with mix-blend-mode:
// overlay, which makes the browser re-blend the whole band on every frame (19 frames per second on a test PC).
// This loop:
// - draws the gradient at RENDER_DENSITY pixels per CSS pixel (it is soft, so a smaller image scaled up looks the same);
// - redraws at most FPS times a second, and only while the band is on screen;
// - draws the grain inside the same canvas, from the same SVG noise and with the same overlay maths and strength as
//   the CSS grain (.hero > .grain), so the page keeps one plain layer over the gradient.
// If anything fails, the canvas goes away and the static gradient and CSS grain underneath stay.
import { setup, render } from "./shaders/CodeComponentId_8ce92017e53431a2f04b3574f4ba7c98f6f55f1e_8358";

const params = {
  intensity: 5,
  gradient: {
    stops: [
      { position: 0, color: { r: 0.5686274766921997, g: 0.7411764860153198, b: 1, a: 1 } },
      { position: 0.5, color: { r: 0.10196078568696976, g: 0.1921568661928177, b: 0.43921568989753723, a: 1 } },
      { position: 1, color: { r: 0.16862745583057404, g: 0.3529411852359772, b: 0.8196078538894653, a: 1 } },
    ],
  },
  gradientBalance: 24,
  material: 3,
  morphSpeed: 1.9499999284744263,
  detail: 0.35999998450279236,
  twist: 3,
  zoom: 34,
  gradientMethod: 1,
  warp: 0.07000000029802322,
  rotationSpeed: 100,
};

const FPS = 30;
const RENDER_DENSITY = 0.6;
const MAX_DPR = 1.5;
// The CSS grain: a 240px tile of SVG noise, white with the noise in alpha, at opacity .75 with mix-blend-mode overlay
const GRAIN_TILE = 240;
const GRAIN_OPACITY = 0.75;
const GRAIN_SVG =
  "<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1.6 -.3'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>";

// Scales the low-resolution gradient up to the canvas and lays the grain over it with the overlay blend of
// CSS (backdrop c, white source at alpha a: c + a * (min(2c, 1) - c)).
const POST = /* wgsl */ `
@group(0) @binding(0) var scene: texture_2d<f32>;
@group(0) @binding(1) var smp: sampler;
@group(0) @binding(2) var grain: texture_2d<f32>;
@group(0) @binding(3) var<uniform> opacity: vec4f;
struct Out { @builtin(position) pos: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> Out {
  var p = array<vec2f, 3>(vec2f(-1.0, -1.0), vec2f(3.0, -1.0), vec2f(-1.0, 3.0));
  var o: Out;
  o.pos = vec4f(p[i], 0.0, 1.0);
  o.uv = p[i] * vec2f(0.5, -0.5) + vec2f(0.5, 0.5);
  return o;
}
@fragment fn fs(v: Out) -> @location(0) vec4f {
  let c = textureSample(scene, smp, v.uv);
  let base = c.rgb / max(c.a, 0.0001);
  let size = vec2i(textureDimensions(grain));
  let a = textureLoad(grain, vec2i(v.pos.xy) % size, 0).a * opacity.x;
  let rgb = base + a * (min(2.0 * base, vec3f(1.0)) - base);
  return vec4f(rgb * c.a, c.a);
}`;

let gpu = null;
function getGpu() {
  gpu ??= (async () => {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) return null;
    const device = await adapter.requestDevice();
    const format = navigator.gpu.getPreferredCanvasFormat();
    const module = device.createShaderModule({ code: POST });
    const pipeline = device.createRenderPipeline({
      layout: "auto",
      vertex: { module, entryPoint: "vs" },
      fragment: { module, entryPoint: "fs", targets: [{ format }] },
      primitive: { topology: "triangle-list" },
    });
    const sampler = device.createSampler({ magFilter: "linear", minFilter: "linear" });
    const opacity = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(opacity, 0, new Float32Array([GRAIN_OPACITY, 0, 0, 0]));
    const img = new Image();
    img.src = "data:image/svg+xml," + encodeURIComponent(GRAIN_SVG);
    await img.decode();
    return { device, format, pipeline, sampler, opacity, img, grains: new Map() };
  })().catch(() => null);
  return gpu;
}

// The noise tile at the canvas's pixel density, made once per density
async function grainTexture(g, px) {
  if (!g.grains.has(px)) {
    g.grains.set(px, (async () => {
      const c = new OffscreenCanvas(px, px);
      c.getContext("2d").drawImage(g.img, 0, 0, px, px);
      const bitmap = await createImageBitmap(c);
      const tex = g.device.createTexture({
        size: [px, px],
        format: "rgba8unorm",
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
      });
      g.device.queue.copyExternalImageToTexture({ source: bitmap }, { texture: tex }, [px, px]);
      return tex;
    })());
  }
  return g.grains.get(px);
}

// Renders the shader into `el` while it is near the viewport; marks the band (el's parent) .live once drawn,
// which hides the CSS grain.
export async function watchShader(el) {
  const g = await getGpu();
  if (!g) return;
  const { device } = g;
  const band = el.parentElement;
  const canvas = document.createElement("canvas");
  canvas.className = "shader-canvas";
  const context = canvas.getContext("webgpu");
  if (!context) return;
  context.configure({ device, format: g.format, alphaMode: "premultiplied" });

  const frame = { state: {}, params, time: 0, output: null };
  let scene = null, grain = null, bindGroup = null, sized = false, failed = false;
  let raf = 0, last = 0, prev = 0, running = false, io = null, ro = null;

  const stop = () => { running = false; cancelAnimationFrame(raf); };
  const fail = () => {
    if (failed) return;
    failed = true;
    stop();
    io?.disconnect();
    ro?.disconnect();
    canvas.remove();
    band?.classList.remove("live");
  };

  const resize = async () => {
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const sw = Math.max(1, Math.round(w * RENDER_DENSITY)), sh = Math.max(1, Math.round(h * RENDER_DENSITY));
    if (!scene || scene.width !== sw || scene.height !== sh) {
      scene?.destroy();
      scene = device.createTexture({
        size: [sw, sh],
        format: "rgba8unorm",
        usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
      });
      frame.output = scene;
    }
    grain = await grainTexture(g, Math.round(GRAIN_TILE * dpr));
    bindGroup = device.createBindGroup({
      layout: g.pipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: scene.createView() },
        { binding: 1, resource: g.sampler },
        { binding: 2, resource: grain.createView() },
        { binding: 3, resource: { buffer: g.opacity } },
      ],
    });
    sized = true;
    if (!running) draw();
  };

  const draw = () => {
    if (!sized || failed) return;
    try {
      render(device, frame);
      const encoder = device.createCommandEncoder();
      const pass = encoder.beginRenderPass({
        colorAttachments: [{ view: context.getCurrentTexture().createView(), loadOp: "clear", storeOp: "store", clearValue: { r: 0, g: 0, b: 0, a: 0 } }],
      });
      pass.setPipeline(g.pipeline);
      pass.setBindGroup(0, bindGroup);
      pass.draw(3);
      pass.end();
      device.queue.submit([encoder.finish()]);
      if (!canvas.isConnected) {
        el.appendChild(canvas);
        band?.classList.add("live");
      }
    } catch {
      fail();
    }
  };

  const tick = (now) => {
    if (!running) return;
    raf = requestAnimationFrame(tick);
    if (now - last < 1000 / FPS - 4) return;
    // The clock only moves while the band is drawn, and never jumps after a pause
    frame.time += Math.min(now - (prev || now), 100);
    prev = now;
    last = now;
    draw();
  };
  const start = () => {
    if (running || failed) return;
    running = true;
    prev = 0;
    raf = requestAnimationFrame(tick);
  };

  try {
    setup(device, frame);
  } catch {
    return;
  }
  device.addEventListener?.("uncapturederror", fail);
  device.lost.then(fail);

  ro = new ResizeObserver(() => { resize().catch(fail); });
  ro.observe(el);
  io = new IntersectionObserver(([entry]) => (entry.isIntersecting ? start() : stop()), { rootMargin: "200px 0px" });
  io.observe(el);
}
