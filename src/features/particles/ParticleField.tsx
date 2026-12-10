import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { InteractionState, Mode, Settings } from "../../types";

const counts = { low: 10000, medium: 24000, high: 44000 };
const vertexShader = `
attribute vec4 seed;
uniform float time, glow, response, spread, pulse, aspect, pointScale;
uniform vec4 modes;
uniform vec4 handA, handB;
uniform vec2 handPower;
uniform float landing;
uniform vec2 viewExtent;
varying float tone, alpha;
const float PI = 3.14159265;
vec3 form(vec4 s) {
  float u = s.x * PI * 2.0;
  float v = s.y * PI * 2.0;
  float breath = 1.0 + .075 * sin(time * .7);
  float wave = .12*sin(5.*u+3.*v+time*.5)+.065*sin(9.*v-time*.4);
  float r = 1.65 + wave;
  // A folded, hollow membrane with fine longitudinal filaments.
  vec3 b = vec3((r + .54*cos(v))*cos(u), (r + .54*cos(v))*sin(u), .72*sin(v));
  b.x += .26*sin(u*2.+time*.23); b.y += .20*cos(v+time*.25);
  b *= breath;
  float petal = 1.4 + .55*cos(5.*u+time*.18);
  float rad = (.2 + s.y*1.7)*petal;
  vec3 f = vec3(rad*cos(u), rad*sin(u)*.77, .65*sin(s.y*PI)+.25*cos(5.*u)-.6);
  f.z += .18*sin(11.*s.y+time);
  float ring = floor(s.y*7.)/7.;
  float pr = .35+ring*2.6 + .13*sin(time*1.5-ring*10.);
  vec3 p = vec3(pr*cos(u), pr*sin(u)*.7, .35*sin(u*3.+ring*8.+time));
  float spiral = u + s.y*10. - time*.3;
  float cr = .18+pow(s.y,.65)*2.9;
  vec3 c = vec3(cr*cos(spiral), cr*sin(spiral)*.62, .4*sin(spiral)+.6*(1.-s.y));
  return b*modes.x + f*modes.y + p*modes.z + c*modes.w;
}
void main() {
  vec3 p = form(seed);
  p += normalize(p+vec3(.001)) * (seed.z-.5)*.085;
  float tilt = -.30 + .08*sin(time*.13);
  p.yz = mat2(cos(tilt),-sin(tilt),sin(tilt),cos(tilt))*p.yz;
  float rot = -.38 + .11*sin(time*.17);
  p.xy = mat2(cos(rot),-sin(rot),sin(rot),cos(rot))*p.xy;
  p *= spread;
  vec2 ha = handA.xy*viewExtent;
  vec2 hb = handB.xy*viewExtent;
  vec2 d = p.xy-ha;
  vec2 e = p.xy-hb;
  float nearA = exp(-dot(d,d)*.65)*handA.z;
  float nearB = exp(-dot(e,e)*.65)*handB.z;
  p.xy += (d*nearA*handA.w + e*nearB*handB.w)*response*.8;
  p.z += (nearA+nearB)*.4*response;
  p.xy += vec2(-d.y,d.x)*nearA*handPower.x*.25*response;
  p.xy += vec2(-e.y,e.x)*nearB*handPower.y*.25*response;
  float ripple = sin(length(p.xy)*6.-time*4.)*pulse;
  p += normalize(p+vec3(.001))*ripple*.32;
  p.x += landing * 1.7;
  vec4 mv = modelViewMatrix*vec4(p,1.);
  gl_Position = projectionMatrix*mv;
  gl_PointSize = min(8., (1.1+seed.w*1.6+glow*.65)*pointScale/(-mv.z));
  tone = seed.z*.7 + .15*sin(seed.x*8.+time*.2);
  alpha = (.35 + seed.w*.5 + (nearA+nearB)*.18)*(0.7+glow*.6);
}`;
const fragmentShader = `
uniform vec3 colorA, colorB;
varying float tone, alpha;
void main() {
  float r = length(gl_PointCoord-.5)*2.;
  if(r>1.) discard;
  float soft = exp(-r*r*4.)*(1.-smoothstep(.65,1.,r));
  vec3 color = mix(colorA,colorB,clamp(tone,0.,1.));
  gl_FragColor = vec4(color,soft*alpha);
}`;

interface Props {
  mode: Mode;
  settings: Settings;
  interaction: React.RefObject<InteractionState>;
  landing: boolean;
  onError: (message: string) => void;
}
export default function ParticleField(props: Props) {
  const mount = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  latest.current = props;
  useEffect(() => {
    const host = mount.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      latest.current.onError(
        "此浏览器无法启动 WebGL。请开启硬件加速后重试，或使用近期 Chrome / Edge。",
      );
      return;
    }
    host.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(43, 1, 0.1, 100);
    camera.position.z = 9.7;
    const geometry = new THREE.BufferGeometry();
    const seeds = new Float32Array(counts.high * 4);
    for (let i = 0; i < counts.high; i++) {
      seeds[i * 4] = Math.random();
      seeds[i * 4 + 1] = Math.random();
      seeds[i * 4 + 2] = Math.random();
      seeds[i * 4 + 3] = Math.random();
    }
    geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(counts.high * 3), 3),
    );
    geometry.setAttribute("seed", new THREE.BufferAttribute(seeds, 4));
    const uniforms = {
      time: { value: 0 },
      glow: { value: 0.55 },
      response: { value: 1.2 },
      spread: { value: 1 },
      pulse: { value: 0 },
      aspect: { value: 1 },
      pointScale: { value: 10 },
      landing: { value: 1 },
      viewExtent: { value: new THREE.Vector2() },
      modes: { value: new THREE.Vector4(1, 0, 0, 0) },
      handA: { value: new THREE.Vector4() },
      handB: { value: new THREE.Vector4() },
      handPower: { value: new THREE.Vector2() },
      colorA: { value: new THREE.Color("#75f0d0") },
      colorB: { value: new THREE.Color("#67c9e8") },
    };
    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const particles = new THREE.Points(geometry, material);
    particles.frustumCulled = false;
    scene.add(particles);
    const targetA = new THREE.Color(),
      targetB = new THREE.Color();
    const weights = new THREE.Vector4();
    const resize = () => {
      const { width, height } = host.getBoundingClientRect();
      if (width < 1 || height < 1) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.position.z =
        (latest.current.landing ? 9.7 : 7.5) *
        Math.max(1, 0.85 / camera.aspect);
      camera.updateProjectionMatrix();
      const halfHeight =
        Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
      uniforms.viewExtent.value.set(halfHeight * camera.aspect, halfHeight);
      uniforms.aspect.value = camera.aspect;
      uniforms.pointScale.value = height / 85;
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0,
      previous = performance.now(),
      lastRender = 0,
      elapsed = 0;
    let visible = !document.hidden;
    const render = (now: number) => {
      frame = requestAnimationFrame(render);
      const dt = Math.min((now - previous) / 1000, 0.05);
      previous = now;
      if (
        !visible ||
        now - lastRender < (reduced.matches ? 1000 / 20 : 1000 / 60) - 1
      )
        return;
      lastRender = now;
      const { settings, mode, interaction, landing } = latest.current;
      elapsed += dt * (0.2 + settings.flow / 65) * (reduced.matches ? 0.2 : 1);
      uniforms.time.value = elapsed;
      const smooth = 1 - Math.exp(-dt * 4);
      uniforms.glow.value = settings.glow / 100;
      uniforms.response.value = settings.response / 50;
      uniforms.landing.value +=
        ((landing && camera.aspect > 1.1 ? 1 : 0) - uniforms.landing.value) *
        smooth;
      const state = interaction.current;
      const active = now - state.lastInput < 650;
      uniforms.spread.value +=
        ((active ? state.spread : 1) - uniforms.spread.value) * smooth;
      uniforms.pulse.value = state.pulse;
      state.pulse *= Math.exp(-dt * 1.7);
      [uniforms.handA.value, uniforms.handB.value].forEach((hand, i) => {
        const point = active ? state.points[i] : undefined;
        hand.x += ((point?.x ?? 0) - hand.x) * smooth;
        hand.y += ((point?.y ?? 0) - hand.y) * smooth;
        hand.z += ((point ? 1 : 0) - hand.z) * smooth;
        const force = point
          ? point.pinch > 0.4 || point.fist
            ? -1
            : 0.25 + point.openness + (state.pressed ? 0.65 : 0)
          : 0;
        hand.w += (force - hand.w) * smooth;
        uniforms.handPower.value.setComponent(i, point?.speed ?? 0);
      });
      weights.set(
        mode === "breath" ? 1 : 0,
        mode === "bloom" ? 1 : 0,
        mode === "pulse" ? 1 : 0,
        mode === "collapse" ? 1 : 0,
      );
      uniforms.modes.value.lerp(weights, smooth);
      targetA.set(settings.theme === "aqua" ? "#75f0d0" : "#b9a4f5");
      targetB.set(settings.theme === "aqua" ? "#67c9e8" : "#f0a6c8");
      uniforms.colorA.value.lerp(targetA, smooth);
      uniforms.colorB.value.lerp(targetB, smooth);
      geometry.setDrawRange(0, landing ? 10000 : counts[settings.quality]);
      renderer.render(scene, camera);
    };
    const visibility = () => {
      visible = !document.hidden;
      previous = performance.now();
    };
    const lost = (event: Event) => {
      event.preventDefault();
      latest.current.onError("图形上下文已中断，请刷新页面恢复体验。");
    };
    document.addEventListener("visibilitychange", visibility);
    renderer.domElement.addEventListener("webglcontextlost", lost);
    frame = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      renderer.domElement.removeEventListener("webglcontextlost", lost);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, []);
  return <div className="particle-field" ref={mount} aria-hidden="true" />;
}
