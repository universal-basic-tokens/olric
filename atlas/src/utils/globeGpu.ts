import type { Geometry } from "geojson";
import type { prepareGlobe } from "./sphere";
import { STATUS_COLORS } from "./calc";

type Feature = { properties: { iso3: string }; geometry: Geometry };
type Land = ReturnType<typeof prepareGlobe>;
const surfaceVertex = `#version 300 es
uniform vec2 extent;
out vec2 xy;
void main(){
 vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;
 xy=q*extent;
 gl_Position=vec4(q,0,1);
}`;
const surfacePixel = `#version 300 es
precision highp float;
uniform sampler2D atlas;
uniform float density;
uniform vec4 rot;
uniform float radius;
in vec2 xy;
out vec4 color;
void main(){
 float d=length(xy), edge=(1.-d)*radius;
 if(edge < -1.) discard;
 float z=sqrt(max(0.,1.-dot(xy,xy)));
 float y=xy.y*rot.w-z*rot.z;
 float a=xy.y*rot.z+z*rot.w;
 vec2 uv=vec2(0.5+atan(xy.x*rot.y-a*rot.x,a*rot.y+xy.x*rot.x)*0.159154943,0.5-asin(clamp(y,-1.,1.))*0.318309886);
 vec4 land=textureLod(atlas,uv,0.);
 // Keep the 15-degree graticule behind the land, at a constant screen width.
 vec2 grid=uv*vec2(24.,12.);
 vec2 dist=abs(fract(grid+.5)-.5)/max(fwidth(grid),vec2(.00001));
 float ink=clamp(.5+.275*density-min(dist.x,dist.y),0.,.55*density);
 vec3 ocean=mix(vec3(22,47,71),vec3(41,71,97),ink)/255.;
 vec3 rgb=mix(ocean,land.rgb,land.a);
 rgb=mix(rgb,vec3(.384,.584,.682),1.-smoothstep(0.,1.,abs(edge)));
 float alpha=smoothstep(-1.,.18,edge);
 color=vec4(rgb*alpha,alpha);
}`;
// Each instance is one unmodified geographic segment. Rotate unit vectors,
// clip the limb and expand to a screen-space strip with round, antialiased caps.
const lineVertex = `#version 300 es
precision highp float;
layout(location=0) in vec3 a;
layout(location=1) in vec3 b;
uniform vec4 rot;
uniform vec2 extent;
uniform float radius;
uniform float width;
out vec2 coord;
flat out float len;
vec3 project(vec3 v){
 float z=v.z*rot.y-v.x*rot.x;
 return vec3(v.x*rot.y+v.z*rot.x,v.y*rot.w+z*rot.z,z*rot.w-v.y*rot.z);
}
void main(){
 vec3 p=project(a),q=project(b);
 if(max(p.z,q.z)<0.){gl_Position=vec4(2.,2.,0.,1.);return;}
 if(p.z<0.)p=mix(p,q,-p.z/(q.z-p.z));
 if(q.z<0.)q=mix(q,p,-q.z/(p.z-q.z));
 vec2 delta=(q.xy-p.xy)*radius;
 len=length(delta);
 vec2 u=delta/max(.00001,len);
 float pad=width*.5+.65;
 coord=vec2((gl_VertexID&2)==0?-pad:len+pad,(gl_VertexID&1)==0?-pad:pad);
 vec2 point=p.xy+(coord.x*u+coord.y*vec2(-u.y,u.x))/radius;
 gl_Position=vec4(point/extent,0.,1.);
}`;
const linePixel = `#version 300 es
precision highp float;
in vec2 coord;
flat in float len;
uniform float width;
uniform vec4 ink;
out vec4 color;
void main(){
 float dx=coord.x-clamp(coord.x,0.,len);
 float dist=length(vec2(dx,coord.y));
 float alpha=ink.a*clamp(width*.5+.5-dist,0.,min(width,1.));
 color=vec4(ink.rgb*alpha,alpha);
}`;

export function createGlobeGpu(
  canvas: HTMLCanvasElement,
  land: Land,
  features: Feature[],
) {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "low-power",
  });
  if (!gl) return null;
  const disposers: Array<() => void> = [];
  const dispose = () => {
    for (const fn of disposers) fn();
    disposers.length = 0;
  };
  function program(v: string, f: string) {
    const p = gl!.createProgram()!;
    disposers.push(() => gl!.deleteProgram(p));
    for (const [type, src] of [
      [gl!.VERTEX_SHADER, v],
      [gl!.FRAGMENT_SHADER, f],
    ] as const) {
      const shader = gl!.createShader(type)!;
      gl!.shaderSource(shader, src);
      gl!.compileShader(shader);
      gl!.attachShader(p, shader);
      gl!.deleteShader(shader);
    }
    gl!.linkProgram(p);
    if (!gl!.getProgramParameter(p, gl!.LINK_STATUS))
      throw Error(gl!.getProgramInfoLog(p) || "Shader link failed");
    const loc = (key: string) => gl!.getUniformLocation(p, key);
    return {
      p,
      density: loc("density"),
      rot: loc("rot"),
      extent: loc("extent"),
      radius: loc("radius"),
      ink: loc("ink"),
      width: loc("width"),
    };
  }
  try {
    const surface = program(surfaceVertex, surfacePixel),
      lines = program(lineVertex, linePixel);
    const tex = gl.createTexture();
    disposers.push(() => gl.deleteTexture(tex));
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const buffer = gl.createBuffer(),
      regional = gl.createBuffer();
    disposers.push(() => {
      gl.deleteBuffer(buffer);
      gl.deleteBuffer(regional);
    });
    const ranges = new Map<string, [number, number]>();
    const packed: number[] = [];
    function append(v: ArrayLike<number>, j: number, k: number) {
      packed.push(v[j], v[j + 1], v[j + 2], v[k], v[k + 1], v[k + 2]);
    }
    for (const { id, rings } of land) {
      const first = packed.length / 6;
      for (const ring of rings)
        for (let j = 3; j < ring.length; j += 3) append(ring, j - 3, j);
      ranges.set(id, [first, packed.length / 6 - first]);
    }
    const countryCount = packed.length / 6;
    const rad = Math.PI / 180;

    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(packed), gl.STATIC_DRAW);
    packed.length = 0;
    let lastColors: Map<string, string> | undefined,
      mesh: Float32Array | null = null,
      regionCount = 0;
    function atlas(colors: Map<string, string>) {
      const c = document.createElement("canvas");
      c.width = Math.min(4096, gl!.getParameter(gl!.MAX_TEXTURE_SIZE));
      c.height = c.width / 2;
      const ctx = c.getContext("2d")!;
      ctx.setTransform(
        c.width / 360,
        0,
        0,
        -c.width / 360,
        c.width / 2,
        c.height / 2,
      );
      for (const { geometry: g, properties } of features) {
        const polygons =
          g.type === "Polygon"
            ? [g.coordinates]
            : g.type === "MultiPolygon"
              ? g.coordinates
              : [];
        ctx.fillStyle = colors.get(properties.iso3) || STATUS_COLORS.no_data;
        for (const polygon of polygons) {
          ctx.beginPath();
          for (const ring of polygon) {
            for (let i = 0; i < ring.length; i++) {
              const [x, y] = ring[i];
              if (i) ctx.lineTo(x, y);
              else ctx.moveTo(x, y);
            }
            ctx.closePath();
          }
          ctx.fill("evenodd");
        }
      }
      gl!.texImage2D(
        gl!.TEXTURE_2D,
        0,
        gl!.RGBA,
        gl!.RGBA,
        gl!.UNSIGNED_BYTE,
        c,
      );
      c.width = c.height = 1;
      if (gl!.getError() !== gl!.NO_ERROR) throw Error("Texture upload failed");
      lastColors = colors;
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return {
      dispose,
      render(
        w: number,
        h: number,
        r: number,
        dpr: number,
        lon: number,
        lat: number,
        colors: Map<string, string>,
        regions: Float32Array | null,
        selected: string | null,
        compare: string[],
        hover?: string,
      ) {
        if (gl.isContextLost()) return false;
        const width = Math.round(w * dpr),
          height = Math.round(h * dpr);
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
          gl.viewport(0, 0, width, height);
        }
        if (lastColors !== colors) atlas(colors);
        if (regions && mesh !== regions) {
          packed.length = 0;
          for (let j = 5; j < regions.length; j += 5)
            if (regions[j + 3] >= -180) append(regions, j - 5, j);
          regionCount = packed.length / 6;
          gl.bindBuffer(gl.ARRAY_BUFFER, regional);
          gl.bufferData(
            gl.ARRAY_BUFFER,
            new Float32Array(packed),
            gl.STATIC_DRAW,
          );
          packed.length = 0;
          mesh = regions;
        }
        const use = (s: typeof surface) => {
          gl.useProgram(s.p);
          gl.uniform4f(
            s.rot,
            Math.sin(lon * rad),
            Math.cos(lon * rad),
            Math.sin(lat * rad),
            Math.cos(lat * rad),
          );
          gl.uniform2f(s.extent, w / (2 * r), h / (2 * r));
          gl.uniform1f(s.radius, r * dpr);
        };
        gl.clear(gl.COLOR_BUFFER_BIT);
        use(surface);
        gl.uniform1f(surface.density, dpr);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        use(lines);
        function stroke(
          buf: WebGLBuffer | null,
          first: number,
          n: number,
          size: number,
          red: number,
          green: number,
          blue: number,
          alpha: number,
        ) {
          gl!.bindBuffer(gl!.ARRAY_BUFFER, buf);
          for (let i = 0; i < 2; i++) {
            gl!.enableVertexAttribArray(i);
            gl!.vertexAttribPointer(
              i,
              3,
              gl!.FLOAT,
              false,
              24,
              first * 24 + i * 12,
            );
            gl!.vertexAttribDivisor(i, 1);
          }
          gl!.uniform4f(lines.ink, red / 255, green / 255, blue / 255, alpha);
          gl!.uniform1f(lines.width, size * dpr);
          gl!.drawArraysInstanced(gl!.TRIANGLE_STRIP, 0, 4, n);
        }

        stroke(buffer, 0, countryCount, 0.68, 232, 242, 244, 0.44);
        if (regionCount)
          stroke(regional, 0, regionCount, 0.55, 246, 252, 255, 0.29);
        for (const id of [...compare, hover, selected]) {
          const range = id && ranges.get(id);
          if (!range) continue;
          const c = id === hover ? 255 : 0;
          stroke(
            buffer,
            range[0],
            range[1],
            id === selected ? 2.2 : 1.6,
            c || 23,
            c || 40,
            c || 64,
            1,
          );
        }
        return true;
      },
    };
  } catch (e) {
    dispose();
    throw e;
  }
}
