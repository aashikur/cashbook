export default function ExpenseDetailLoading() {
  return (
    <div className="min-h-screen flex flex-col bg-canvas pb-28">
      <header className="sticky top-0 z-40 bg-surface border-b border-border-subtle px-4 py-3">
        <div className="max-w-xl mx-auto flex items-center justify-between animate-pulse">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-slate-200/70" />
            <div className="h-5 w-36 bg-slate-200/70 rounded-md" />
          </div>
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-full bg-slate-200/70" />
            <div className="w-10 h-10 rounded-full bg-slate-200/70" />
          </div>
        </div>
      </header>
      <main className="max-w-xl mx-auto w-full px-4 pt-5 flex flex-col gap-5 flex-1 animate-pulse">
        <div className="grid grid-cols-2 gap-3">
          <div className="h-24 rounded-2xl bg-blue-500/20" />
          <div className="h-24 rounded-2xl bg-rose-500/20" />
        </div>
        <div className="h-16 rounded-2xl bg-surface border border-border-subtle" />
        <div className="flex flex-col gap-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="h-16 rounded-2xl bg-surface border border-border-subtle/50"
            />
          ))}
        </div>
      </main>
    </div>
  );
}
