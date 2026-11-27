// Downloads the monthly file as CSV, which opens in Excel and Google Sheets.
// PDF is generated from the same rows once the layout is agreed with the seller.
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySession } from "../../../lib/auth.ts";
import { getAdmin } from "../../../lib/adminStore.ts";
import { can } from "../../../lib/permissions.ts";
import { monthlyCsv } from "../../../lib/monthlyReport.ts";
import { record } from "../../../lib/activityLog.ts";

export async function GET(request: Request) {
  const userId = verifySession((await cookies()).get(SESSION_COOKIE)?.value);
  const admin = userId ? await getAdmin(userId) : undefined;
  if (!admin || !can(admin, "view_monthly_files")) {
    return new Response("Not allowed", { status: 403 });
  }

  const month = new URL(request.url).searchParams.get("month") ?? "";
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return new Response("Use a month in the form YYYY-MM", { status: 400 });
  }

  await record(admin.name, `Downloaded monthly file for ${month}`);
  return new Response(await monthlyCsv(month), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="sales-${month}.csv"`,
    },
  });
}
