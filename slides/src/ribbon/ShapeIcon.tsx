import { shapeGeom } from '../model/shapes';
import type { ShapeKind } from '../model/types';

export function ShapeIcon({ kind, size = 22 }: { kind: string; size?: number }) {
  const w = size, h = size * 0.8;
  const stroke = 'currentColor';
  if (kind === 'line') return <svg width={w} height={h}><line x1={2} y1={h - 2} x2={w - 2} y2={2} stroke={stroke} strokeWidth={1.4} /></svg>;
  if (kind === 'arrowLine' || kind === 'doubleArrowLine')
    return (
      <svg width={w} height={h}>
        <defs>
          <marker id={`m-${kind}`} markerWidth={5} markerHeight={5} refX={4} refY={2.5} orient="auto-start-reverse">
            <path d="M0,0 L5,2.5 L0,5 Z" fill={stroke} />
          </marker>
        </defs>
        <line x1={3} y1={h - 3} x2={w - 4} y2={4} stroke={stroke} strokeWidth={1.4} markerEnd={`url(#m-${kind})`} markerStart={kind === 'doubleArrowLine' ? `url(#m-${kind})` : undefined} />
      </svg>
    );
  if (kind === 'elbow') return <svg width={w} height={h}><path d={`M2,${h - 2} H${w / 2} V2 H${w - 2}`} fill="none" stroke={stroke} strokeWidth={1.4} /></svg>;
  if (kind === 'curve') return <svg width={w} height={h}><path d={`M2,${h - 2} C${w / 2},${h - 2} ${w / 2},2 ${w - 2},2`} fill="none" stroke={stroke} strokeWidth={1.4} /></svg>;
  if (kind === 'textbox')
    return (
      <svg width={w} height={h}>
        <rect x={1.5} y={1.5} width={w - 3} height={h - 3} fill="none" stroke={stroke} strokeDasharray="2 1.5" />
        <text x={w / 2} y={h * 0.72} fontSize={h * 0.62} textAnchor="middle" fill={stroke} fontWeight={700}>
          A
        </text>
      </svg>
    );
  const g = shapeGeom(kind as ShapeKind, w - 4, h - 4);
  return (
    <svg width={w} height={h} style={{ overflow: 'visible' }}>
      <g transform="translate(2,2)">
        <path d={g.d} fill={g.open ? 'none' : 'var(--shape-ic-fill, #dbe6f5)'} fillRule="evenodd" stroke={stroke} strokeWidth={1} />
        {g.extra && <path d={g.extra} fill="none" stroke={stroke} strokeWidth={0.8} />}
      </g>
    </svg>
  );
}
