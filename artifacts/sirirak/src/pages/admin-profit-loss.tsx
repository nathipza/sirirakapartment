import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ResponsiveContainer,
} from "recharts";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Printer } from "lucide-react";

// ─── constants ─────────────────────────────────────────────────────────────────

const MONTH_ABBR = ["ม.ค.","ก.พ.","มี.ค.","เม.ย.","พ.ค.","มิ.ย.","ก.ค.","ส.ค.","ก.ย.","ต.ค.","พ.ย.","ธ.ค."];
const THAI_MONTHS = ["มกราคม","กุมภาพันธ์","มีนาคม","เมษายน","พฤษภาคม","มิถุนายน","กรกฎาคม","สิงหาคม","กันยายน","ตุลาคม","พฤศจิกายน","ธันวาคม"];

// ─── types ─────────────────────────────────────────────────────────────────────

type IERecord = {
  id: number;
  building: string;
  month: string;
  rentAmount: number;
  depositAmount: number;
  waterAmount: number;
  electricityAmount: number;
  followupAmount: number;
  outstandingAmount: number;
  otherIncome: number;
  otherExpense?: number;
};

type OEMonthlyData = {
  year: number;
  monthly: { month: number; total: number }[];
};

type MonthlyRow = {
  monthNum: number;
  name: string;
  income: number;
  expense: number;
  profit: number;
};

// ─── helpers ───────────────────────────────────────────────────────────────────

function authHeaders(): HeadersInit {
  const token = localStorage.getItem("sirirak_admin_token");
  return token
    ? { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }
    : { "Content-Type": "application/json" };
}

async function apiFetch<T = unknown>(url: string): Promise<T> {
  const res = await fetch(url, { headers: authHeaders() });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((body as { error?: string }).error ?? `HTTP ${res.status}`);
  return body as T;
}

function formatAmt(n: number): string {
  return n.toLocaleString("th-TH", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function buddhistYear(): number {
  return new Date().getFullYear() + 543;
}

function yearOptions(): string[] {
  const cy = buddhistYear();
  const opts: string[] = [];
  for (let y = cy; y >= cy - 4; y--) opts.push(String(y));
  return opts;
}

function ieRecordIncome(r: IERecord): number {
  return (
    (r.rentAmount || 0) +
    (r.depositAmount || 0) +
    (r.waterAmount || 0) +
    (r.electricityAmount || 0) +
    (r.followupAmount || 0) +
    (r.outstandingAmount || 0) +
    (r.otherIncome || 0)
  );
}

function computeMonthlyIncome(records: IERecord[], year: string): number[] {
  const monthly = new Array<number>(12).fill(0);
  for (const r of records) {
    const parts = r.month.split("-");
    const y = parts[0]; const mStr = parts[1];
    if (y !== year || !mStr) continue;
    const m = parseInt(mStr) - 1;
    if (m >= 0 && m < 12) {
      monthly[m] = (monthly[m] ?? 0) + ieRecordIncome(r);
    }
  }
  return monthly;
}

// ─── dashboard cards ───────────────────────────────────────────────────────────

type SummaryCard = {
  label: string;
  value: string;
  sub?: string;
  color: string;
};

function SummaryCards({
  yearlyIncome,
  yearlyExpense,
  monthlyIncome,
  monthlyExpense,
}: {
  yearlyIncome: number;
  yearlyExpense: number;
  monthlyIncome: number;
  monthlyExpense: number;
}) {
  const yearlyProfit = yearlyIncome - yearlyExpense;
  const monthlyProfit = monthlyIncome - monthlyExpense;
  const yearlyPct = yearlyIncome > 0 ? ((yearlyProfit / yearlyIncome) * 100).toFixed(1) : "0";
  const monthlyPct = monthlyIncome > 0 ? ((monthlyProfit / monthlyIncome) * 100).toFixed(1) : "0";

  const isYearlyLoss = yearlyProfit < 0;
  const isMonthlyLoss = monthlyProfit < 0;

  const cards: SummaryCard[] = [
    {
      label: "รายรับปีนี้",
      value: formatAmt(yearlyIncome) + " บาท",
      color: "border-blue-200 bg-blue-50 text-blue-700",
    },
    {
      label: "ค่าใช้จ่ายปีนี้",
      value: formatAmt(yearlyExpense) + " บาท",
      color: "border-red-200 bg-red-50 text-red-700",
    },
    {
      label: isYearlyLoss ? "ขาดทุนปีนี้" : "กำไรปีนี้",
      value: (isYearlyLoss ? "−" : "+") + formatAmt(Math.abs(yearlyProfit)) + " บาท",
      sub: `${isYearlyLoss ? "−" : ""}${yearlyPct}% ของรายรับ`,
      color: isYearlyLoss
        ? "border-orange-200 bg-orange-50 text-orange-700"
        : "border-green-200 bg-green-50 text-green-700",
    },
    {
      label: isMonthlyLoss ? "ขาดทุนเดือนนี้" : "กำไรเดือนนี้",
      value: (isMonthlyLoss ? "−" : "+") + formatAmt(Math.abs(monthlyProfit)) + " บาท",
      sub: `${isMonthlyLoss ? "−" : ""}${monthlyPct}% ของรายรับ`,
      color: isMonthlyLoss
        ? "border-orange-200 bg-orange-50 text-orange-700"
        : "border-emerald-200 bg-emerald-50 text-emerald-700",
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {cards.map((c) => (
        <div key={c.label} className={`rounded-lg border p-3 ${c.color}`}>
          <p className="text-[11px] font-medium opacity-80">{c.label}</p>
          <p className="text-sm font-bold mt-1 leading-snug break-words">{c.value}</p>
          {c.sub && <p className="text-[11px] opacity-70 mt-0.5">{c.sub}</p>}
        </div>
      ))}
    </div>
  );
}

// ─── chart tooltip ─────────────────────────────────────────────────────────────

function CustomTooltip({ active, payload, label }: {
  active?: boolean;
  payload?: { name: string; value: number; fill: string }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-background border rounded-lg shadow-md p-3 text-xs space-y-1 min-w-40">
      <p className="font-medium text-sm mb-2">{label}</p>
      {payload.map((p) => (
        <div key={p.name} className="flex justify-between gap-4">
          <span style={{ color: p.fill }}>{p.name}</span>
          <span className="font-medium tabular-nums">{formatAmt(p.value)} บาท</span>
        </div>
      ))}
    </div>
  );
}

// ─── main dashboard ────────────────────────────────────────────────────────────

type BuildingFilter = "A" | "B" | "all";

function ProfitLossDashboard({ building, year }: { building: BuildingFilter; year: string }) {
  const buildingParam = building !== "all" ? `&building=${building}` : "";
  const ieParam = building !== "all" ? `building=${building}&` : "";

  const { data: ieRecordsRaw, isLoading: ieLoading } = useQuery({
    queryKey: ["pl-ie-records", building, year],
    queryFn: () => apiFetch<{ records: IERecord[] }>(
      `/api/admin/income-expense/records?${ieParam}year=${year}&limit=500`
    ),
  });

  const { data: oeMonthly, isLoading: oeLoading } = useQuery({
    queryKey: ["pl-oe-monthly", building, year],
    queryFn: () => apiFetch<OEMonthlyData>(
      `/api/admin/operating-expenses/monthly?${buildingParam ? buildingParam.slice(1) + "&" : ""}year=${year}`
    ),
  });

  const isLoading = ieLoading || oeLoading;
  const ieRecords = ieRecordsRaw?.records ?? [];

  const cm = new Date().getMonth();
  const cy = buddhistYear();
  const curYearStr = String(cy);

  const monthlyIncome = computeMonthlyIncome(ieRecords, year);
  const monthlyExpense = new Array<number>(12).fill(0);
  for (const row of oeMonthly?.monthly ?? []) {
    if (row.month >= 1 && row.month <= 12) {
      monthlyExpense[row.month - 1] = row.total;
    }
  }

  const yearlyIncome = monthlyIncome.reduce((s, v) => s + v, 0);
  const yearlyExpense = monthlyExpense.reduce((s, v) => s + v, 0);
  const monthlyIncomeThisMonth = year === curYearStr ? (monthlyIncome[cm] ?? 0) : (monthlyIncome[11] ?? 0);
  const monthlyExpenseThisMonth = year === curYearStr ? (monthlyExpense[cm] ?? 0) : (monthlyExpense[11] ?? 0);

  const chartData: MonthlyRow[] = MONTH_ABBR.map((name, i) => ({
    monthNum: i + 1,
    name,
    income: monthlyIncome[i] ?? 0,
    expense: monthlyExpense[i] ?? 0,
    profit: (monthlyIncome[i] ?? 0) - (monthlyExpense[i] ?? 0),
  }));

  if (isLoading) {
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="border rounded-lg p-4 bg-muted/30 h-20 animate-pulse" />
          ))}
        </div>
        <div className="border rounded-lg p-4 bg-muted/20 h-64 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <SummaryCards
        yearlyIncome={yearlyIncome}
        yearlyExpense={yearlyExpense}
        monthlyIncome={monthlyIncomeThisMonth}
        monthlyExpense={monthlyExpenseThisMonth}
      />

      {/* Bar chart */}
      <div className="border rounded-lg p-4">
        <p className="text-sm font-medium mb-4">รายรับ vs ค่าใช้จ่าย (รายเดือน) ปี {year}</p>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={chartData} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis dataKey="name" tick={{ fontSize: 11 }} />
            <YAxis
              tickFormatter={(v: number) => v >= 1000 ? `${(v / 1000).toFixed(0)}K` : String(v)}
              tick={{ fontSize: 11 }}
              width={45}
            />
            <Tooltip content={<CustomTooltip />} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="income" name="รายรับ" fill="#3b82f6" radius={[3, 3, 0, 0]} />
            <Bar dataKey="expense" name="ค่าใช้จ่ายกิจการ" fill="#ef4444" radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Profit/Loss chart */}
      <div className="border rounded-lg p-4">
        <p className="text-sm font-medium mb-4">กำไร/ขาดทุน สุทธิ (รายเดือน) ปี {year}</p>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={chartData} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis dataKey="name" tick={{ fontSize: 11 }} />
            <YAxis
              tickFormatter={(v: number) => v >= 1000 ? `${(v / 1000).toFixed(0)}K` : String(v)}
              tick={{ fontSize: 11 }}
              width={45}
            />
            <Tooltip content={<CustomTooltip />} />
            <Bar
              dataKey="profit"
              name="กำไร/ขาดทุน"
              radius={[3, 3, 0, 0]}
              fill="#22c55e"
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Monthly table */}
      <div className="border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="text-left px-3 py-2 text-xs font-medium text-muted-foreground">เดือน</th>
              <th className="text-right px-3 py-2 text-xs font-medium text-muted-foreground">รายรับ</th>
              <th className="text-right px-3 py-2 text-xs font-medium text-muted-foreground">ค่าใช้จ่าย</th>
              <th className="text-right px-3 py-2 text-xs font-medium text-muted-foreground">กำไร/ขาดทุน</th>
              <th className="text-right px-3 py-2 text-xs font-medium text-muted-foreground hidden sm:table-cell">% กำไร</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {chartData.map((row) => {
              const isLoss = row.profit < 0;
              const pct = row.income > 0 ? ((row.profit / row.income) * 100).toFixed(1) : "—";
              return (
                <tr key={row.monthNum} className={`hover:bg-muted/20 ${row.monthNum === cm + 1 && year === curYearStr ? "bg-primary/5" : ""}`}>
                  <td className="px-3 py-2 text-xs font-medium">
                    {THAI_MONTHS[row.monthNum - 1]}
                    {row.monthNum === cm + 1 && year === curYearStr && (
                      <span className="ml-2 text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded">เดือนนี้</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-blue-600">{formatAmt(row.income)}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-red-600">{formatAmt(row.expense)}</td>
                  <td className={`px-3 py-2 text-right tabular-nums font-semibold ${isLoss ? "text-orange-600" : "text-green-600"}`}>
                    {isLoss ? "−" : "+"}{formatAmt(Math.abs(row.profit))}
                  </td>
                  <td className="px-3 py-2 text-right text-xs text-muted-foreground hidden sm:table-cell">
                    {pct !== "—" ? `${isLoss ? "−" : ""}${Math.abs(parseFloat(pct)).toFixed(1)}%` : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className="border-t bg-muted/30 font-bold">
            <tr>
              <td className="px-3 py-2 text-xs">รวมทั้งปี</td>
              <td className="px-3 py-2 text-right tabular-nums text-blue-600">{formatAmt(yearlyIncome)}</td>
              <td className="px-3 py-2 text-right tabular-nums text-red-600">{formatAmt(yearlyExpense)}</td>
              <td className={`px-3 py-2 text-right tabular-nums ${yearlyIncome - yearlyExpense < 0 ? "text-orange-600" : "text-green-600"}`}>
                {yearlyIncome - yearlyExpense < 0 ? "−" : "+"}{formatAmt(Math.abs(yearlyIncome - yearlyExpense))}
              </td>
              <td className="px-3 py-2 text-right text-xs text-muted-foreground hidden sm:table-cell">
                {yearlyIncome > 0
                  ? `${yearlyIncome - yearlyExpense < 0 ? "−" : ""}${Math.abs(((yearlyIncome - yearlyExpense) / yearlyIncome) * 100).toFixed(1)}%`
                  : "—"}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Note */}
      <p className="text-[11px] text-muted-foreground">
        * รายรับมาจากโมดูล รายรับรายจ่าย (ค่าเช่า + เงินประกัน + ค่าน้ำ + ค่าไฟ + อื่น ๆ)
        | ค่าใช้จ่ายมาจากโมดูล ค่าใช้จ่ายกิจการ
      </p>
    </div>
  );
}

// ─── export ────────────────────────────────────────────────────────────────────

export function AdminProfitLossSection() {
  const [building, setBuilding] = useState<BuildingFilter>("all");
  const [year, setYear] = useState(String(buddhistYear()));

  const buildingLabel = building === "all" ? "รวมทุกตึก" : `ตึก ${building}`;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-semibold">สรุปกำไร-ขาดทุน</h2>
          <p className="text-xs text-muted-foreground">เปรียบเทียบรายรับและค่าใช้จ่ายกิจการ</p>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          {/* Building filter */}
          <div className="flex gap-1.5">
            {([
              { v: "all", label: "รวมทุกตึก" },
              { v: "A", label: "ตึก A" },
              { v: "B", label: "ตึก B" },
            ] as { v: BuildingFilter; label: string }[]).map(({ v, label }) => (
              <Button
                key={v}
                variant={building === v ? "default" : "outline"}
                size="sm"
                onClick={() => setBuilding(v)}
                className="text-xs"
              >
                {label}
              </Button>
            ))}
          </div>
          {/* Year filter */}
          <Select value={year} onValueChange={setYear}>
            <SelectTrigger className="h-8 text-xs w-24"><SelectValue /></SelectTrigger>
            <SelectContent>
              {yearOptions().map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={() => window.print()} className="gap-1.5 text-xs">
            <Printer className="w-3.5 h-3.5" /> พิมพ์
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span className="w-2 h-2 rounded-full bg-primary inline-block" />
        <span>กำลังแสดง: <strong className="text-foreground">{buildingLabel}</strong> ปี <strong className="text-foreground">{year}</strong></span>
      </div>

      <ProfitLossDashboard key={`${building}-${year}`} building={building} year={year} />
    </div>
  );
}
