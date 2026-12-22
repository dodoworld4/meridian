import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, legalContact } from "@/components/meridian/legal-page";
import { pageMetadata } from "@/lib/site";

export const metadata: Metadata = pageMetadata({ title: "Terms of Service | Meridian", path: "/terms" });

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service">
      <p>These terms govern your use of Meridian, operated by Meridian Labs, including the web app and any managed research you order. By creating an account or using Meridian, you agree to these terms. If you use Meridian on behalf of an organization, you represent that you have authority to agree on its behalf.</p>
      <section>
        <h2>Your account and workspace</h2>
        <p>Keep your account information accurate and protect your password, integration keys, and access to your workspace. Tell us if you suspect unauthorized use. You retain your rights in the data you submit and authorize us to process it to provide and support the service as described in the <Link href="/privacy">Privacy Policy</Link>.</p>
      </section>
      <section>
        <h2>Acceptable use and outreach</h2>
        <p>Use Meridian for lawful business purposes and submit data you have permission to use. Follow applicable privacy, anti-spam, and marketing rules, including honoring opt-outs. Avoid unsolicited bulk abuse, deceptive or harassing outreach, credential misuse, and attempts to access other workspaces or circumvent service limits. You’re responsible for the prospects you contact and for reviewing and approving messages before sending.</p>
      </section>
      <section>
        <h2>Research and generated content</h2>
        <p>Research briefs, scores, contact details, and outreach drafts can contain errors or become outdated. Verify important facts and review source links before relying on a result or contacting someone. Managed research delivers the items described in your order. Meridian makes no promise of a response, meeting, sale, or other business outcome.</p>
      </section>
      <section>
        <h2>Integrations</h2>
        <p>Optional integrations such as Apollo, Lusha, and ChatGPT may require separate accounts, permissions, or fees. Their providers’ terms apply to your use of those services. Disconnect an integration if you want to stop future access through it.</p>
      </section>
      <section>
        <h2>Plans, orders, and payments</h2>
        <p>Plan limits and managed research deliverables are described in the offer you select. Before paying, review the price, currency, any applicable renewal terms, and any cancellation or refund conditions presented with the offer. For questions about an order, cancellation, or refund, email <a href={`mailto:${legalContact}`}>{legalContact}</a> with your order reference. These terms preserve any rights you have under applicable law.</p>
      </section>
      <section>
        <h2>Availability and account access</h2>
        <p>Features may change or be temporarily unavailable. We may restrict access to address abuse, security threats, or material violations of these terms. We’ll post changes to these terms here and provide additional notice when required.</p>
      </section>
      <section>
        <h2>Contact</h2>
        <p>For questions about Meridian or these terms, email <a href={`mailto:${legalContact}`}>{legalContact}</a>.</p>
      </section>
    </LegalPage>
  );
}
