// Скелет страницы, пока сервер собирает данные (API или снимок).
export default function Loading() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-6" aria-busy="true" aria-label="Загрузка">
      <div className="h-44 rounded-xl border border-line bg-surface p-6">
        <div className="h-4 w-48 animate-pulse rounded bg-line" />
        <div className="mt-5 h-9 w-2/3 animate-pulse rounded bg-line" />
        <div className="mt-4 h-4 w-1/2 animate-pulse rounded bg-line" />
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-56 rounded-xl border border-line bg-surface p-5">
            <div className="h-10 w-10 animate-pulse rounded-lg bg-line" />
            <div className="mt-4 h-4 w-3/4 animate-pulse rounded bg-line" />
            <div className="mt-3 h-4 w-1/2 animate-pulse rounded bg-line" />
          </div>
        ))}
      </div>
    </div>
  );
}
