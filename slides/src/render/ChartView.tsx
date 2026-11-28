import type { ChartEl, Theme } from '../model/types';
import { fontCss } from '../model/fonts';
import { resolveColor } from './paint';

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return step * p;
}

const fmt = (v: number) => (Math.abs(v) >= 1000 ? v.toLocaleString() : String(Math.round(v * 100) / 100));

export function ChartView({ el, theme }: { el: ChartEl; theme: Theme }) {
  const W = el.w, H = el.h;
  const fs = el.fontSize || 12;
  const color = resolveColor(el.textColor || theme.textColor || theme.colors.dk1, theme);
  const gridColor = 'rgba(128,128,128,.3)';
  const series = el.series.map((s) => ({ ...s, color: resolveColor(s.color, theme) }));
  const cats = el.categories;
  const pad = fs * 0.8;
  let top = pad + (el.title ? fs * 1.8 : 0);
  let bottom = H - pad;
  let left = pad;
  let right = W - pad;
  const isPie = el.chartType === 'pie' || el.chartType === 'doughnut';
  const legendItems = isPie ? cats.map((c, i) => ({ name: c, color: pieColor(i) })) : series.map((s) => ({ name: s.name, color: s.color }));
  if (el.legend === 'bottom') bottom -= fs * 1.8;
  if (el.legend === 'top') top += fs * 1.8;
  if (el.legend === 'right') right -= Math.min(W * 0.3, fs * 8);
  if (el.legend === 'left') left += Math.min(W * 0.3, fs * 8);

  function pieColor(i: number) {
    const s = series[0];
    const palette = [theme.colors.accent1, theme.colors.accent2, theme.colors.accent3, theme.colors.accent4, theme.colors.accent5, theme.colors.accent6];
    if (i === 0 && s) return s.color;
    return palette[i % palette.length];
  }

  const body: JSX.Element[] = [];
  const stacked = el.chartType === 'stackedColumn' || el.chartType === 'stackedBar';
  const horizontal = el.chartType === 'bar' || el.chartType === 'stackedBar';

  if (isPie) {
    const s = series[0];
    const vals = (s?.values ?? []).map((v) => Math.max(0, v || 0));
    const total = vals.reduce((a, b) => a + b, 0) || 1;
    const cx = (left + right) / 2, cy = (top + bottom) / 2;
    const R = Math.max(4, Math.min(right - left, bottom - top) / 2);
    const r0 = el.chartType === 'doughnut' ? R * 0.5 : 0;
    let a = -Math.PI / 2;
    vals.forEach((v, i) => {
      const da = (v / total) * Math.PI * 2;
      const a1 = a + da;
      const large = da > Math.PI ? 1 : 0;
      const p = (rr: number, ang: number) => `${cx + rr * Math.cos(ang)},${cy + rr * Math.sin(ang)}`;
      let d: string;
      if (da >= Math.PI * 2 - 1e-6) {
        d = `M${cx - R},${cy} A${R},${R} 0 1,1 ${cx + R},${cy} A${R},${R} 0 1,1 ${cx - R},${cy} Z`;
        if (r0) d += ` M${cx - r0},${cy} A${r0},${r0} 0 1,0 ${cx + r0},${cy} A${r0},${r0} 0 1,0 ${cx - r0},${cy} Z`;
      } else if (r0) {
        d = `M${p(R, a)} A${R},${R} 0 ${large},1 ${p(R, a1)} L${p(r0, a1)} A${r0},${r0} 0 ${large},0 ${p(r0, a)} Z`;
      } else {
        d = `M${cx},${cy} L${p(R, a)} A${R},${R} 0 ${large},1 ${p(R, a1)} Z`;
      }
      body.push(<path key={i} d={d} fill={pieColor(i)} stroke="#fff" strokeWidth={1.5} fillRule="evenodd" />);
      if (el.dataLabels && v > 0) {
        const mid = a + da / 2;
        const lr = r0 ? (R + r0) / 2 : R * 0.65;
        body.push(
          <text key={`l${i}`} x={cx + lr * Math.cos(mid)} y={cy + lr * Math.sin(mid)} fill="#fff" fontSize={fs} textAnchor="middle" dominantBaseline="middle" fontWeight={700}>
            {Math.round((v / total) * 100)}%
          </text>,
        );
      }
      a = a1;
    });
  } else if (el.chartType === 'radar') {
    const cx = (left + right) / 2, cy = (top + bottom) / 2;
    const R = Math.max(4, Math.min(right - left, bottom - top) / 2 - fs);
    const n = Math.max(3, cats.length);
    const max = niceMax(Math.max(0, ...series.flatMap((s) => s.values)));
    const pt = (i: number, v: number) => {
      const ang = -Math.PI / 2 + (i * Math.PI * 2) / n;
      return [cx + (R * v * Math.cos(ang)) / max, cy + (R * v * Math.sin(ang)) / max];
    };
    for (let k = 1; k <= 4; k++) {
      const ring = Array.from({ length: n }, (_, i) => pt(i, (max * k) / 4).join(',')).join(' ');
      body.push(<polygon key={`g${k}`} points={ring} fill="none" stroke={gridColor} />);
    }
    cats.forEach((c, i) => {
      const [x, y] = pt(i, max * 1.12);
      const [ax, ay] = pt(i, max);
      body.push(<line key={`a${i}`} x1={cx} y1={cy} x2={ax} y2={ay} stroke={gridColor} />);
      body.push(<text key={`c${i}`} x={x} y={y} fill={color} fontSize={fs * 0.9} textAnchor="middle" dominantBaseline="middle">{c}</text>);
    });
    series.forEach((s, si) => {
      const pts = cats.map((_, i) => pt(i, s.values[i] || 0).join(',')).join(' ');
      body.push(<polygon key={`s${si}`} points={pts} fill={s.color} fillOpacity={0.2} stroke={s.color} strokeWidth={2} />);
    });
  } else {
    // 축이 있는 차트
    const allVals = stacked
      ? cats.map((_, ci) => series.reduce((a, s) => a + Math.max(0, s.values[ci] || 0), 0))
      : series.flatMap((s) => s.values.map((v) => v || 0));
    const maxV = niceMax(Math.max(0, ...allVals));
    const minV = Math.min(0, ...series.flatMap((s) => s.values.map((v) => v || 0)));
    const minN = minV < 0 ? -niceMax(-minV) : 0;
    const labelW = fs * (fmt(maxV).length * 0.62 + 0.8);
    const catLabelH = fs * 1.6;
    if (horizontal) {
      left += Math.min(W * 0.3, fs * Math.max(3, ...cats.map((c) => c.length * 0.7)));
      bottom -= catLabelH;
    } else {
      left += labelW;
      bottom -= catLabelH;
    }
    const plotW = Math.max(1, right - left);
    const plotH = Math.max(1, bottom - top);
    const range = maxV - minN || 1;
    const ticks = 5;
    const valPos = (v: number) => (horizontal ? left + ((v - minN) / range) * plotW : bottom - ((v - minN) / range) * plotH);
    for (let t = 0; t <= ticks; t++) {
      const v = minN + (range * t) / ticks;
      const p = valPos(v);
      if (horizontal) {
        if (el.gridlines) body.push(<line key={`g${t}`} x1={p} x2={p} y1={top} y2={bottom} stroke={gridColor} />);
        body.push(<text key={`t${t}`} x={p} y={bottom + fs * 1.1} fill={color} fontSize={fs * 0.85} textAnchor="middle">{fmt(v)}</text>);
      } else {
        if (el.gridlines) body.push(<line key={`g${t}`} x1={left} x2={right} y1={p} y2={p} stroke={gridColor} />);
        body.push(<text key={`t${t}`} x={left - fs * 0.4} y={p} fill={color} fontSize={fs * 0.85} textAnchor="end" dominantBaseline="middle">{fmt(v)}</text>);
      }
    }
    const n = Math.max(1, cats.length);
    const band = (horizontal ? plotH : plotW) / n;
    cats.forEach((c, ci) => {
      const mid = (horizontal ? top : left) + band * (ci + 0.5);
      body.push(
        horizontal ? (
          <text key={`c${ci}`} x={left - fs * 0.4} y={mid} fill={color} fontSize={fs * 0.9} textAnchor="end" dominantBaseline="middle">{c}</text>
        ) : (
          <text key={`c${ci}`} x={mid} y={bottom + fs * 1.1} fill={color} fontSize={fs * 0.9} textAnchor="middle">{c}</text>
        ),
      );
    });
    const zero = valPos(0);
    if (el.chartType === 'column' || el.chartType === 'bar' || stacked) {
      const groupW = band * 0.7;
      const barW = stacked ? groupW : groupW / Math.max(1, series.length);
      cats.forEach((_, ci) => {
        let acc = 0;
        series.forEach((s, si) => {
          const v = s.values[ci] || 0;
          const start = (horizontal ? top : left) + band * ci + (band - groupW) / 2 + (stacked ? 0 : barW * si);
          const v0 = stacked ? acc : 0;
          const v1 = stacked ? acc + Math.max(0, v) : v;
          acc = v1;
          const p0 = valPos(v0), p1 = valPos(v1);
          const rect = horizontal
            ? { x: Math.min(p0, p1), y: start, width: Math.abs(p1 - p0), height: barW * 0.92 }
            : { x: start, y: Math.min(p0, p1), width: barW * 0.92, height: Math.abs(p1 - p0) };
          body.push(<rect key={`b${ci}-${si}`} {...rect} fill={s.color} />);
          if (el.dataLabels) {
            body.push(
              horizontal ? (
                <text key={`d${ci}-${si}`} x={rect.x + rect.width + 3} y={rect.y + rect.height / 2} fontSize={fs * 0.8} fill={color} dominantBaseline="middle">{fmt(v)}</text>
              ) : (
                <text key={`d${ci}-${si}`} x={rect.x + rect.width / 2} y={rect.y - 3} fontSize={fs * 0.8} fill={color} textAnchor="middle">{fmt(v)}</text>
              ),
            );
          }
        });
      });
    } else {
      series.forEach((s, si) => {
        const pts = cats.map((_, ci) => [left + band * (ci + 0.5), valPos(s.values[ci] || 0)] as const);
        if (el.chartType === 'area' && pts.length) {
          const d = `M${pts[0][0]},${zero} ` + pts.map((p) => `L${p[0]},${p[1]}`).join(' ') + ` L${pts[pts.length - 1][0]},${zero} Z`;
          body.push(<path key={`a${si}`} d={d} fill={s.color} fillOpacity={0.55} stroke={s.color} strokeWidth={1.5} />);
        } else if (el.chartType === 'line') {
          body.push(<polyline key={`l${si}`} points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={s.color} strokeWidth={2.5} strokeLinejoin="round" />);
        }
        if (el.chartType === 'line' || el.chartType === 'scatter') {
          pts.forEach((p, i) => body.push(<circle key={`p${si}-${i}`} cx={p[0]} cy={p[1]} r={el.chartType === 'scatter' ? 4 : 3} fill={s.color} />));
        }
        if (el.dataLabels) {
          pts.forEach((p, i) => body.push(<text key={`d${si}-${i}`} x={p[0]} y={p[1] - 6} fontSize={fs * 0.8} fill={color} textAnchor="middle">{fmt(s.values[i] || 0)}</text>));
        }
      });
    }
    body.push(
      horizontal ? (
        <line key="axis" x1={zero} x2={zero} y1={top} y2={bottom} stroke="rgba(128,128,128,.8)" />
      ) : (
        <line key="axis" x1={left} x2={right} y1={zero} y2={zero} stroke="rgba(128,128,128,.8)" />
      ),
    );
  }

  // 범례
  const legend: JSX.Element[] = [];
  if (el.legend !== 'none' && legendItems.length) {
    const sw = fs * 0.8;
    if (el.legend === 'bottom' || el.legend === 'top') {
      const widths = legendItems.map((it) => sw + fs * 0.4 + it.name.length * fs * 0.62 + fs);
      const total = widths.reduce((a, b) => a + b, 0);
      let x = (W - total) / 2;
      const y = el.legend === 'bottom' ? H - pad - fs * 0.6 : (el.title ? fs * 1.8 : 0) + pad + fs * 0.6;
      legendItems.forEach((it, i) => {
        legend.push(<rect key={`lr${i}`} x={x} y={y - sw / 2} width={sw} height={sw} fill={it.color} />);
        legend.push(<text key={`lt${i}`} x={x + sw + fs * 0.4} y={y} fontSize={fs * 0.9} fill={color} dominantBaseline="middle">{it.name}</text>);
        x += widths[i];
      });
    } else {
      const x0 = el.legend === 'right' ? right + fs : pad;
      const y0 = (top + bottom) / 2 - (legendItems.length * fs * 1.4) / 2;
      legendItems.forEach((it, i) => {
        const y = y0 + i * fs * 1.4;
        legend.push(<rect key={`lr${i}`} x={x0} y={y - sw / 2} width={sw} height={sw} fill={it.color} />);
        legend.push(<text key={`lt${i}`} x={x0 + sw + fs * 0.4} y={y} fontSize={fs * 0.9} fill={color} dominantBaseline="middle">{it.name}</text>);
      });
    }
  }

  return (
    <svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', fontFamily: fontCss(el.fontFamily || theme.fonts.minor) }}>
      {el.title && (
        <text x={W / 2} y={pad + fs * 0.9} fontSize={fs * 1.4} fill={color} textAnchor="middle" fontWeight={500}>
          {el.title}
        </text>
      )}
      {body}
      {legend}
    </svg>
  );
}
