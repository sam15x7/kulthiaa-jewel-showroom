import Link from "next/link";

export default function NotFound() {
  return (
    <section className="wrap py-32">
      <h1 className="display text-[clamp(2.8rem,6vw,5rem)] text-obsidian">We could not find that page.</h1>
      <p className="mt-5 max-w-md text-[1.0625rem] text-stone">
        The piece or collection may have moved. The catalogue lists everything we are showing.
      </p>
      <div className="mt-8 flex gap-3">
        <Link href="/catalog" className="btn btn-ink">
          Browse the catalogue
        </Link>
        <Link href="/" className="btn btn-line">
          Back to the home page
        </Link>
      </div>
    </section>
  );
}
