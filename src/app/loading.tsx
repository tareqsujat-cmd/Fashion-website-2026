/** Route-level skeleton shown during navigation/suspense. */
export default function Loading() {
  return (
    <div className="container-luxe py-24">
      <div className="skeleton h-4 w-32 rounded-full" />
      <div className="mt-6 skeleton h-16 w-2/3 rounded-2xl" />
      <div className="mt-14 grid grid-cols-2 gap-6 md:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex flex-col gap-3">
            <div className="skeleton aspect-[3/4] w-full rounded-2xl" />
            <div className="skeleton h-3 w-1/2 rounded-full" />
            <div className="skeleton h-4 w-3/4 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
