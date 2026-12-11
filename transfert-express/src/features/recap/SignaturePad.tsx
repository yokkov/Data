/**
 * Signature tactile (doigt, stylet, souris) via Pointer Events sur un <canvas>.
 * Exporte un PNG en data URL ; gère la densité d'écran (Retina / iPad).
 */
import { Eraser } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '../../components/ui';

const HEIGHT_PX = 180;

export function SignaturePad({ value, onChange }: { value: string; onChange: (dataUrl: string) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const dirty = useRef(false);
  const [hasInk, setHasInk] = useState(Boolean(value));

  const setup = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    canvas.width = width * ratio;
    canvas.height = HEIGHT_PX * ratio;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0f172a';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, HEIGHT_PX);
    if (value) {
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0, width, HEIGHT_PX);
      img.src = value;
    }
  }, [value]);

  // Ne redessine pas pendant qu'on signe (value change à chaque fin de trait).
  useEffect(() => {
    if (!dirty.current) setup();
  }, [setup]);

  useEffect(() => {
    const onResize = () => {
      dirty.current = false;
      setup();
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [setup]);

  const point = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  const down = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = event.currentTarget.getContext('2d');
    if (!ctx) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drawing.current = true;
    dirty.current = true;
    const { x, y } = point(event);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.1, y + 0.1);
    ctx.stroke();
  };

  const move = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const ctx = event.currentTarget.getContext('2d');
    if (!ctx) return;
    const { x, y } = point(event);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const up = () => {
    if (!drawing.current) return;
    drawing.current = false;
    setHasInk(true);
    onChange(canvasRef.current?.toDataURL('image/png') ?? '');
  };

  const clear = () => {
    dirty.current = false;
    setHasInk(false);
    onChange('');
    // value devient '' → setup() repeint le fond blanc.
    requestAnimationFrame(setup);
  };

  return (
    <div className="flex flex-col gap-2">
      <canvas
        ref={canvasRef}
        style={{ height: HEIGHT_PX, touchAction: 'none' }}
        className="w-full cursor-crosshair rounded-xl border-2 border-dashed border-slate-500 bg-white"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onPointerLeave={up}
        aria-label="Zone de signature client"
      />
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>{hasInk ? 'Signature enregistrée' : 'Le client signe avec le doigt ou un stylet'}</span>
        <Button tone="ghost" onClick={clear} disabled={!hasInk}>
          <Eraser className="size-4" /> Effacer
        </Button>
      </div>
    </div>
  );
}
