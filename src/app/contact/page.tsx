import type { Metadata } from "next";
import { ContactForm } from "@/components/meridian/contact-form";
import { VosSiteFooter, VosSiteNav, VosPageHero } from "@/components/meridian/landing/voiceos/site-chrome";
import { pageMetadata } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  title: "Contact Meridian",
  description: "Questions about Meridian plans, security or managed research? Send the team a message.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <div className="vos min-h-screen bg-white">
      <VosSiteNav active="/contact" />
      <main>
        <VosPageHero
          eyebrow="Contact"
          title="Talk to Meridian"
          description="Questions about plans, security, managed research or your workspace? Send a message and we will reply by email."
        />
        <section className="px-6 py-14">
          <div className="mx-auto max-w-2xl">
            <ContactForm />
          </div>
        </section>
      </main>
      <VosSiteFooter />
    </div>
  );
}
