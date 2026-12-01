// @ai-module: shard-dock-item
// @ai-desc: 404 光学切面碎片底座（真黑 #000000 + 1px 精密测距几何线 + 零渐变）
import { useRef, useState } from 'react';
import type { PointerEvent, RefObject } from 'react';
import { useAct1LockStore } from '../../store/useAct1LockStore';

const MOUNT_RADIUS_PX = 160;
type Point = { x: number; y: number };

export function ShardDockItem({ viewportRef }: { viewportRef: RefObject<HTMLDivElement | null> }) {
  const equipped = useAct1LockStore((state) => state.isShardEquipped);
  const equipShard = useAct1LockStore((state) => state.equipShard);
  const [offset, setOffset] = useState<Point>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [near, setNear] = useState(false);
  const drag = useRef<{ id: number; start: Point; center: Point } | null>(null);

  function start(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0 || drag.current) return;
    const box = event.currentTarget.getBoundingClientRect();
    drag.current = {
      id: event.pointerId,
      start: { x: event.clientX, y: event.clientY },
      center: { x: box.left + box.width / 2, y: box.top + box.height / 2 },
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  }

  function measure(event: PointerEvent<HTMLButtonElement>) {
    const active = drag.current;
    const viewport = viewportRef.current?.getBoundingClientRect();
    if (!active || active.id !== event.pointerId || !viewport) return;
    const next = { x: event.clientX - active.start.x, y: event.clientY - active.start.y };
    const distance = Math.hypot(
      active.center.x + next.x - (viewport.left + viewport.width * 0.65),
      active.center.y + next.y - (viewport.top + viewport.height / 2),
    );
    return { next, near: distance <= MOUNT_RADIUS_PX };
  }

  function end(event: PointerEvent<HTMLButtonElement>) {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
    setNear(false);
    setOffset({ x: 0, y: 0 });
  }

  return (
    <div className={`shard-dock-slot${equipped ? ' equipped' : ''}${near ? ' magnet-near' : ''}`}>
      <span className="dock-index-label" aria-hidden="true">04 / PRISM</span>
      {equipped ? (
        <span className="dock-tag">LOCKED_IN</span>
      ) : (
        <button
          type="button"
          className={`shard-draggable${dragging ? ' dragging' : ''}`}
          style={{ transform: `translate3d(${offset.x}px, ${offset.y}px, 0) rotate(${dragging ? -6 : 0}deg)` }}
          aria-label="404 碎片，拖到视窗中央或按回车嵌入"
          onClick={(event) => { if (event.detail === 0) equipShard(); }}
          onPointerDown={start}
          onPointerMove={(event) => {
            const result = measure(event);
            if (!result) return;
            setOffset(result.next);
            setNear(result.near);
          }}
          onPointerUp={(event) => {
            const result = measure(event);
            end(event);
            if (result?.near) equipShard();
          }}
          onPointerCancel={end}
          onLostPointerCapture={end}
        >
          <svg viewBox="0 0 120 120" className="shard-poly-svg" aria-hidden="true">
            {/* 纯黑底 + 1.5px 锐利白边光学切面 */}
            <polygon
              points="22,16 98,24 108,76 70,106 14,84 12,40"
              fill="#000000"
              stroke={near ? '#00E5FF' : '#F2F2F2'}
              strokeWidth="1.6"
            />
            {/* 精密测距分划折线与准星 */}
            <path d="M22 16 L70 106 M14 84 L98 24 M52 56 L68 56 M60 48 L60 64" fill="none" stroke="#F2F2F2" strokeOpacity="0.45" strokeWidth="1" />
            {/* 单一扁平高饱和角标（无渐变） */}
            <polygon points="22,16 40,18 28,32" fill={near ? '#00E5FF' : '#FF2E88'} />
          </svg>
          <span>SHARD_404</span>
        </button>
      )}
    </div>
  );
}
