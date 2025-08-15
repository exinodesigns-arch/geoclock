
"use client"

import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis, Tooltip } from "recharts"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"

type ChartData = {
  date: string;
  status: "Present" | "Absent";
};

type AttendanceChartProps = {
    data: ChartData[];
}

export function AttendanceChart({ data }: AttendanceChartProps) {
  const chartData = data.map(d => ({
    name: d.date,
    total: d.status === "Present" ? 1 : 0
  }));

  return (
    <div className="h-[300px]">
        <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
                <XAxis
                    dataKey="name"
                    stroke="#888888"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                />
                <YAxis
                    stroke="#888888"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(value) => (value === 1 ? "Present" : "Absent")}
                    ticks={[0, 1]}
                    domain={[0, 1]}
                />
                 <Tooltip 
                    cursor={{fill: 'transparent'}}
                    content={({ active, payload, label }) => {
                        if (active && payload && payload.length) {
                            return (
                                <div className="rounded-lg border bg-background p-2 shadow-sm">
                                    <div className="grid grid-cols-2 gap-2">
                                        <div className="flex flex-col space-y-1">
                                            <span className="text-[0.70rem] uppercase text-muted-foreground">Date</span>
                                            <span className="font-bold text-muted-foreground">{label}</span>
                                        </div>
                                        <div className="flex flex-col space-y-1">
                                            <span className="text-[0.70rem] uppercase text-muted-foreground">Status</span>
                                            <span className="font-bold">{payload[0].value === 1 ? 'Present' : 'Absent'}</span>
                                        </div>
                                    </div>
                                </div>
                            )
                        }
                        return null
                    }}
                />
                <Bar dataKey="total" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
            </BarChart>
        </ResponsiveContainer>
    </div>
  )
}
