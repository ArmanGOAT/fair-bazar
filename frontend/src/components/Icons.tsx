import type { SVGProps } from "react";

const base = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export function Logo(props: SVGProps<SVGSVGElement>) {
  // Знак проекта: глобус с биржевыми свечами и стрелкой роста (из fair_bazar_logo_globe_candles.html).
  // Тот же рисунок лежит в app/icon.svg (вкладка браузера).
  return (
    <svg viewBox="0 0 120 120" aria-hidden {...props}>
      <circle cx="60" cy="60" r="42" fill="none" stroke="#1f3a68" strokeWidth="5" />
      <ellipse cx="60" cy="60" rx="18" ry="42" fill="none" stroke="#1f3a68" strokeWidth="3" />
      <path d="M18 60H102" stroke="#1f3a68" strokeWidth="3" />
      <path d="M25 38Q60 26 95 38" fill="none" stroke="#1f3a68" strokeWidth="3" />
      <g stroke="#ffffff" strokeWidth="4" paintOrder="stroke">
        <rect x="55" y="74" width="9" height="24" rx="1.5" fill="#1e9e5a" />
        <rect x="67" y="64" width="9" height="34" rx="1.5" fill="#1e9e5a" />
        <rect x="79" y="70" width="9" height="28" rx="1.5" fill="#1e9e5a" />
        <rect x="91" y="56" width="9" height="42" rx="1.5" fill="#1e9e5a" />
      </g>
      <g stroke="#1e9e5a" strokeWidth="2.5" strokeLinecap="round">
        <path d="M59.5 69V74M71.5 59V64M83.5 65V70M95.5 51V56" />
      </g>
      <polyline points="20,88 46,68 60,76 80,52" fill="none" stroke="#ffffff" strokeWidth="10" strokeLinejoin="round" strokeLinecap="round" />
      <polyline points="20,88 46,68 60,76 80,52" fill="none" stroke="#1f3a68" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M80 52L100 32" stroke="#ffffff" strokeWidth="10" strokeLinecap="round" />
      <path d="M80 52L99 33" stroke="#d63a2a" strokeWidth="5" strokeLinecap="round" />
      <path d="M108 24L91 29L103 41Z" fill="#d63a2a" stroke="#ffffff" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

export function ProductIcon({ name, ...props }: { name: string } & SVGProps<SVGSVGElement>) {
  if (name === "flame")
    return (
      <svg viewBox="0 0 24 24" {...base} {...props}>
        <path d="M12 3s5 4.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 1.5-4s.5 2 2 2c0-3 1.5-5.5 1.5-8z" />
      </svg>
    );
  if (name === "sugar")
    // кубики сахара
    return (
      <svg viewBox="0 0 24 24" {...base} {...props}>
        <path d="M4 10l5-2.5 5 2.5v6l-5 2.5L4 16zM4 10l5 2.5 5-2.5M9 12.5v6" />
        <path d="M14 10.5l3-1.5 3.5 1.75v4.5L17 17l-3-1.5M17 13l3.5-1.75M17 13v4" />
      </svg>
    );
  if (name === "bag")
    // мешок муки
    return (
      <svg viewBox="0 0 24 24" {...base} {...props}>
        <path d="M8 4h8l-1.5 3c3 1.5 4.5 4.5 4.5 8a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5c0-3.5 1.5-6.5 4.5-8z" />
        <path d="M9.5 7h5M10 14h4" />
      </svg>
    );
  if (name === "fuel")
    return (
      <svg viewBox="0 0 24 24" {...base} {...props}>
        <path d="M4 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16M3 21h13M4 10h11M15 8h2a2 2 0 0 1 2 2v6a1.5 1.5 0 0 0 3 0V8l-3-3" />
      </svg>
    );
  return (
    <svg viewBox="0 0 24 24" {...base} {...props}>
      <path d="M12 21V8M12 8c0-2.5 2-4 2-4s1 2.5-2 4zM12 8c0-2.5-2-4-2-4s-1 2.5 2 4zM12 13c1-2 4-2.5 4-2.5s-.5 3-4 3.5zM12 13c-1-2-4-2.5-4-2.5s.5 3 4 3.5zM12 18c1-2 4-2.5 4-2.5s-.5 3-4 3.5zM12 18c-1-2-4-2.5-4-2.5s.5 3 4 3.5z" />
    </svg>
  );
}

export function ArrowRight(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" {...base} {...props}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

export function Check(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" {...base} strokeWidth={2.2} {...props}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

export function Cross(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" {...base} strokeWidth={2.2} {...props}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

export function Lock(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" {...base} {...props}>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

export function Info(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" {...base} {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8h.01" />
    </svg>
  );
}

export function Sparkle(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" {...base} {...props}>
      <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />
    </svg>
  );
}
