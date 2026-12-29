/** A pitch seen from the stand, drawn in true perspective: x runs 0 to 100 along it, z is distance from the viewer. */
const NEAR = 60;
const FAR = 122;
const at = (x: number, z: number, height = 0) => `${(200 + ((x - 50) * 288) / z).toFixed(1)},${(34 + 11400 / z - (height * 288) / z).toFixed(1)}`;
const shape = (...points: string[]) => points.join(" ");
const row = (i: number) => ({ z: FAR + 6 + i * 4, h: 3 + i * 4 });
const ROWS = [0, 1, 2, 3, 4, 5, 6];
const oval = (cx: number, cz: number, rx: number, rz: number) => Array.from({ length: 41 }, (_, i) => at(cx + rx * Math.cos((i * Math.PI) / 20), cz + rz * Math.sin((i * Math.PI) / 20))).join(" ");

export function Stadium() {
  const box = (x: number, depth: number) => shape(at(x, 91 - depth), at(x ? 100 - depth * 0.62 : depth * 0.62, 91 - depth), at(x ? 100 - depth * 0.62 : depth * 0.62, 91 + depth), at(x, 91 + depth));
  return (
    <svg className="stadium" viewBox="0 0 400 224" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      {ROWS.map((i) => {
        const [a, b] = [row(i), row(i + 1)];
        return <polygon key={i} points={shape(at(-60, a.z, a.h), at(160, a.z, a.h), at(160, b.z, b.h), at(-60, b.z, b.h))} className={i % 2 ? "seat" : "seat alt"} />;
      })}
      {[-20, 5, 30, 50, 70, 95, 120].map((x) => <polygon key={x} points={shape(at(x, row(0).z, row(0).h), at(x + 2, row(0).z, row(0).h), at(x + 2, row(7).z, row(7).h), at(x, row(7).z, row(7).h))} className="aisle" />)}
      <polygon points={shape(at(-60, 158, 47), at(160, 158, 47), at(160, 128, 41), at(-60, 128, 41))} className="roof" />
      {[-10, 20, 50, 80, 110].map((x) => <line key={x} x1={at(x, 150, 31).split(",")[0]} y1={at(x, 150, 31).split(",")[1]} x2={at(x, 150, 45).split(",")[0]} y2={at(x, 150, 45).split(",")[1]} className="post" />)}
      <polygon points={shape(at(-60, FAR + 6), at(160, FAR + 6), at(160, FAR + 6, 3), at(-60, FAR + 6, 3))} className="wall" />
      <polygon points={shape(at(-60, 55), at(160, 55), at(160, FAR + 6), at(-60, FAR + 6))} fill="#2c5f35" />
      {[0, 2, 4, 6, 8].map((i) => <polygon key={i} points={shape(at(i * 10, NEAR), at(i * 10 + 10, NEAR), at(i * 10 + 10, FAR), at(i * 10, FAR))} fill="#37743f" />)}
      <g className="chalk">
        <polygon points={shape(at(0, NEAR), at(100, NEAR), at(100, FAR), at(0, FAR))} />
        <polyline points={shape(at(50, NEAR), at(50, FAR))} />
        <polygon points={oval(50, 91, 8.7, 8.7)} />
        {[0, 100].flatMap((x) => [18, 8].map((d) => <polyline key={`${x}${d}`} points={box(x, d)} />))}
        {[0, 100].map((x) => <polyline key={x} points={shape(at(x, 87), at(x, 87, 3.6), at(x, 95, 3.6), at(x, 95))} strokeWidth="2" />)}
      </g>
    </svg>
  );
}
