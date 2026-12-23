import CheckoutClient from "./CheckoutClient";

export const metadata = {
  title: "Pay for your CV | CribMatch",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function CvCheckoutPage({ params, searchParams }) {
  const { id } = await params;
  const query = await searchParams;
  return <main className="min-h-[70vh] bg-slate-100 px-4 py-16">
    <CheckoutClient id={id} accessKey={typeof query.key === "string" ? query.key : ""} />
  </main>;
}
