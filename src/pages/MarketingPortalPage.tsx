// @ts-nocheck
import MasterDataCombobox from '@/components/shared/MasterDataCombobox';
import HistoricalDataSuggestions from '@/components/shared/HistoricalDataSuggestions';
import React, { useEffect, useState } from "react";
import { beApi } from "@/lib/beGoLiveApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import DocumentVaultPanel from "@/components/shared/DocumentVaultPanel";

export default function MarketingPortalPage() {
  const [data, setData] = useState<any>({ summary: {}, campaigns: [], leads: [], escalations: [] });
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [campaign, setCampaign] = useState({ title: "", channel: "", target_segment: "", budget: "" });
  const [lead, setLead] = useState({ entity_name: "", customer_or_merchant: "merchant", contact_name: "", phone: "", expected_revenue: "" });

  async function load() {
    const snap: any = await beApi.departmentSnapshot("marketing", search);
    setData(snap || {});
  }

  useEffect(() => { load().catch((e) => setMessage(e.message)); }, []);

  async function createCampaign() {
    try {
      await beApi.departmentUpsert("marketing", "campaign", campaign);
      setCampaign({ title: "", channel: "", target_segment: "", budget: "" });
      setMessage("Marketing campaign saved.");
      await load();
    } catch (e: any) { setMessage(e.message); }
  }

  async function createLead() {
    try {
      await beApi.departmentUpsert("marketing", "lead", lead);
      setLead({ entity_name: "", customer_or_merchant: "merchant", contact_name: "", phone: "", expected_revenue: "" });
      setMessage("Marketing lead saved.");
      await load();
    } catch (e: any) { setMessage(e.message); }
  }

  async function actEscalation(id: string, action: string) {
    await beApi.escalationAction(id, action, `${action} by marketing`);
    await load();
  }

  const s = data.summary || {};

  return (
    <div className="space-y-6 p-6">
      <div className="sticky top-0 z-10 bg-slate-50/95 py-4 backdrop-blur">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-black">Marketing Portal</h1>
            <p className="text-slate-500">Campaigns, leads, merchant/customer performance, and escalated terms & conditions issues.</p>
          </div>
          <Button onClick={load}>Refresh</Button>
        </div>
      </div>

      {message && <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-blue-700">{message}</div>}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {[
          ["Active Campaigns", s.active_campaigns],
          ["Leads", s.leads],
          ["Merchants Won", s.merchants_won],
          ["Customers Won", s.customers_won],
          ["Revenue", `${Number(s.revenue || 0).toLocaleString()} MMK`],
          ["Open Escalations", s.open_escalations],
        ].map(([label, value]) => (
          <Card key={label as string}><CardContent className="p-5"><div className="text-sm text-slate-500">{label}</div><div className="mt-2 text-2xl font-black">{value as any || 0}</div></CardContent></Card>
        ))}
      </div>

      <Tabs defaultValue="campaigns">
        <TabsList>
          <TabsTrigger value="campaigns">Campaigns</TabsTrigger>
          <TabsTrigger value="leads">Leads / Performance</TabsTrigger>
          <TabsTrigger value="escalations">CS Escalations</TabsTrigger>
          <TabsTrigger value="documents">Marketing Docs</TabsTrigger>
        </TabsList>

        <TabsContent value="campaigns" className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Create / Update Campaign</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 lg:grid-cols-5">
              <Input placeholder="Campaign title" value={campaign.title} onChange={(e) => setCampaign({ ...campaign, title: e.target.value })} />
              <Input placeholder="Channel" value={campaign.channel} onChange={(e) => setCampaign({ ...campaign, channel: e.target.value })} />
              <Input placeholder="Target segment" value={campaign.target_segment} onChange={(e) => setCampaign({ ...campaign, target_segment: e.target.value })} />
              <Input placeholder="Budget" value={campaign.budget} onChange={(e) => setCampaign({ ...campaign, budget: e.target.value })} />
              <Button onClick={createCampaign}>Save Campaign</Button>
            </CardContent>
          </Card>
          <DataTable rows={data.campaigns || []} columns={["campaign_no","title","channel","target_segment","budget","spend","leads_count","merchants_won","customers_won","revenue_amount","status"]} />
        </TabsContent>

        <TabsContent value="leads" className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Add Merchant / Customer Lead</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 lg:grid-cols-6">
              <Input placeholder="Merchant/Customer name" value={lead.entity_name} onChange={(e) => setLead({ ...lead, entity_name: e.target.value })} />
              <Input placeholder="Type: merchant/customer" value={lead.customer_or_merchant} onChange={(e) => setLead({ ...lead, customer_or_merchant: e.target.value })} />
              <Input placeholder="Contact name" value={lead.contact_name} onChange={(e) => setLead({ ...lead, contact_name: e.target.value })} />
              <Input placeholder="Phone" value={lead.phone} onChange={(e) => setLead({ ...lead, phone: e.target.value })} />
              <Input placeholder="Expected revenue" value={lead.expected_revenue} onChange={(e) => setLead({ ...lead, expected_revenue: e.target.value })} />
              <Button onClick={createLead}>Save Lead</Button>
            </CardContent>
          </Card>
          <DataTable rows={data.leads || []} columns={["lead_no","entity_name","customer_or_merchant","contact_name","phone","status","brought_by_name","expected_revenue","actual_revenue"]} />
        </TabsContent>

        <TabsContent value="escalations">
          <EscalationList rows={data.escalations || []} onAction={actEscalation} />
        </TabsContent>

        <TabsContent value="documents">
          <DocumentVaultPanel entityType="marketing" title="Marketing Document Vault" />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function DataTable({ rows, columns }: { rows: any[]; columns: string[] }) {
  return (
    <div className="max-h-[540px] overflow-auto rounded-2xl border bg-white">
      <table className="w-full min-w-[1100px] text-sm">
        <thead className="sticky top-0 bg-slate-50 text-left">
          <tr>{columns.map((c) => <th key={c} className="p-3 capitalize">{c.replaceAll("_", " ")}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => <tr key={r.id || i} className="border-t">{columns.map((c) => <td key={c} className="p-3">{String(r[c] ?? "-")}</td>)}</tr>)}
          {rows.length === 0 && <tr><td className="p-8 text-center text-slate-500" colSpan={columns.length}>No records found.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

function EscalationList({ rows, onAction }: { rows: any[]; onAction: (id: string, action: string) => void }) {
  return (
    <div className="max-h-[540px] overflow-auto rounded-2xl border bg-white">
      <table className="w-full min-w-[1000px] text-sm">
        <thead className="sticky top-0 bg-slate-50 text-left">
          <tr><th className="p-3">Escalation</th><th className="p-3">Source</th><th className="p-3">Entity</th><th className="p-3">Issue</th><th className="p-3">Priority</th><th className="p-3">Status</th><th className="p-3 text-right">Action</th></tr>
        </thead>
        <tbody>
          {rows.map((e) => (
            <tr key={e.id} className="border-t">
              <td className="p-3 font-medium">{e.title}<div className="text-xs text-slate-500">{e.escalation_no}</div></td>
              <td className="p-3">{e.source_department}</td>
              <td className="p-3">{e.entity_name}</td>
              <td className="p-3">{e.issue_type}</td>
              <td className="p-3"><Badge>{e.priority}</Badge></td>
              <td className="p-3">{e.status}</td>
              <td className="p-3"><div className="flex justify-end gap-2"><Button size="sm" variant="outline" onClick={() => onAction(e.id, "start")}>Start</Button><Button size="sm" onClick={() => onAction(e.id, "resolve")}>Resolve</Button></div></td>
            </tr>
          ))}
          {rows.length === 0 && <tr><td className="p-8 text-center text-slate-500" colSpan={7}>No escalations.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
