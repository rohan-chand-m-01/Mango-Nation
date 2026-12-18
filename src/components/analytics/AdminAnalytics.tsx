import { z } from "zod";
import { serviceClient } from "@/lib/operations/auth";
import type { AnalyticsReport } from "@/lib/analytics/types";

const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
});
const labelFormat = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", day: "numeric", month: "short" });
const countFormat = new Intl.NumberFormat("en-IN");
const percentFormat = new Intl.NumberFormat("en-IN", { style: "percent", maximumFractionDigits: 1 });
const day = z.iso.date();
const toMidnight = (date: string) => Date.parse(date + "T00:00:00Z");
const daysApart = (from: string, to: string) => (toMidnight(to) - toMidnight(from)) / 86_400_000;

type DateParams = { from?: string | string[]; to?: string | string[] };

export async function AdminAnalytics({ params }: { params: DateParams }) {
  const today = dayFormat.format(new Date());
  const defaultFrom = new Date(toMidnight(today) - 29 * 86_400_000).toISOString().slice(0, 10);
  const parsedFrom = day.safeParse(params.from);
  const parsedTo = day.safeParse(params.to);
  const rangeValid = parsedFrom.success && parsedTo.success && parsedFrom.data <= parsedTo.data
    && parsedTo.data <= today && daysApart(parsedFrom.data, parsedTo.data) < 90;
  const from = rangeValid ? parsedFrom.data : defaultFrom;
  const to = rangeValid ? parsedTo.data : today;
  const invalid = (params.from !== undefined || params.to !== undefined) && !rangeValid;
  const result = await serviceClient()?.rpc("website_analytics", { p_from: from, p_to: to });
  const analytics = result?.error ? null : result?.data as AnalyticsReport | undefined;

  return (
    <section id="website-analytics" className="ops-section ops-analytics" aria-labelledby="website-analytics-heading">
      <h2 id="website-analytics-heading">Website and checkout analytics</h2>
      <form action="/admin#website-analytics" className="ops-analytics-range">
        <label>From <input type="date" name="from" defaultValue={from} max={today} required/></label>
        <label>Through <input type="date" name="to" defaultValue={to} max={today} required/></label>
        <button type="submit">Show analytics</button>
      </form>
      {invalid && <p role="alert">Choose a date range of up to 90 days ending today or earlier. Showing the last 30 days.</p>}
      {analytics ? <Report analytics={analytics}/> : <p role="status">Analytics could not be loaded. Try refreshing the dashboard.</p>}
    </section>
  );
}

function Report({ analytics }: { analytics: AnalyticsReport }) {
  const metrics = [
    ["Page views", countFormat.format(analytics.pageViews)],
    ["Visits", countFormat.format(analytics.visits)],
    ["Product views", countFormat.format(analytics.productViews)],
    ["Cart additions", countFormat.format(analytics.cartAdds)],
    ["Checkout starts", countFormat.format(analytics.checkoutStarts)],
    ["Paid orders", countFormat.format(analytics.paidOrders)],
    ["Visit conversion", analytics.visits ? percentFormat.format(analytics.convertedVisits / analytics.visits) : "—"],
  ];
  return (
    <>
      <dl className="ops-analytics-metrics">
        {metrics.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      <p className="ops-analytics-note">Traffic counts visits that allow analytics. Conversion is the share of those visits with a Razorpay capture in the selected period. Paid orders include all recorded captures, including orders later refunded.</p>
      <details open>
        <summary>Daily breakdown · India Standard Time</summary>
        <table>
          <thead><tr><th scope="col">Date</th><th scope="col">Page views</th><th scope="col">Visits</th><th scope="col">Paid orders</th></tr></thead>
          <tbody>{analytics.days.toReversed().map(entry => (
            <tr key={entry.day}>
              <th scope="row"><time dateTime={entry.day}>{labelFormat.format(new Date(toMidnight(entry.day)))}</time></th>
              <td>{countFormat.format(entry.pageViews)}</td>
              <td>{countFormat.format(entry.visits)}</td>
              <td>{countFormat.format(entry.paidOrders)}</td>
            </tr>
          ))}</tbody>
        </table>
      </details>
    </>
  );
}
