import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase.js";

const numberText = new Intl.NumberFormat("en-IN");
const dateText = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });

export default function SponsoredAdDashboard({ campaigns }) {
  const [days, setDays] = useState(7);
  const [refresh, setRefresh] = useState(0);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let disposed = false;
    setStats(null);
    setError(false);

    async function load() {
      const { data, error } = await supabase.rpc("admin_sponsored_ad_stats", { p_days: days });
      if (disposed) return;
      if (error) setError(true);
      else setStats(data ?? []);
    }
    load();
    return () => { disposed = true; };
  }, [days, refresh, campaigns]);

  const total = stats?.reduce((sum, row) => sum + Number(row.total_clicks), 0);
  const campaignsWithClicks = stats?.filter(row => Number(row.total_clicks) > 0).length;

  return (
    <section className="card sponsored-stats" aria-label="Ad performance">
      <h2>Ad performance</h2>
      <div className="sponsored-stats-controls">
        <label>Click period
          <select value={days} onChange={event => setDays(Number(event.target.value))}>
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={0}>All time</option>
          </select>
        </label>
        <button type="button" className="outline" onClick={() => setRefresh(value => value + 1)}>Refresh</button>
      </div>
      {error && <p className="msg err" role="alert">Could not load ad performance. Refresh to try again.</p>}
      {!error && stats === null && <p className="hint" role="status">Loading ad performance…</p>}
      {stats && <>
        <dl className="sponsored-stats-summary">
          <div><dt>Total clicks</dt><dd>{numberText.format(total)}</dd></div>
          <div><dt>Campaigns with clicks</dt><dd>{numberText.format(campaignsWithClicks)}</dd></div>
        </dl>
        {stats.length === 0 ? <p className="hint">No campaigns to report yet.</p> :
          <table className="sponsored-stats-table" aria-label="Clicks by campaign">
            <thead><tr><th scope="col">Campaign</th><th scope="col">Clicks</th><th scope="col">Unique Travellers</th></tr></thead>
            <tbody>{stats.map(row => (
              <tr key={row.ad_id}>
                <th scope="row">
                  {row.business_name}
                  <small>{row.town_name} · {dateText.format(new Date(row.starts_at))}</small>
                </th>
                <td>{numberText.format(row.total_clicks)}</td>
                <td>{numberText.format(row.unique_travellers)}</td>
              </tr>
            ))}</tbody>
          </table>}
        <p className="hint">Unique Travellers counts each signed-in account once per campaign in the selected period. Dates use India time.</p>
      </>}
    </section>
  );
}
