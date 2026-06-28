import type { Metadata } from "next";
import ContactView from "@/components/contact/ContactView";

export const metadata: Metadata = {
  title: "Contact the Concierge",
  description:
    "Reach the Tareq and Co client care team for private consultations, made-to-measure enquiries and support.",
};

export default function ContactPage() {
  return <ContactView />;
}
