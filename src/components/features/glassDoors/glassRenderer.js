import imagekitLoader from "@/lib/imagekitLoader";
import { SHARDS, photoRect, shardBounds } from "@/lib/glassShards";
import { SHARD, VERTEX } from "./glassShaders";

const MARGIN = 40; // جای سایه و بلند شدنِ تکه‌ها دورِ صفحه؛ با .canvas در CSS یکی است
const FLASH_SECONDS = 0.9;

function program(gl, fragment) {
  const p = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(p, shader);
  }
  gl.bindAttribLocation(p, 0, "aPos");
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`glass shader: ${gl.getProgramInfoLog(p)}`);
  const uniforms = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
    const name = gl.getActiveUniform(p, i).name.replace("[0]", "");
    uniforms[name] = gl.getUniformLocation(p, name);
  }
  return { p, u: uniforms };
}

function texture(gl) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  return t;
}

const loadPhoto = (src) => new Promise((resolve, reject) => {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => resolve(img);
  img.onerror = reject;
  img.src = imagekitLoader({ src, width: 1080, quality: 85 });
});

/** گوشه‌ی شفاف یعنی عکس بی‌زمینه است */
function isCutout(img) {
  const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d");
  ctx.drawImage(img, 0, 0);
  return ctx.getImageData(0, 0, 1, 1).data[3] < 10;
}

/** نام‌ها روی یک بافت، دقیقاً جای SVGهای HTML: خط‌ها در کانالِ قرمز، نقطه‌ها در سبز */
function drawNames(labels, w, h, dpr) {
  const sheet = Object.assign(document.createElement("canvas"), { width: Math.round(w * dpr), height: Math.round(h * dpr) });
  const ctx = sheet.getContext("2d");
  ctx.fillRect(0, 0, sheet.width, sheet.height);
  ctx.globalCompositeOperation = "lighter";
  for (const el of labels) {
    const svg = el.querySelector("svg");
    if (!svg) continue; // نامِ بی‌طرح همان متنِ HTML می‌ماند
    const [lines, dots] = svg.querySelectorAll("path");
    const box = svg.viewBox.baseVal;
    const k = el.offsetHeight / box.height;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.translate(el.offsetLeft + el.offsetWidth / 2, el.offsetTop + el.offsetHeight / 2);
    ctx.rotate(((parseFloat(getComputedStyle(el).rotate) || 0) * Math.PI) / 180);
    ctx.scale(k, k);
    ctx.translate(-box.x - box.width / 2, -box.y - box.height / 2);
    ctx.lineWidth = lines.getAttribute("stroke-width");
    ctx.miterLimit = 6;
    ctx.strokeStyle = "#f00";
    ctx.stroke(new Path2D(lines.getAttribute("d")));
    ctx.fillStyle = "#0f0";
    ctx.fill(new Path2D(dots.getAttribute("d")));
  }
  return sheet;
}

/** رنگِ تم (#rrggbb) برای شیدر */
const themeColor = (el, name) => {
  const hex = getComputedStyle(el).getPropertyValue(name).trim();
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255 || 0);
};

/**
 * شیشه را روی canvas می‌کشد. پیوندها و نام‌ها HTML می‌مانند؛ این فقط تصویر است.
 * اگر WebGL2 نباشد یا عکسی نرسد onReady صدا نمی‌شود و نسخه‌ی CSS سر جایش می‌ماند.
 * @returns تابعِ پاک‌سازی
 */
export function mountGlass({ slab, canvas, doors, onReady, onLost }) {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return () => {};

  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const links = [...slab.querySelectorAll("[data-shard]")];
  const labels = links.map((a) => a.querySelector("[data-label]"));
  const abort = new AbortController();
  const on = (el, type, fn) => el.addEventListener(type, fn, { signal: abort.signal, passive: true });

  const shards = doors.map((door, i) => ({ door, slot: i, hover: 0, target: 0, flash: 0, photo: null, aspect: 1 }));
  const light = { x: 0, y: 0 };
  let pointer = null;
  let split = still ? 1 : 0; // شیشه یکپارچه می‌آید و با دیده‌شدن از هم باز می‌شود
  let size = null;
  let frame = 0;
  let last = 0;
  let time = 0;
  let visible = false;
  let ready = false;

  let glass;
  try {
    glass = program(gl, SHARD);
  } catch (err) {
    console.error(err);
    return () => {};
  }

  const names = texture(gl);
  const ink = themeColor(slab, "--color-primary");
  const accent = themeColor(slab, "--color-secondary");

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const measure = () => {
    const w = slab.clientWidth;
    const h = slab.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, w < 768 ? 2 : 1.5);
    canvas.width = Math.round((w + MARGIN * 2) * dpr);
    canvas.height = Math.round((h + MARGIN * 2) * dpr);
    // unit: ریزیِ بافت و ضخامتِ لبه با اندازه‌ی صفحه؛ موبایل نازک‌تر، نه نصفِ دسکتاپ
    size = { w, h, dpr, unit: Math.min(1, Math.max(0.55, w / 1200)) };
    const layout = window.matchMedia("(max-width: 767px)").matches ? SHARDS.tall : SHARDS.wide;
    shards.forEach((s, i) => {
      s.points = layout[s.slot].map(([x, y]) => [x * w, y * h]);
      s.bounds = shardBounds(s.points);
      s.pivot = [s.bounds.cx, s.bounds.cy];
      s.flat = new Float32Array(s.points.flat());
      s.band = labels[i].offsetHeight;
      s.name = [labels[i].offsetLeft, labels[i].offsetLeft + labels[i].offsetWidth];
    });
    gl.bindTexture(gl.TEXTURE_2D, names);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, drawNames(labels, w, h, dpr));
    gl.generateMipmap(gl.TEXTURE_2D);
    light.x = w * 0.3;
    light.y = h * 0.25;
  };

  const drawShard = (s, shadow) => {
    const { u } = glass;
    const { w, h, unit } = size;
    const cx = w / 2;
    const cy = h / 2;
    const away = Math.hypot(s.pivot[0] - cx, s.pivot[1] - cy);
    const push = split * 2 * unit + s.hover * 5 * unit;
    const shift = [((s.pivot[0] - cx) / away) * push, ((s.pivot[1] - cy) / away) * push - s.hover * 7 * unit];
    const scale = 1 + s.hover * 0.018;
    s.transform = `translate(${shift[0].toFixed(2)}px, ${shift[1].toFixed(2)}px) scale(${scale.toFixed(4)})`;

    const rect = photoRect(s.bounds, s.aspect, s.door);

    gl.bindTexture(gl.TEXTURE_2D, s.photo);
    gl.uniform2fv(u.uPoly, s.flat);
    gl.uniform2f(u.uPivot, ...s.pivot);
    gl.uniform2f(u.uShift, ...shift);
    gl.uniform1f(u.uScale, scale);
    gl.uniform1f(u.uHover, s.hover);
    gl.uniform1f(u.uShadow, shadow);
    gl.uniform4f(u.uRect, rect.left, rect.top, rect.width, rect.height);
    gl.uniform2f(u.uName, ...s.name);
    gl.uniform1f(u.uBand, s.band);
    gl.uniform1f(u.uCutout, s.cutout ? 1 : 0);
    gl.uniform1f(u.uWhole, s.door.whole ? 1 : 0);
    gl.uniform1f(u.uFlash, s.flash);
    // فقط محدوده‌ی همین تکه (به‌اضافه‌ی حاشیه‌ی سایه) رنگ می‌شود
    const { dpr } = size;
    const pad = shadow ? MARGIN : MARGIN / 2;
    const { left, top, width, height } = s.bounds;
    gl.scissor(
      Math.floor((left - pad + MARGIN) * dpr),
      Math.floor(canvas.height - (top + height + pad + MARGIN) * dpr),
      Math.ceil((width + pad * 2) * dpr),
      Math.ceil((height + pad * 2) * dpr),
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const draw = () => {
    if (!size || !ready) return;
    const { w, h, dpr, unit } = size;
    const { u } = glass;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.SCISSOR_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(glass.p);
    gl.uniform1i(u.uPhoto, 0);
    gl.uniform1i(u.uText, 1);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, names);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform3fv(u.uInk, ink);
    gl.uniform3fv(u.uAccent, accent);
    gl.uniform2f(u.uCanvas, canvas.width / dpr, canvas.height / dpr);
    gl.uniform1f(u.uDpr, dpr);
    gl.uniform1f(u.uMargin, MARGIN);
    gl.uniform2f(u.uSize, w, h);
    gl.uniform1f(u.uGap, split * 5 * unit);
    gl.uniform1f(u.uBevel, 1 + split * 2.5 * unit);
    gl.uniform1f(u.uUnit, unit);
    gl.uniform2f(u.uLight, light.x, light.y);
    gl.uniform1f(u.uSweep, still ? -1 : ((time / 7) % 1) * 2.4 - 0.4);

    shards.forEach((s) => drawShard(s, 0.2));
    // تکه‌ی بلندشده آخر کشیده می‌شود و سایه‌اش روی همسایه‌ها می‌افتد
    [...shards].sort((a, b) => a.hover - b.hover).forEach((s) => {
      if (s.hover > 0.01) drawShard(s, 0.3 * s.hover);
      drawShard(s, 0);
    });
    shards.forEach((s, i) => { labels[i].style.transform = s.transform; });
  };

  const step = (now) => {
    frame = requestAnimationFrame(step);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    time += dt;
    split += (1 - split) * (1 - Math.exp(-dt * 5));
    for (const s of shards) {
      // با رسیدنِ نشانگر یک بار برقِ نور از روی همان تکه می‌گذرد
      s.flash = s.target ? Math.min(1, s.flash + dt / FLASH_SECONDS) : 0;
      s.hover += (s.target - s.hover) * (1 - Math.exp(-dt * (s.target ? 9 : 6)));
    }
    const goal = pointer || {
      x: size.w * (0.5 + 0.55 * Math.sin(time * 0.55)),
      y: size.h * (0.45 + 0.42 * Math.sin(time * 0.83 + 1)),
    };
    const ease = 1 - Math.exp(-dt * (pointer ? 8 : 2.5));
    light.x += (goal.x - light.x) * ease;
    light.y += (goal.y - light.y) * ease;
    draw();
  };

  const run = () => {
    cancelAnimationFrame(frame);
    if (!ready || !size) return;
    if (still) {
      shards.forEach((s) => { s.hover = s.target; });
      draw();
    } else if (visible) {
      last = performance.now();
      frame = requestAnimationFrame(step);
    }
  };

  links.forEach((a, i) => {
    const set = (value) => () => { shards[i].target = value; if (still) run(); };
    on(a, "pointerenter", set(1));
    on(a, "pointerleave", set(0));
    on(a, "pointercancel", set(0));
    on(a, "focus", () => { if (a.matches(":focus-visible")) set(1)(); });
    on(a, "blur", set(0));
  });
  on(slab, "pointermove", (e) => {
    const box = slab.getBoundingClientRect();
    pointer = { x: e.clientX - box.left, y: e.clientY - box.top };
  });
  on(slab, "pointerleave", () => { pointer = null; });
  on(canvas, "webglcontextlost", () => { ready = false; cancelAnimationFrame(frame); onLost(); });

  const resize = new ResizeObserver(() => { measure(); run(); });
  resize.observe(slab);
  const seen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; run(); }, { threshold: 0.2 });
  seen.observe(slab);

  Promise.all(shards.map(async (s) => {
    const img = await loadPhoto(s.door.image);
    if (abort.signal.aborted) return;
    s.aspect = img.naturalHeight / img.naturalWidth;
    s.cutout = isCutout(img);
    s.photo = texture(gl);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
  })).then(() => {
    if (abort.signal.aborted) return;
    ready = true;
    draw();
    onReady();
    run();
  }, () => {}); // عکسی نرسید → نسخه‌ی CSS می‌ماند

  return () => {
    abort.abort();
    resize.disconnect();
    seen.disconnect();
    cancelAnimationFrame(frame);
    labels.forEach((el) => { el.style.transform = ""; });
    shards.forEach((s) => gl.deleteTexture(s.photo));
    gl.deleteTexture(names);
    gl.deleteBuffer(quad);
    gl.deleteProgram(glass.p);
  };
}
