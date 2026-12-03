import type { SVGProps } from "react";

const base = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export function Logo(props: SVGProps<SVGSVGElement>) {
  // Знак проекта: белая лестница — «нормальная» цена; над ней плавная кривая роста,
  // а её верхний участок красный — цена ушла выше нормы. Тот же рисунок лежит в app/icon.svg.
  return (
    <svg viewBox="0 0 40 40" aria-hidden {...props}>
      <defs>
        <linearGradient id="logo-line" gradientUnits="userSpaceOnUse" x1="6" y1="0" x2="32" y2="0">
          <stop offset="0.55" stopColor="#fff" />
          <stop offset="0.55" stopColor="#f04438" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="10" fill="#1f3a68" />
      <g fill="#fff">
        <rect x="6" y="33" width="4.7" height="2" />
        <rect x="10.67" y="29" width="4.7" height="6" />
        <rect x="15.33" y="25" width="4.7" height="10" />
        <rect x="20" y="21" width="4.7" height="14" />
        <rect x="24.67" y="17" width="4.7" height="18" />
        <rect x="29.33" y="13" width="4.67" height="22" />
      </g>
      <path d="M6 29.5 C16 27 24 8 32 6" fill="none" stroke="url(#logo-line)" strokeWidth="1.5" strokeLinecap="round" />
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
