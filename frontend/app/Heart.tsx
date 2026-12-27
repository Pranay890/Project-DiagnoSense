"use client";
import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

const vertex = `
attribute vec3 pos,normal;
uniform float t,scroll;
varying vec3 n,p;
void main(){
 float a=-.12+scroll*.14+.022*sin(t*1.4);
 mat3 turn=mat3(.992,-.126,0.,.126,.992,0.,0.,0.,1.)*mat3(1.,0.,0.,0.,.988,.155,0.,-.155,.988)*mat3(cos(a),0.,-sin(a),0.,1.,0.,sin(a),0.,cos(a));
 float phase=fract(t*.94);
 float beat=exp(-pow(abs(phase-.22)*10.,2.))+.29*exp(-pow(abs(phase-.4)*12.,2.));
 float lower=1.-smoothstep(-.50,.34,pos.y);
 vec3 scale=vec3(1.-.045*beat*lower,1.-.026*beat*lower,1.-.04*beat*lower);
 p=turn*(pos*scale+vec3(.012,.016*beat*lower,0.));
 n=turn*(normal/scale);
 float zoom=.935-.105*scroll;
 gl_Position=vec4(p.x*1.23*zoom,(p.y+.024*sin(t*1.6))*zoom,-p.z*.55,1.);
}`;
const fragment = `
precision highp float;
varying vec3 p,n;
uniform float t;
float panel(vec3 r,vec3 dir,float size,float fade){
 return smoothstep(size-fade,size,dot(r,normalize(dir)));
}
void main(){
 vec3 N=normalize(n);
 vec3 V=normalize(vec3(-.19*p.xy,1.));
 vec3 r=reflect(-V,N);
 float phi=atan(r.x,r.z)+.09*sin(t*.95)+.4*p.y;
 float y=r.y+.12*sin(2.*phi)+.14*p.y;
 vec3 c=mix(vec3(.16,.083,.065),vec3(.94,.87,.81),smoothstep(-.15,.62,y));
 c=mix(c,vec3(.98,.42,.12),1.-smoothstep(-1.,-.58,y));
 c=mix(c,vec3(1.05,.91,.80),.87*exp(-35.*pow(abs(y+.51),2.)));
 c=mix(c,vec3(.12,.066,.053),.96*exp(-100.*pow(abs(y-.19),2.)));
 c+=vec3(.68,.64,.61)*panel(r,vec3(-.55,.53,.64),.89,.18);
 c+=vec3(1.,.97,.95)*panel(r,vec3(.72,.3,.52),.946,.115);
 c+=vec3(.92,.83,.73)*panel(r,vec3(-.8,-.22,.4),.964,.125);
 c+=vec3(.95,.44,.09)*panel(r,vec3(.38,-.86,-.28),.95,.16);
 c+=vec3(1.29,.49,.095)*smoothstep(.72,.95,-r.z);
 c+=vec3(.85,.77,.68)*exp(-180.*pow(abs(y-.32),2.));
 c+=vec3(.96,.78,.6)*exp(-110.*pow(abs(r.x-.65),2.))*max(0.,r.z);
 c+=vec3(.63,.52,.42)*exp(-45.*pow(abs(p.x-.46*p.y+1.2-min(2.6,t*1.45)),2.));
 c*=.83+.17*smoothstep(-.67,.32,p.z);
 gl_FragColor=vec4(pow(clamp((c*.67)/(1.+.43*max(c-.92,vec3(0.))),0.,1.),vec3(1.10)),1.);
}`;

function setup(
  canvas: HTMLCanvasElement,
  mesh: ArrayBuffer,
  paused: () => boolean,
) {
  const gl = canvas.getContext("webgl", {
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: "low-power",
  });
  if (!gl) throw Error("WebGL unavailable");
  const program = gl.createProgram()!;
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(shader) || "Shader error");
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error("Unsupported GPU");
  gl.useProgram(program);
  const end = 4 + new Uint32Array(mesh, 0, 1)[0] * 12;
  const vertices = gl.createBuffer(),
    indices = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Uint8Array(mesh, 4, end - 4),
    gl.STATIC_DRAW,
  );
  for (const [i, key] of ["pos", "normal"].entries()) {
    const loc = gl.getAttribLocation(program, key);
    gl.vertexAttribPointer(loc, 3, gl.SHORT, true, 12, i * 6);
    gl.enableVertexAttribArray(loc);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
  const ids = new Uint16Array(mesh, end);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ids, gl.STATIC_DRAW);
  gl.enable(gl.DEPTH_TEST);
  const clock = gl.getUniformLocation(program, "t"),
    progress = gl.getUniformLocation(program, "scroll");
  let id = 0,
    time = 0,
    last = 0,
    visible = true;
  const render = (ms: number) => {
    id = 0;
    if (!visible || document.hidden) return;
    if (!paused() && last) time += Math.min(ms - last, 60) / 1000;
    last = ms;
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(clock, time);
    gl.uniform1f(progress, paused() ? 0 : Math.min(1, scrollY / innerHeight));
    gl.drawElements(gl.TRIANGLES, ids.length, gl.UNSIGNED_SHORT, 0);
    if (!paused()) id = requestAnimationFrame(render);
  };
  const resume = () => {
    if (!id && !document.hidden && visible) {
      last = 0;
      id = requestAnimationFrame(render);
    }
  };
  const resize = () => {
    const dim = Math.min(
      1300,
      Math.ceil(canvas.clientWidth * Math.min(2, devicePixelRatio)),
    );
    if (!dim || (canvas.width === dim && canvas.height === dim)) return;
    canvas.width = canvas.height = dim;
    gl.viewport(0, 0, dim, dim);
    resume();
  };
  const size = new ResizeObserver(resize);
  const observer = new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    resume();
  });
  size.observe(canvas);
  observer.observe(canvas);
  resize();
  document.addEventListener("visibilitychange", resume);
  return {
    resume,
    dispose: () => {
      size.disconnect();
      observer.disconnect();
      cancelAnimationFrame(id);
      document.removeEventListener("visibilitychange", resume);
      gl.deleteBuffer(vertices);
      gl.deleteBuffer(indices);
      gl.deleteProgram(program);
    },
  };
}

export default function Heart() {
  const ref = useRef<HTMLCanvasElement>(null),
    playback = useRef<ReturnType<typeof setup> | null>(null);
  const pause = useRef(false);
  const [state, setState] = useState("still"),
    [stopped, setStopped] = useState(false);
  useEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    const canvas = ref.current!;
    let mounted = true;
    let raf = 0;
    const reset = () => {
      cancelAnimationFrame(raf);
      playback.current?.dispose();
      playback.current = null;
      setState("still");
    };
    const load = async () => {
      reset();
      if (query.matches) return;
      try {
        const response = await fetch("/heart.bin");
        if (!response.ok) throw Error();
        const mesh = await response.arrayBuffer();
        if (!mounted || query.matches || playback.current) return;
        raf = requestAnimationFrame(() => {
          if (!mounted || query.matches || playback.current) return;
          try {
            playback.current = setup(canvas, mesh, () => pause.current);
            setState("live");
          } catch {
            if (mounted) setState("fallback");
          }
        });
      } catch {
        if (mounted) setState("fallback");
      }
    };
    void load();
    canvas.addEventListener("webglcontextlost", reset);
    query.addEventListener("change", load);
    return () => {
      mounted = false;
      cancelAnimationFrame(raf);
      playback.current?.dispose();
      playback.current = null;
      canvas.removeEventListener("webglcontextlost", reset);
      query.removeEventListener("change", load);
    };
  }, []);
  return (
    <>
      <div
        className={"heart " + state + (stopped ? " stopped" : "")}
        aria-hidden="true"
      >
        <div className="contact-shadow" />
        <canvas ref={ref} />
      </div>
      {state === "live" && (
        <button
          className="motion-button"
          aria-label={stopped ? "Play animation" : "Pause animation"}
          onClick={() => {
            pause.current = !pause.current;
            setStopped(pause.current);
            playback.current?.resume();
          }}
        >
          {stopped ? <Play size={15} /> : <Pause size={15} />}
        </button>
      )}
    </>
  );
}
