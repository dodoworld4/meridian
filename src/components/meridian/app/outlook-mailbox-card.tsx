"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/client-api";

export default function OutlookMailboxCard() {
  const [mailbox, setMailbox] = useState<Awaited<ReturnType<typeof api.outlookMailbox>>>();
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const result = new URLSearchParams(window.location.search).get("outlook");
    if (result) setNotice(result === "connected" ? "Outlook connected." : "Outlook could not connect. Try again or check your Microsoft account permissions.");
    let active = true;
    api.outlookMailbox().then((data) => { if (active) setMailbox(data); })
      .catch(() => { if (active) setNotice("Could not check the Outlook connection."); });
    return () => { active = false; };
  }, []);

  async function disconnect() {
    setBusy(true);
    try {
      await api.disconnectOutlook();
      setMailbox({ configured: true, email: null });
      setNotice("Outlook disconnected.");
    } catch {
      setNotice("Could not disconnect Outlook. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="glass rounded-xl p-4 sm:p-5" aria-labelledby="outlook-mailbox-title">
      <h2 id="outlook-mailbox-title" className="font-semibold">Outlook mailbox</h2>
      <p className="mt-1 break-words text-sm text-inkmuted">
        {mailbox?.email ? `Connected as ${mailbox.email}` : mailbox && !mailbox.configured
          ? "Outlook sending is awaiting Microsoft app setup."
          : "Send campaign emails from your Outlook or Microsoft 365 mailbox."}
      </p>
      {notice && <p role="status" className="mt-2 text-sm">{notice}</p>}
      {mailbox?.configured && (
        <div className="mt-3 flex flex-wrap gap-2">
          <form method="post" action="/api/outlook/connect">
            <Button size="sm" type="submit" disabled={busy}>{mailbox.email ? "Reconnect Outlook" : "Connect Outlook"}</Button>
          </form>
          {mailbox.email && <Button variant="outline" size="sm" disabled={busy} onClick={() => void disconnect()}>Disconnect</Button>}
        </div>
      )}
    </section>
  );
}
