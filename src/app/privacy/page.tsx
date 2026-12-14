import type { Metadata } from "next";
import { LegalPage, legalContact } from "@/components/meridian/legal-page";

export const metadata: Metadata = { title: "Privacy Policy | Meridian" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy">
      <p>Meridian Labs operates Meridian, a business prospect research and outreach workspace. This policy covers how we handle personal information on our website, in the app, and when you request managed research or connect an integration.</p>
      <section>
        <h2>Information we collect</h2>
        <p>We collect account details such as your name, work email, and company. If you sign in with Google, we receive basic profile information needed for sign-in. We handle the information you submit to Meridian, including buyer descriptions, research prompts, imported prospect records, business contact details, campaign notes, drafts, and managed research requests.</p>
        <p className="mt-3">Prospect information may come from public websites, customer uploads, or a connected provider such as Apollo or Lusha. It can include a person’s name, employer, role, business email or phone number, and source links. We also process session cookies, usage and security logs, and transaction records needed to operate the service. Where a paid order uses Razorpay checkout, payment details are submitted to Razorpay.</p>
      </section>
      <section>
        <h2>Why we use this information</h2>
        <p>We use it to sign users in, manage workspaces, fulfill research requests, find and organize business prospects, generate research briefs and outreach drafts, process orders, provide support, and protect the service from abuse. Where a legal basis is required, we rely as applicable on fulfilling our agreement with you, legitimate interests in operating and securing the service, compliance with legal obligations, or consent for optional processing that requires it.</p>
      </section>
      <section>
        <h2>Service providers and integrations</h2>
        <p>Meridian uses hosting and database providers to run the service, Tavily to search the web, and AI providers, including Vercel AI Gateway, to generate research and drafts. Search queries, relevant prospect and campaign context, and source excerpts may be sent to those providers to deliver the feature. We use email infrastructure for account messages such as password recovery.</p>
        <p className="mt-3">If you connect Apollo, Lusha, ChatGPT, or Outlook, Meridian exchanges the information needed for the features you authorize. An Outlook connection stores the mailbox address and an encrypted credential. When you confirm a send, Meridian shares the recipient, subject, and message with Microsoft to submit the email. Disconnecting Outlook removes the stored connection. ChatGPT can receive workspace information exposed through the connection when you invoke a connected feature. Third-party services also handle information under their own terms and privacy policies. Providers may process data in countries other than your own.</p>
      </section>
      <section>
        <h2>Retention and security</h2>
        <p>We keep personal information for as long as needed to provide the service, resolve disputes, protect the app, or meet legal obligations. Retention varies by the type and purpose of the data. Meridian uses account access controls and encrypts stored Apollo and Lusha keys. You can remove those keys in Integrations and disconnect ChatGPT from the connected apps settings.</p>
      </section>
      <section>
        <h2>Your choices and privacy requests</h2>
        <p>Depending on where you live, you may have rights to access, correct, delete, obtain, restrict, or object to certain uses of your personal information. If you appear in a Meridian prospect record, you can also request a correction or removal. Email <a href={`mailto:${legalContact}`}>{legalContact}</a> and tell us which information the request concerns. We may ask for information needed to verify the request. If an independent Meridian customer collected or controls the information, you may also need to contact that customer directly.</p>
      </section>
      <section>
        <h2>Changes to this policy</h2>
        <p>We’ll post updates here and revise the effective date. Where required, we’ll give additional notice.</p>
      </section>
    </LegalPage>
  );
}
