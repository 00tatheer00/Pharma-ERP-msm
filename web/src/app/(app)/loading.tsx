// Shown instantly while a page loads its data, so clicks feel immediate.
export default function Loading() {
  return (
    <div className="animate-pulse" aria-busy="true" aria-label="Loading">
      <div className="mb-2 h-8 w-64 rounded-xl bg-teal-200/70" />
      <div className="mb-6 h-4 w-80 rounded-lg bg-teal-100" />
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-24 rounded-2xl bg-gradient-to-br from-teal-200/80 to-cyan-200/80" />
        ))}
      </div>
      <div className="space-y-3 rounded-2xl bg-white/80 p-5 ring-1 ring-teal-100">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-5 rounded-lg bg-teal-100/80" />
        ))}
      </div>
    </div>
  );
}
