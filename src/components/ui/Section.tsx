import { cn } from "@/lib/utils";

/** Consistent vertical rhythm wrapper for page sections. */
export default function Section({
  children,
  className,
  id,
  container = true,
}: {
  children: React.ReactNode;
  className?: string;
  id?: string;
  container?: boolean;
}) {
  return (
    <section id={id} className={cn("relative py-20 md:py-28", className)}>
      {container ? <div className="container-luxe">{children}</div> : children}
    </section>
  );
}
