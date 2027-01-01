"use client";

import { useEffect, useState } from "react";

type State = { loading: boolean; eligible: boolean; linked: boolean; message: string };

export function AnalyticsProfileLink() {
  const [state, setState] = useState<State>({ loading: true, eligible: false, linked: false, message: "" });
  useEffect(() => {
    let active = true;
    void fetch("/api/readers/analytics-link", { credentials: "same-origin", cache: "no-store" }).then(async (response) => {
      const body = await response.json() as { eligible?: boolean; linked?: boolean };
      if (active) setState({ loading: false, eligible: response.ok && body.eligible === true, linked: response.ok && body.linked === true, message: "" });
    }).catch(() => { if (active) setState({ loading: false, eligible: false, linked: false, message: "Link status could not be checked. Try again." }); });
    return () => { active = false; };
  }, []);

  async function update(linked: boolean) {
    setState((current) => ({ ...current, loading: true, message: "" }));
    try {
      const response = await fetch("/api/readers/analytics-link", { method: "PATCH", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ linked }) });
      const body = await response.json() as { linked?: boolean; error?: string };
      if (!response.ok) throw new Error(body.error === "analytics_consent_required" ? "Accept optional analytics first, then refresh this section." : "The profile link could not be updated. Try again.");
      setState({ loading: false, eligible: true, linked: body.linked === true, message: linked ? "This browser’s retained consented activity is now linked." : "This browser’s activity is no longer linked to your profile." });
    } catch (error) {
      setState((current) => ({ ...current, loading: false, message: error instanceof Error ? error.message : "The profile link could not be updated." }));
    }
  }

  return <section className="account-profile-link"><h2>Optional analytics identity</h2><p>Analytics remains optional. If you explicitly link this browser, administrators can see your display name and verified account email alongside its retained consented activity. This includes earlier retained activity from this browser after you accepted analytics. Use this only on a browser you control; other people who used the same browser may be included. Unlinking removes that identity association; withdrawing analytics deletes the browser’s analytics history.</p>{state.eligible ? <p role="status">{state.linked ? "This browser is linked to your reader profile." : "This browser is not linked to your reader profile."}</p> : <p role="status">Accept analytics in the site footer before linking this browser. Signing in does not link activity automatically.</p>}<button className="button secondary" type="button" disabled={state.loading || !state.eligible} onClick={() => void update(!state.linked)}>{state.loading ? "Checking…" : state.linked ? "Unlink this browser" : "Link this browser"}</button>{state.message ? <p role="status">{state.message}</p> : null}</section>;
}
