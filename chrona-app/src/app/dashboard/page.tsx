'use client';
import {Button} from "@/components/ui/button";
import Link from "next/link";
import {useEffect, useMemo, useState} from 'react';
import {Card, CardContent, CardDescription, CardHeader, CardTitle} from '@/components/ui/card';
import {ChartContainer, ChartTooltip, ChartTooltipContent} from '@/components/ui/chart';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend, Line, LineChart,
  Pie,
  PieChart,
  RadialBar,
  RadialBarChart,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import type {RawWeekEntry} from "@/lib/types";
import {consistencyTrendlineFull} from "@/lib/stats-math";

interface SnapshotState { raw: string | null; error: string | null; }

const COLORS = [
  '#6366F1','#F59E0B','#10B981','#EC4899','#8B5CF6','#F87171','#14B8A6','#3B82F6','#A855F7','#F472B6',
  '#22D3EE','#4ADE80','#FB923C','#2DD4BF','#E879F9','#60A5FA','#34D399','#FBBF24','#F43F5E','#7DD3FC'
];

function aggregateTop(recordSets: Record<string, number>[], limit = 7) {
  const aggregate: Record<string, number> = {};
  for (const r of recordSets) {
    for (const [k, v] of Object.entries(r)) {
      aggregate[k] = (aggregate[k] || 0) + v;
    }
  }
  const entries = Object.entries(aggregate).sort((a,b)=>b[1]-a[1]);
  const top = entries.slice(0, limit);
  const rest = entries.slice(limit);
  if (rest.length) top.push(['Other', rest.reduce((s,[,v])=>s+v,0)]);
  return top;
}

export default function DashboardPage() {
  const [state,setState] = useState<SnapshotState>({raw:null,error:null});
  const [parsed,setParsed] = useState<Record<string, RawWeekEntry>|null>(null);

  useEffect(()=>{
    try {
      const stored = localStorage.getItem('wakatimeSnapshot');
      if(!stored){ setState({raw:null,error:null}); return; }
      setState({raw:stored,error:null});
      try { setParsed(JSON.parse(stored)); } catch { setState({raw:stored,error:'Parse error'}); }
    } catch { setState({raw:null,error:'Unable to access localStorage'}); }
  },[]);

  const weekKeys = useMemo(()=> parsed ? Object.keys(parsed).sort() : [], [parsed]);
  const consistencies = useMemo(() => consistencyTrendlineFull(parsed?parsed:{}), [parsed]);

  const weeklySeries = useMemo(()=>{
    if (!parsed) return [] as {week:string; hours:number; total:number; dailyAvg:number; dailyAvgWeek:number, consistency: number}[];
    return weekKeys.map(date => {
      const dailyAvg = +(((parsed[date].daily_average)||0)/3600).toFixed(2);
      return {
        week: date,
        hours: +(parsed[date].total/3600).toFixed(2),
        total: parsed[date].total,
        dailyAvg,
        dailyAvgWeek: +(dailyAvg).toFixed(2), // scale to weekly equivalent so same axis,
        consistency: consistencies[date],
      };
    });
  }, [weekKeys, parsed, consistencies]);
  
  console.log("weeklySeries", weeklySeries);

  const topLanguages = useMemo(()=> {
    if (!parsed) return [] as { name:string; seconds:number; hours:number; fill:string }[];
    return aggregateTop(weekKeys.map(k => parsed[k].languages||{}))
      .map(([name,value],i)=>({ name, seconds:value, hours: +(value/3600).toFixed(2), fill: COLORS[i%COLORS.length] }));
  }, [parsed, weekKeys]);

  const topProjects = useMemo(()=> {
    if (!parsed) return [] as { name:string; seconds:number; hours:number; fill:string }[];
    return aggregateTop(weekKeys.map(k => parsed[k].projects||{}))
      .map(([name,value],i)=>({ name, seconds:value, hours: +(value/3600).toFixed(2), fill: COLORS[i%COLORS.length] }));
  }, [parsed, weekKeys]);

  const editorsAgg = useMemo(()=> {
    if (!parsed) return [] as { name:string; value:number; fill:string }[];
    return aggregateTop(weekKeys.map(k => parsed[k].editors||{}), 10)
      .map(([name,value],i)=>({ name, value: +(value/3600).toFixed(2), fill: COLORS[i%COLORS.length] }));
  }, [parsed, weekKeys]);

  const osAgg = useMemo(()=> {
    if (!parsed) return [] as { name:string; hours:number; fill:string }[];
    // aggregate operating_systems across all weeks
    const aggregate: Record<string, number> = {};
    for (const k of weekKeys) {
      const osMap = parsed[k].operating_systems || {};
      for (const [os, secs] of Object.entries(osMap)) {
        aggregate[os] = (aggregate[os]||0) + secs;
      }
    }
    return Object.entries(aggregate)
      .sort((a,b)=>b[1]-a[1])
      .map(([name,value],i)=>({ name, hours: +(value/3600).toFixed(2), fill: COLORS[i%COLORS.length] }));
  }, [parsed, weekKeys]);

  const recentWeeks = useMemo(()=> weekKeys.slice(-8), [weekKeys]);
  const stackedLangData = useMemo(()=>{
    if(!parsed) return [] as Record<string, number|string>[];
    const langSet = new Set<string>();
    for (const w of recentWeeks) {
      for (const l of Object.keys(parsed[w].languages||{})) langSet.add(l);
    }
    const majorLangs = Array.from(langSet).sort((a,b)=>{
      const sa = recentWeeks.reduce((s,w)=>s+(parsed[w].languages?.[a]||0),0);
      const sb = recentWeeks.reduce((s,w)=>s+(parsed[w].languages?.[b]||0),0);
      return sb-sa;
    }).slice(0,5);
    return recentWeeks.map(w => {
      const obj: Record<string, number|string> = { week: w };
      for (const l of majorLangs) {
        obj[l] = +(((parsed[w].languages?.[l]||0)/3600).toFixed(2));
      }
      return obj;
    });
  },[parsed,recentWeeks]);

  const stackedLangConfig = useMemo(()=>{
    if (!stackedLangData.length) return {} as Record<string,{label:string}>;
    const keys = Object.keys(stackedLangData[0]).filter(k=>k!=='week');
    return Object.fromEntries(keys.map(k=>[k,{label:k}])) as Record<string,{label:string}>;
  },[stackedLangData]);

  const summary = useMemo(()=>{
    if(!parsed) return null;
    const totalSeconds = weekKeys.reduce((s,k)=>s+parsed[k].total,0);
    const totalHours = totalSeconds/3600;
    const longest = weekKeys.map(k=>({k, v: parsed[k].total})).sort((a,b)=>b.v-a.v)[0];
    const avgWeek = totalHours / (weekKeys.length||1);
    const langSet = new Set<string>();
    weekKeys.forEach(k=>{
      for (const l of Object.keys(parsed[k].languages||{})) langSet.add(l);
    });
    return { totalHours, longestWeek: longest?.k, longestHours: longest?.v/3600, avgWeekHours: avgWeek, distinctLangs: langSet.size };
  },[parsed, weekKeys]);

  function clearSnapshot(){ localStorage.removeItem('wakatimeSnapshot'); setState({raw:null,error:null}); setParsed(null); }

  if(!state.raw && !state.error){
    return (
      <main className="p-6 max-w-7xl mx-auto flex flex-col gap-6">
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-3xl font-bold">Dashboard</h1>
          <Button asChild variant="outline"><Link href="/">Home</Link></Button>
        </div>
        <div className="text-muted-foreground text-sm border rounded-md p-4">No snapshot in this browser. Upload on the home page.</div>
      </main>
    );
  }

  if(state.error){
    return (
      <main className="p-6 max-w-7xl mx-auto flex flex-col gap-6">
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-3xl font-bold">Dashboard</h1>
          <Button asChild variant="outline"><Link href="/">Home</Link></Button>
        </div>
        <div className="text-destructive text-sm border rounded-md p-4">{state.error}</div>
      </main>
    );
  }

  return (
    <main className="p-6 max-w-7xl mx-auto flex flex-col gap-6">
      <div className="flex items-center gap-3 flex-wrap">
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <Button asChild variant="outline"><Link href="/">Home</Link></Button>
        <Button variant="secondary" onClick={()=>location.reload()}>Reload</Button>
        <Button variant="destructive" onClick={clearSnapshot}>Clear</Button>
      </div>

      {summary && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader>
              <CardTitle>Total Hours</CardTitle>
              <CardDescription>All weeks combined</CardDescription>
            </CardHeader>
            <CardContent className="text-2xl font-semibold">{summary.totalHours.toFixed(1)}</CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Longest Week</CardTitle>
              <CardDescription>{summary.longestWeek}</CardDescription>
            </CardHeader>
            <CardContent className="text-2xl font-semibold">{summary.longestHours.toFixed(1)}h</CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Avg / Week</CardTitle>
              <CardDescription>Across {weekKeys.length} weeks</CardDescription>
            </CardHeader>
            <CardContent className="text-2xl font-semibold">{summary.avgWeekHours.toFixed(1)}h</CardContent>
          </Card>
            <Card>
              <CardHeader>
                <CardTitle>Languages</CardTitle>
                <CardDescription>Distinct total</CardDescription>
              </CardHeader>
              <CardContent className="text-2xl font-semibold">{summary.distinctLangs}</CardContent>
            </Card>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        <Card className="col-span-full xl:col-span-2">
          <CardHeader>
            <CardTitle>Weekly Coding & Daily Average</CardTitle>
            <CardDescription>Total hours (area) & avg daily hours (line)</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer
              config={{
                hours: { label: 'Week Hours', color: 'var(--chart-1)' },
                dailyAvgWeek: { label: 'Avg Daily', color: 'var(--chart-2)' },
                consistency: { label: 'Consistency', color: 'var(--chart-3)' }
              }}
              className="h-72 w-full aspect-auto"
            >
              <LineChart
                accessibilityLayer
                data={weeklySeries}
                margin={{
                  left: 12,
                  right: 12,
                }}
              >
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey={"week"}
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                />
                {/* Left Y axis for hours & daily average */}
                <YAxis
                  yAxisId="hours"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                />
                {/* Right Y axis for consistency */}
                <YAxis
                  yAxisId="consistency"
                  orientation="right"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  domain={[0,1]}
                  ticks={[0,0.25,0.5,0.75,1]}
                />
                <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                <Line
                  dataKey={"hours"}
                  yAxisId="hours"
                  type={"monotone"}
                  stroke={"var(--chart-1)"}
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  dataKey={"dailyAvgWeek"}
                  yAxisId="hours"
                  type={"monotone"}
                  stroke={"var(--chart-2)"}
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  dataKey={"consistency"}
                  yAxisId="consistency"
                  type={"monotone"}
                  stroke={"#323232"}
                  strokeWidth={3}
                  dot={false}
                  strokeDasharray={"3 3"}
                />
                {/*<defs>*/}
                {/*  <linearGradient id="weeklyGradient" x1="0" y1="0" x2="0" y2="1">*/}
                {/*    <stop offset="5%" stopColor="var(--color-hours)" stopOpacity={0.55} />*/}
                {/*    <stop offset="95%" stopColor="var(--color-hours)" stopOpacity={0} />*/}
                {/*  </linearGradient>*/}
                {/*  <linearGradient id="dailyAvgGradient" x1="0" y1="0" x2="0" y2="1">*/}
                {/*    <stop offset="5%" stopColor="var(--color-dailyAvgWeek)" stopOpacity={0.45} />*/}
                {/*    <stop offset="95%" stopColor="var(--color-dailyAvgWeek)" stopOpacity={0} />*/}
                {/*  </linearGradient>*/}
                {/*  */}
                {/*</defs>*/}
                {/*<CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />*/}
                {/*<XAxis dataKey="week" tickFormatter={(v)=>v.slice(5)} angle={-35} textAnchor="end" height={60} />*/}
                {/*<YAxis width={50} />*/}
                {/*<Tooltip content={<ChartTooltipContent />} />*/}
                {/*<Legend />*/}
                {/*<Area type="monotone" dataKey="hours" stroke="var(--color-hours)" fill="url(#weeklyGradient)" strokeWidth={2} />*/}
                {/*<Area type="monotone" dataKey="dailyAvgWeek" stroke="var(--color-dailyAvgWeek)" fill="url(#dailyAvgGradient)" strokeWidth={2} />*/}
              </LineChart>
            </ChartContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Top Languages</CardTitle>
            <CardDescription>Aggregated hours</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ChartContainer config={{ hours:{ label:'Hours'} }} className="h-72 w-full">
              <BarChart data={topLanguages.slice(0,7)} layout="vertical" margin={{left:60}}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} strokeOpacity={0.2} />
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="name" />
                <Tooltip content={<ChartTooltipContent />} />
                <Bar dataKey="hours" radius={4}>
                  {topLanguages.slice(0,7).map(d => (<Cell key={d.name} fill={d.fill} />))}
                </Bar>
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Operating Systems</CardTitle>
            <CardDescription>Share of total hours</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ChartContainer config={{ hours:{ label:'Hours'} }} className="h-72 w-full">
              <PieChart>
                <Tooltip content={<ChartTooltipContent />} />
                <Pie data={osAgg} dataKey="hours" nameKey="name" innerRadius={50} outerRadius={90} paddingAngle={2}>
                  {osAgg.map(d => (<Cell key={d.name} fill={d.fill} />))}
                </Pie>
                <Legend />
              </PieChart>
            </ChartContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Top Projects</CardTitle>
            <CardDescription>Aggregated hours</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ChartContainer config={{ hours:{ label:'Hours'} }} className="h-72 w-full">
              <PieChart>
                <Tooltip content={<ChartTooltipContent />} />
                <Pie data={topProjects} dataKey="hours" nameKey="name" innerRadius={50} outerRadius={90} paddingAngle={2}>
                  {topProjects.map(d => (<Cell key={d.name} fill={d.fill} />))}
                </Pie>
                <Legend />
              </PieChart>
            </ChartContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Editors</CardTitle>
            <CardDescription>Hours share</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ChartContainer config={{ value:{ label:'Hours'} }} className="h-72 w-full">
              <RadialBarChart data={editorsAgg} innerRadius="20%" outerRadius="90%" startAngle={90} endAngle={-270}>
                <RadialBar background dataKey="value" />
                <Legend iconSize={8} layout="vertical" verticalAlign="middle" align="right" />
                <Tooltip content={<ChartTooltipContent />} />
              </RadialBarChart>
            </ChartContainer>
          </CardContent>
        </Card>
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Recent Language Mix</CardTitle>
            <CardDescription>Last {recentWeeks.length} weeks (hours)</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ChartContainer config={stackedLangConfig} className="h-72 w-full">
              <BarChart data={stackedLangData} stackOffset="expand">
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis dataKey="week" tickFormatter={(v)=>v.slice(5)} />
                <YAxis hide />
                <Tooltip formatter={(value:number)=>[value,'hours']} content={<ChartTooltipContent />} />
                <Legend />
                {stackedLangData.length>0 && Object.keys(stackedLangData[0]).filter(k=>k!=='week').map((k,i)=>(
                  <Bar key={k} dataKey={k} stackId="a" fill={COLORS[i%COLORS.length]} />
                ))}
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>

      <details className="mt-4">
        <summary className="cursor-pointer text-sm text-muted-foreground">Raw JSON (debug)</summary>
        <pre className="text-xs overflow-auto max-h-96 border rounded-md p-4 bg-muted whitespace-pre-wrap mt-2">{JSON.stringify(parsed,null,2)}</pre>
      </details>
    </main>
  );
}
