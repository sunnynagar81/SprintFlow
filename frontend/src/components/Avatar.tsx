const PALETTE = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6'];

export function initialsOf(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('') || '?';
}

export default function Avatar({ name, size = 28 }: { name: string; size?: number }) {
  const color = PALETTE[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % PALETTE.length];
  return (
    <span className="avatar" title={name} style={{ width: size, height: size, background: color, fontSize: Math.round(size * 0.38) }}>
      {initialsOf(name)}
    </span>
  );
}
