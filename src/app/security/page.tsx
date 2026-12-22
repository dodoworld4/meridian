import type { Metadata } from "next";
import { LegalPage, legalContact } from "@/components/meridian/legal-page";
import { pageMetadata } from "@/lib/site";

export const metadata: Metadata = pageMetadata({ title: "Security and data handling | Meridian", path: "/security" });

export default function SecurityPage() {
  return <LegalPage title="Security and data handling">
    <p>Use this overview to assess Meridian before sharing business data. For a procurement review or a security question, contact <a href={`mailto:${legalContact}`}>{legalContact}</a>.</p>
    <section><h2>Account and campaign access</h2><p>Campaign research and exports require a signed-in account. Campaign endpoints check ownership before returning records. The owner account can block access to Meridian. Do not share your password or API keys with other users.</p></section>
    <section><h2>Connected services and research</h2><p>Research queries, relevant campaign context, and source excerpts are sent to search and AI providers to generate results. Connected prospect data providers receive requests when their features are used. Avoid putting confidential or sensitive personal information in research briefs.</p></section>
    <section><h2>API keys</h2><p>Newly saved Apollo and Lusha keys are encrypted by the application before database storage. You can remove your keys in Integrations and revoke them with the provider. Legacy key storage and the deployed configuration have not been independently audited.</p></section>
    <section><h2>Exports and outreach</h2><p>Campaign CSV exports contain business contact information and may contain research and email drafts. Handle downloaded files under your own access and retention policies. A draft or CSV export does not send an email. Direct CRM synchronization and Outlook sending are not available in this release.</p></section>
    <section><h2>Review status and requests</h2><p>We do not claim SOC 2 or ISO 27001 certification, an independent penetration test, or an enterprise service-level agreement. Ask us about your requirements before uploading regulated data. Send security reports, deletion requests, and questions about retention to <a href={`mailto:${legalContact}`}>{legalContact}</a>; do not include passwords or API keys.</p></section>
    <p>See the <a href="/privacy">Privacy Policy</a> and <a href="/terms">Terms of Service</a> for further information.</p>
  </LegalPage>;
}
