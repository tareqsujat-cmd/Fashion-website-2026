import Link from "next/link";
import Button from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="container-luxe flex min-h-[70vh] flex-col items-center justify-center gap-8 py-24 text-center">
      <span className="font-display text-[28vw] leading-none text-white/5 md:text-[18vw]">
        404
      </span>
      <div className="-mt-[12vw] flex flex-col items-center gap-5 md:-mt-[8vw]">
        <span className="font-sans-luxe text-[11px] uppercase tracking-luxe text-gold">
          Page not found
        </span>
        <h1 className="max-w-xl font-display text-4xl text-cream md:text-6xl">
          This piece has left the atelier
        </h1>
        <p className="max-w-md text-mist">
          The page you are looking for may have been moved or no longer exists.
          Let us guide you back.
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-4">
          <Button href="/" variant="solid" size="lg">
            Return home
          </Button>
          <Link
            href="/shop"
            className="font-sans-luxe text-xs uppercase tracking-wide-luxe text-cream underline-offset-4 hover:text-gold hover:underline"
          >
            Or explore the collection →
          </Link>
        </div>
      </div>
    </div>
  );
}
