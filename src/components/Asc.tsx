// Each ascendancy has its own colour so builds are easy to tell apart at a glance.
const ASC: Record<string, { color: string; icon: string }> = {
  Infiltrator: { color: '#3fbfa2', icon: '🪤' },
  Assassin: { color: '#d4505c', icon: '🗡️' },
  'Martial Artist': { color: '#e3a23f', icon: '👊' },
  'Acolyte of Chayula': { color: '#a678e8', icon: '🌀' },
  Invoker: { color: '#5b9cec', icon: '⚡' },
};

export const ascColor = (name: string) => ASC[name]?.color ?? '#c8a96a';

export function AscBadge({ name }: { name: string }) {
  const a = ASC[name];
  return (
    <span className="asc-badge" style={{ ['--asc' as any]: a?.color ?? '#c8a96a' }}>
      <span>{a?.icon ?? '✦'}</span>{name}
    </span>
  );
}
