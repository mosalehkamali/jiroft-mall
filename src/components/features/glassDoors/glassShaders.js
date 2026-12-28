/** شیدرِ یک تکه‌ی شیشه (WebGL2). glassRenderer.js آن را اجرا می‌کند. */

export const VERTEX = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

/* همه‌ی اندازه‌ها پیکسلِ CSS و y رو به پایین است. */
export const SHARD = `#version 300 es
precision highp float;
uniform vec2 uCanvas, uSize, uPivot, uShift, uLight;
uniform float uDpr, uMargin, uScale, uGap, uBevel, uHover, uShadow, uUnit, uSweep, uFlash, uWhole, uCutout, uBand;
uniform vec2 uPoly[4];
uniform vec4 uRect; // x, y, w, h
uniform vec3 uInk, uAccent;
uniform vec2 uName; // دو سرِ افقیِ نام
uniform sampler2D uPhoto, uText;
out vec4 color;

/* فاصله تا لبه (داخل مثبت) و جهتِ بیرون. تکه محدب و ساعت‌گرد است، پس کمینه‌ی فاصله از چهار خط کافی است. */
vec3 edge(vec2 p) {
  vec3 best = vec3(1e9, 0.0, 0.0);
  for (int i = 0; i < 4; i++) {
    vec2 a = uPoly[i], e = normalize(uPoly[(i + 1) % 4] - a);
    vec2 inward = vec2(-e.y, e.x);
    float d = dot(p - a, inward);
    if (d < best.x) best = vec3(d, -inward);
  }
  return best;
}
/* دیوارِ استودیو پشتِ عکس */
vec3 backdrop(vec2 p) {
  float glow = exp(-dot((p - uPivot) / uSize * vec2(1.6, 1.3), (p - uPivot) / uSize * vec2(1.6, 1.3)) * 5.0);
  return mix(vec3(0.835, 0.862, 0.882), vec3(0.965, 0.974, 0.980), glow);
}
vec3 scene(vec2 p, float blur) {
  vec2 uv = (p - uRect.xy) / uRect.zw;
  // لبه‌ی عکس‌های زمینه‌خاکستری در دیوار محو می‌شود
  float m = smoothstep(0.0, 0.08, uv.x) * smoothstep(1.0, 0.92, uv.x);
  m *= mix(smoothstep(-0.01, 0.02, uv.y), smoothstep(0.0, 0.08, uv.y) * smoothstep(1.0, 0.92, uv.y), uWhole);
  vec4 photo = textureLod(uPhoto, clamp(uv, 0.0, 1.0), blur);
  if (uCutout > 0.5) m = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  // عکسِ بی‌زمینه روی دیوار می‌نشیند؛ عکسِ زمینه‌سفید در آن ضرب می‌شود تا سفیدی‌اش همان دیوار شود
  return uCutout > 0.5 ? backdrop(p) * (1.0 - photo.a * m) + photo.rgb * m : backdrop(p) * mix(vec3(1), photo.rgb, m);
}
float band(float x, float at, float width) { float d = (x - at) / width; return exp(-d * d); }

void main() {
  vec2 screen = vec2(gl_FragCoord.x, uCanvas.y * uDpr - gl_FragCoord.y) / uDpr - uMargin;
  vec2 p = uPivot + (screen - uPivot - uShift) / uScale;

  if (uShadow > 0.0) {
    if (edge(p).x > 12.0) discard; // زیرِ خودِ تکه دیده نمی‌شود
    float reach = mix(16.0, 30.0, uHover) * uUnit;
    float a = smoothstep(-reach, reach * 0.8, edge(p - vec2(0.0, reach * 0.55)).x);
    color = vec4(vec3(0.07, 0.12, 0.20), 1.0) * a * a * uShadow;
    return;
  }

  vec3 e = edge(p);
  float d = e.x - uGap * 0.5;
  float alpha = smoothstep(-0.6, 0.6, d * uDpr);
  if (alpha <= 0.0) discard;

  // لبه‌ی نازکِ شیشه
  float bevel = 1.0 - smoothstep(-0.7, 0.7, (d - uBevel) * uDpr);
  vec2 lens = -e.yz * bevel * uBevel * 0.7;

  // عکس سالم می‌ماند؛ فقط در لبه می‌شکند و رنگ‌هایش کمی از هم جدا می‌شوند
  vec2 q = uPivot + (p - uPivot) / (1.0 + 0.045 * uHover);
  // شیشه رو به ضلعِ پایین (ضلعِ سوم) آرام مات می‌شود تا نام روی هر لباسی خوانا بماند
  vec2 along = normalize(uPoly[3] - uPoly[2]);
  float rise = dot(p - uPoly[2], vec2(-along.y, along.x));
  float mist = (1.0 - smoothstep(uBand * 0.4, uBand * 1.2, rise)) * (1.0 - uWhole); // کالا کنارِ نام است، نه زیرِ آن
  float blur = mist * 5.5;
  vec3 col = scene(q + lens, blur);
  if (bevel > 0.0) col = vec3(scene(q + lens * 0.8, blur + 0.6).r, scene(q + lens, blur + 0.6).g, scene(q + lens * 1.2, blur + 0.6).b);
  col = mix(col, vec3(0.945, 0.960, 0.970), mist * 0.9);

  vec2 name = textureLod(uText, p / uSize, 0.0).rg;
  float letter = name.r + name.g;
  // هاور: نام از راست به چپ طلایی نوشته می‌شود و نقطه‌ها رنگِ خودِ نام را می‌گیرند
  float front = mix(uName.y + 24.0, uName.x - 60.0, uHover);
  float written = smoothstep(front, front + 24.0, p.x);
  vec3 lines = mix(uInk, uAccent, written), dots = mix(uAccent, uInk, written);
  col = mix(col, lines, name.r);
  col = mix(col, dots, name.g);

  // ته‌رنگِ خودِ شیشه، در ضخامتِ لبه بیشتر
  col *= mix(vec3(0.985, 0.998, 1.0), vec3(0.92, 0.97, 0.98), bevel);

  // بازتابِ پنجره روی سطحِ صاف؛ با حرکتِ نور آرام می‌لغزد
  float x = dot(p / uSize.y, normalize(vec2(1.0, 0.42)));
  float slide = (uLight.x / uSize.x - 0.5) * 0.16;
  float pane = smoothstep(0.0, 0.02, fract(x * 0.62 + slide) - 0.40) * smoothstep(0.0, 0.02, 0.62 - fract(x * 0.62 + slide));
  pane += 0.6 * smoothstep(0.0, 0.02, fract(x * 0.62 + slide) - 0.65) * smoothstep(0.0, 0.02, 0.69 - fract(x * 0.62 + slide));
  float fade = 1.0 - smoothstep(0.05, 0.85, p.y / uSize.y);

  // نورِ متحرک: هاله‌ی نرمی که دنبالِ نشانگر می‌آید و نواری که از روی کلِ شیشه می‌گذرد
  vec2 away = (p - uLight) / (uSize.y * 0.55);
  float halo = exp(-dot(away, away) * 2.2);
  float across = dot(p / uSize, normalize(vec2(1.0, 0.45)));
  float sweep = band(across, uSweep, 0.05) + 0.7 * band(across, uSweep - 0.085, 0.012);
  float local = dot((p - uPivot) / uSize.y, normalize(vec2(1.0, 0.5)));
  float flash = band(local, mix(-0.95, 0.95, uFlash), 0.07) * step(0.001, uFlash) * step(uFlash, 0.999);

  float shine = pane * (0.10 + 0.05 * uHover) * fade + halo * 0.10 + sweep * 0.20 + flash * 0.34;
  shine *= 1.0 - letter * 0.7;

  // هر لبه بسته به زاویه‌اش نور را می‌گیرد یا تیره می‌ماند
  vec2 toLight = normalize(uLight - p + 1e-4);
  float facing = 0.5 + 0.5 * dot(e.yz, normalize(vec2(-0.45, -0.9)));
  float glint = pow(max(dot(e.yz, toLight), 0.0), 3.0) * (0.25 + halo);
  col *= 1.0 - bevel * (1.0 - facing) * 0.20;
  shine += bevel * (facing * facing * 0.42 + glint * 0.55 + sweep * 0.45 + uHover * 0.10);

  col = 1.0 - (1.0 - min(col, 1.0)) * (1.0 - clamp(shine, 0.0, 1.0)); // screen: نور هیچ‌وقت عکس را نمی‌سوزاند
  // خطِ برق روی تیزیِ لبه و مرزِ داخلیِ تراش
  col = mix(col, vec3(1), smoothstep(1.4, 0.2, d) * (0.45 + 0.45 * facing));
  col = mix(col, vec3(1), smoothstep(1.0, 0.0, abs(d - uBevel)) * (0.22 + 0.4 * glint + 0.3 * sweep));

  color = vec4(col, 1.0) * alpha;
}`;
