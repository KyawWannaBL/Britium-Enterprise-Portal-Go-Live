// @ts-nocheck
import MasterDataCombobox from '@/components/shared/MasterDataCombobox';
import HistoricalDataSuggestions from '@/components/shared/HistoricalDataSuggestions';
import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Megaphone, TrendingUp, Users, Target, DollarSign, Plus, Calendar, Edit, Trash2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { getMarketingCampaigns, createMarketingCampaign, updateMarketingCampaign } from '@/lib/enterpriseApi';
import type { MarketingCampaign } from '@/lib/index';
import { formatCurrency, formatDate, getStatusColor } from '@/lib/index';

export default function MarketingPage() {
  const { toast } = useToast();
  const [campaigns, setCampaigns] = useState<MarketingCampaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    campaign_type: 'merchant_acquisition' as MarketingCampaign['campaign_type'],
    target_segment: '',
    start_date: '',
    end_date: '',
    budget: 0,
    status: 'draft' as MarketingCampaign['status'],
  });

  useEffect(() => {
    loadCampaigns();
  }, []);

  async function loadCampaigns() {
    setLoading(true);
    try {
      const data = await getMarketingCampaigns();
      setCampaigns(data);
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to load campaigns',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateCampaign() {
    try {
      await createMarketingCampaign(formData);
      toast({
        title: 'Success',
        description: 'Campaign created successfully',
      });
      setDialogOpen(false);
      setFormData({
        title: '',
        campaign_type: 'merchant_acquisition',
        target_segment: '',
        start_date: '',
        end_date: '',
        budget: 0,
        status: 'draft',
      });
      loadCampaigns();
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to create campaign',
        variant: 'destructive',
      });
    }
  }

  async function handleUpdateStatus(id: string, status: MarketingCampaign['status']) {
    try {
      await updateMarketingCampaign(id, { status });
      toast({
        title: 'Success',
        description: 'Campaign status updated',
      });
      loadCampaigns();
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to update campaign',
        variant: 'destructive',
      });
    }
  }

  const activeCampaigns = campaigns.filter((c) => c.status === 'active').length;
  const totalLeads = campaigns.reduce((sum, c) => sum + (c.leads_generated || 0), 0);
  const totalConversions = campaigns.reduce((sum, c) => sum + (c.conversions || 0), 0);
  const conversionRate = totalLeads > 0 ? ((totalConversions / totalLeads) * 100).toFixed(1) : '0.0';

  const chartData = campaigns.reduce((acc, c) => {
    const existing = acc.find((item: { type: string; campaigns: number; leads: number; conversions: number }) => item.type === c.campaign_type);
    if (existing) {
      existing.campaigns += 1;
      existing.leads += c.leads_generated || 0;
      existing.conversions += c.conversions || 0;
    } else {
      acc.push({
        type: c.campaign_type.replace(/_/g, ' '),
        campaigns: 1,
        leads: c.leads_generated || 0,
        conversions: c.conversions || 0,
      });
    }
    return acc;
  }, [] as Array<{ type: string; campaigns: number; leads: number; conversions: number }>);

  return (
    <div className="min-h-screen bg-background p-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
              <Megaphone className="h-8 w-8 text-primary" />
              Marketing Portal
            </h1>
            <p className="text-muted-foreground mt-1">Campaign management and merchant growth workspace</p>
          </div>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                New Campaign
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px]">
              <DialogHeader>
                <DialogTitle>Create New Campaign</DialogTitle>
                <DialogDescription>Add a new marketing campaign to track leads and conversions</DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid gap-2">
                  <Label htmlFor="title">Campaign Title</Label>
                  <Input
                    id="title"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder="Q1 Merchant Acquisition"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="campaign_type">Campaign Type</Label>
                  <Select
                    value={formData.campaign_type}
                    onValueChange={(value) => setFormData({ ...formData, campaign_type: value as MarketingCampaign['campaign_type'] })}
                  >
                    <SelectTrigger id="campaign_type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="merchant_acquisition">Merchant Acquisition</SelectItem>
                      <SelectItem value="customer_retention">Customer Retention</SelectItem>
                      <SelectItem value="brand_awareness">Brand Awareness</SelectItem>
                      <SelectItem value="seasonal_promo">Seasonal Promo</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="target_segment">Target Segment</Label>
                  <Input
                    id="target_segment"
                    value={formData.target_segment}
                    onChange={(e) => setFormData({ ...formData, target_segment: e.target.value })}
                    placeholder="SME retailers in Yangon"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="start_date">Start Date</Label>
                    <Input
                      id="start_date"
                      type="date"
                      value={formData.start_date}
                      onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="end_date">End Date</Label>
                    <Input
                      id="end_date"
                      type="date"
                      value={formData.end_date}
                      onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                    />
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="budget">Budget (MMK)</Label>
                  <Input
                    id="budget"
                    type="number"
                    value={formData.budget}
                    onChange={(e) => setFormData({ ...formData, budget: parseFloat(e.target.value) || 0 })}
                    placeholder="5000000"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleCreateCampaign} disabled={!formData.title || !formData.start_date || !formData.end_date}>
                  Create Campaign
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="grid w-full max-w-md grid-cols-3">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="campaigns">Campaigns</TabsTrigger>
            <TabsTrigger value="reports">Reports</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Active Campaigns</CardTitle>
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-primary">{activeCampaigns}</div>
                  <p className="text-xs text-muted-foreground mt-1">Currently running</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Leads</CardTitle>
                  <Users className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-accent">{totalLeads.toLocaleString()}</div>
                  <p className="text-xs text-muted-foreground mt-1">All campaigns</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Conversions</CardTitle>
                  <Target className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-400">{totalConversions.toLocaleString()}</div>
                  <p className="text-xs text-muted-foreground mt-1">Successful conversions</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Conversion Rate</CardTitle>
                  <DollarSign className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-blue-400">{conversionRate}%</div>
                  <p className="text-xs text-muted-foreground mt-1">Lead to conversion</p>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Campaign Performance</CardTitle>
                <CardDescription>Leads and conversions by campaign type</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="type" stroke="hsl(var(--muted-foreground))" />
                    <YAxis stroke="hsl(var(--muted-foreground))" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        border: '1px solid hsl(var(--border))',
                        borderRadius: '8px',
                      }}
                    />
                    <Legend />
                    <Bar dataKey="leads" fill="hsl(var(--chart-1))" name="Leads" />
                    <Bar dataKey="conversions" fill="hsl(var(--chart-3))" name="Conversions" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="campaigns" className="space-y-4">
            {loading ? (
              <Card>
                <CardContent className="py-12 text-center text-muted-foreground">Loading campaigns...</CardContent>
              </Card>
            ) : campaigns.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center text-muted-foreground">
                  No campaigns yet. Create your first campaign to get started.
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4">
                {campaigns.map((campaign) => (
                  <Card key={campaign.id}>
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="space-y-1">
                          <CardTitle className="text-lg">{campaign.title}</CardTitle>
                          <CardDescription>
                            {campaign.target_segment || 'No target segment specified'}
                          </CardDescription>
                        </div>
                        <Badge className={getStatusColor(campaign.status)}>{campaign.status}</Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                        <div>
                          <p className="text-sm text-muted-foreground">Campaign Type</p>
                          <p className="text-sm font-medium capitalize">{campaign.campaign_type.replace(/_/g, ' ')}</p>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Duration</p>
                          <p className="text-sm font-medium">
                            {new Date(campaign.start_date).toLocaleDateString()} - {new Date(campaign.end_date).toLocaleDateString()}
                          </p>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Budget</p>
                          <p className="text-sm font-medium">{campaign.budget ? formatCurrency(campaign.budget) : 'N/A'}</p>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Performance</p>
                          <p className="text-sm font-medium">
                            {campaign.leads_generated || 0} leads / {campaign.conversions || 0} conversions
                          </p>
                        </div>
                      </div>
                      <div className="mt-4 flex gap-2">
                        {campaign.status === 'draft' && (
                          <Button size="sm" onClick={() => handleUpdateStatus(campaign.id, 'active')}>
                            Activate
                          </Button>
                        )}
                        {campaign.status === 'active' && (
                          <>
                            <Button size="sm" variant="outline" onClick={() => handleUpdateStatus(campaign.id, 'paused')}>
                              Pause
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => handleUpdateStatus(campaign.id, 'completed')}>
                              Complete
                            </Button>
                          </>
                        )}
                        {campaign.status === 'paused' && (
                          <Button size="sm" onClick={() => handleUpdateStatus(campaign.id, 'active')}>
                            Resume
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="reports" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Campaign Type Breakdown</CardTitle>
                <CardDescription>Performance metrics by campaign category</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={400}>
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="type" stroke="hsl(var(--muted-foreground))" />
                    <YAxis stroke="hsl(var(--muted-foreground))" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        border: '1px solid hsl(var(--border))',
                        borderRadius: '8px',
                      }}
                    />
                    <Legend />
                    <Bar dataKey="campaigns" fill="hsl(var(--chart-1))" name="Campaigns" />
                    <Bar dataKey="leads" fill="hsl(var(--chart-2))" name="Leads" />
                    <Bar dataKey="conversions" fill="hsl(var(--chart-3))" name="Conversions" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Top Performing Campaigns</CardTitle>
                  <CardDescription>By conversion rate</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {campaigns
                      .filter((c) => (c.leads_generated || 0) > 0)
                      .sort((a, b) => {
                        const rateA = ((a.conversions || 0) / (a.leads_generated || 1)) * 100;
                        const rateB = ((b.conversions || 0) / (b.leads_generated || 1)) * 100;
                        return rateB - rateA;
                      })
                      .slice(0, 5)
                      .map((campaign) => {
                        const rate = ((campaign.conversions || 0) / (campaign.leads_generated || 1)) * 100;
                        return (
                          <div key={campaign.id} className="flex items-center justify-between">
                            <div className="flex-1">
                              <p className="text-sm font-medium">{campaign.title}</p>
                              <p className="text-xs text-muted-foreground capitalize">{campaign.campaign_type.replace(/_/g, ' ')}</p>
                            </div>
                            <Badge variant="outline" className="text-green-400 border-green-500/20">
                              {rate.toFixed(1)}%
                            </Badge>
                          </div>
                        );
                      })}
                    {campaigns.filter((c) => (c.leads_generated || 0) > 0).length === 0 && (
                      <p className="text-sm text-muted-foreground text-center py-4">No campaigns with leads yet</p>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Recent Campaigns</CardTitle>
                  <CardDescription>Latest campaign activity</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {campaigns.slice(0, 5).map((campaign) => (
                      <div key={campaign.id} className="flex items-center justify-between">
                        <div className="flex-1">
                          <p className="text-sm font-medium">{campaign.title}</p>
                          <p className="text-xs text-muted-foreground">{formatDate(campaign.created_at)}</p>
                        </div>
                        <Badge className={getStatusColor(campaign.status)}>{campaign.status}</Badge>
                      </div>
                    ))}
                    {campaigns.length === 0 && (
                      <p className="text-sm text-muted-foreground text-center py-4">No campaigns yet</p>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </motion.div>
    </div>
  );
}
