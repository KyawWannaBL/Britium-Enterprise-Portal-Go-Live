// @ts-nocheck
import MasterDataCombobox from '@/components/shared/MasterDataCombobox'
import { useState, useEffect } from 'react'
import { Search, Plus, Truck, Package, CheckCircle2, Clock } from 'lucide-react'
import { supabase } from '@/integrations/supabase/client'
import { formatDate, formatCurrency, Shipment } from '@/lib/index'
import { StatusBadge } from '@/components/enterprise/StatusBadge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { useToast } from '@/hooks/use-toast'

interface RunSheet {
  id: string
  route_date: string
  hub_code: string
  rider_name: string
  rider_phone: string
  vehicle_no: string
  zone_code: string
  remarks?: string
  status: 'draft' | 'active' | 'completed'
  delivery_count: number
  created_at: string
}

export default function DeliveryDispatchBoard() {
  const { toast } = useToast()
  const [activeTab, setActiveTab] = useState('queue')
  const [searchQuery, setSearchQuery] = useState('')
  const [queueDeliveries, setQueueDeliveries] = useState<Shipment[]>([])
  const [runSheets, setRunSheets] = useState<RunSheet[]>([])
  const [selectedDeliveries, setSelectedDeliveries] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const [formData, setFormData] = useState({
    route_date: new Date().toISOString().split('T')[0],
    hub_code: '',
    rider_name: '',
    assigned_rider_id: '',
    rider_phone: '',
    vehicle_no: '',
    zone_code: '',
    remarks: ''
  })

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    setLoading(true)
    try {
      const { data: deliveries, error: deliveriesError } = await supabase
        .from('shipments')
        .select('id, tracking_no, merchant_name, customer_name, customer_phone, delivery_address, township, zone, status, assigned_to, assigned_to_name, cod_amount, created_at')
        .in('status', ['created', 'awaiting_pickup'])
        .is('assigned_to', null)
        .order('created_at', { ascending: false })
        .limit(100)

      if (deliveriesError) throw deliveriesError

      const mappedDeliveries: Shipment[] = (deliveries || []).map((d: Record<string, unknown>) => ({
        id: d.id as string,
        tracking_no: (d.tracking_no as string) || `TRK${(d.id as string).slice(0, 8)}`,
        merchant_name: (d.merchant_name as string) || 'N/A',
        customer_name: (d.customer_name as string) || 'Unknown',
        receiver_name: (d.customer_name as string) || 'Unknown',
        customer_phone: (d.customer_phone as string) || '',
        receiver_phone: (d.customer_phone as string) || '',
        delivery_address: (d.delivery_address as string) || '',
        township: (d.township as string) || '',
        status: (d.status as Shipment['status']) || 'created',
        cod_amount: (d.cod_amount as number) || 0,
        created_at: (d.created_at as string) || new Date().toISOString(),
        exception: false
      }))

      setQueueDeliveries(mappedDeliveries)

      const productionDisabledRunSheets: RunSheet[] = [
        {
          id: '1',
          route_date: '2026-04-25',
          hub_code: 'YGN-01',
          rider_name: 'Aung Kyaw',
          rider_phone: '09123456789',
          vehicle_no: 'YGN-1234',
          zone_code: 'ZONE-A',
          remarks: 'Morning route',
          status: 'active',
          delivery_count: 15,
          created_at: '2026-04-25T08:00:00Z'
        },
        {
          id: '2',
          route_date: '2026-04-25',
          hub_code: 'YGN-02',
          rider_name: 'Zaw Min',
          rider_phone: '09987654321',
          vehicle_no: 'YGN-5678',
          zone_code: 'ZONE-B',
          remarks: 'Afternoon route',
          status: 'active',
          delivery_count: 12,
          created_at: '2026-04-25T09:30:00Z'
        },
        {
          id: '3',
          route_date: '2026-04-24',
          hub_code: 'YGN-01',
          rider_name: 'Kyaw Soe',
          rider_phone: '09111222333',
          vehicle_no: 'YGN-9012',
          zone_code: 'ZONE-C',
          status: 'completed',
          delivery_count: 20,
          created_at: '2026-04-24T07:00:00Z'
        }
      ]

      setRunSheets([])
    } catch (error) {
      console.error('Error loading data:', error)
      toast({
        title: 'Error',
        description: 'Failed to load dispatch data',
        variant: 'destructive'
      })

      setQueueDeliveries([
        {
          id: '1',
          tracking_no: 'TRK001',
          merchant_name: 'Shop A',
          receiver_name: 'Ko Aung',
          receiver_phone: '09123456789',
          delivery_address: '123 Main St, Yangon',
          township: 'Kamayut',
          status: 'submitted',
          cod_amount: 50000,
          created_at: '2026-04-25T10:00:00Z',
          exception: false
        },
        {
          id: '2',
          tracking_no: 'TRK002',
          merchant_name: 'Shop B',
          receiver_name: 'Ma Hla',
          receiver_phone: '09987654321',
          delivery_address: '456 Second Ave, Yangon',
          township: 'Hlaing',
          status: 'submitted',
          cod_amount: 75000,
          created_at: '2026-04-25T10:15:00Z',
          exception: false
        }
      ])

      setRunSheets([
        {
          id: '1',
          route_date: '2026-04-25',
          hub_code: 'YGN-01',
          rider_name: 'Aung Kyaw',
          rider_phone: '09123456789',
          vehicle_no: 'YGN-1234',
          zone_code: 'ZONE-A',
          remarks: 'Morning route',
          status: 'active',
          delivery_count: 15,
          created_at: '2026-04-25T08:00:00Z'
        }
      ])
    } finally {
      setLoading(false)
    }
  }

  const handleToggleDelivery = (deliveryId: string) => {
    const newSelected = new Set(selectedDeliveries)
    if (newSelected.has(deliveryId)) {
      newSelected.delete(deliveryId)
    } else {
      newSelected.add(deliveryId)
    }
    setSelectedDeliveries(newSelected)
  }

  const handleSelectAll = () => {
    if (selectedDeliveries.size === filteredDeliveries.length) {
      setSelectedDeliveries(new Set())
    } else {
      setSelectedDeliveries(new Set(filteredDeliveries.map(d => d.id)))
    }
  }

  const handleCreateRunSheet = async () => {
    if (!formData.hub_code || !formData.rider_name || !formData.rider_phone) {
      toast({
        title: 'Validation Error',
        description: 'Please fill in all required fields',
        variant: 'destructive'
      })
      return
    }

    if (selectedDeliveries.size === 0) {
      toast({
        title: 'No Deliveries Selected',
        description: 'Please select at least one delivery',
        variant: 'destructive'
      })
      return
    }

    setIsSubmitting(true)
    try {
      const newRunSheet: RunSheet = {
        id: `RS${Date.now()}`,
        ...formData,
        status: 'active',
        delivery_count: selectedDeliveries.size,
        created_at: new Date().toISOString()
      }

      setRunSheets(prev => [newRunSheet, ...prev])

      const updatedQueue = queueDeliveries.filter(d => !selectedDeliveries.has(d.id))
      setQueueDeliveries(updatedQueue)

      setSelectedDeliveries(new Set())
      setFormData({
        route_date: new Date().toISOString().split('T')[0],
        hub_code: '',
        rider_name: '',
        assigned_rider_id: '',
        rider_phone: '',
        vehicle_no: '',
        zone_code: '',
        remarks: ''
      })

      toast({
        title: 'Run Sheet Created',
        description: `Successfully created run sheet with ${selectedDeliveries.size} deliveries`
      })

      setActiveTab('run-sheets')
    } catch (error) {
      console.error('Error creating run sheet:', error)
      toast({
        title: 'Error',
        description: 'Failed to create run sheet',
        variant: 'destructive'
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const filteredDeliveries = queueDeliveries.filter(d =>
    searchQuery === '' ||
    d.tracking_no.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.receiver_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.township?.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const filteredRunSheets = runSheets.filter(rs =>
    searchQuery === '' ||
    rs.rider_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    rs.hub_code.toLowerCase().includes(searchQuery.toLowerCase()) ||
    rs.zone_code.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-foreground mb-2">Delivery Dispatch Board</h1>
        <p className="text-muted-foreground">Run Sheet Manager & Route Assignment</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="bg-card border border-border">
          <TabsTrigger value="queue" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <Package className="w-4 h-4 mr-2" />
            Dispatch Queue
            {queueDeliveries.length > 0 && (
              <span className="ml-2 px-2 py-0.5 text-xs rounded-full bg-primary/20 text-primary">
                {queueDeliveries.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="run-sheets" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <Truck className="w-4 h-4 mr-2" />
            Run Sheets
            {runSheets.length > 0 && (
              <span className="ml-2 px-2 py-0.5 text-xs rounded-full bg-primary/20 text-primary">
                {runSheets.length}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="queue" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              <Card className="bg-card border-border">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>Unassigned Deliveries</CardTitle>
                      <CardDescription>Select deliveries to create a run sheet</CardDescription>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleSelectAll}
                        disabled={filteredDeliveries.length === 0}
                      >
                        {selectedDeliveries.size === filteredDeliveries.length ? 'Deselect All' : 'Select All'}
                      </Button>
                    </div>
                  </div>
                  <div className="relative mt-4">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      placeholder="Search by tracking no, receiver, township..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-10 bg-background border-border"
                    />
                  </div>
                </CardHeader>
                <CardContent>
                  {loading ? (
                    <div className="text-center py-12 text-muted-foreground">
                      <Clock className="w-8 h-8 mx-auto mb-2 animate-spin" />
                      Loading deliveries...
                    </div>
                  ) : filteredDeliveries.length === 0 ? (
                    <div className="text-center py-12 text-muted-foreground">
                      <Package className="w-12 h-12 mx-auto mb-3 opacity-50" />
                      <p className="font-medium">No unassigned deliveries</p>
                      <p className="text-sm">All deliveries have been assigned to routes</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {filteredDeliveries.map((delivery) => (
                        <div
                          key={delivery.id}
                          className="flex items-start gap-3 p-4 rounded-lg border border-border bg-muted/30 hover:bg-muted/50 transition-colors"
                        >
                          <Checkbox
                            checked={selectedDeliveries.has(delivery.id)}
                            onCheckedChange={() => handleToggleDelivery(delivery.id)}
                            className="mt-1"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-mono text-sm font-semibold text-foreground">
                                {delivery.tracking_no}
                              </span>
                              <StatusBadge status={delivery.status} size="sm" />
                            </div>
                            <div className="text-sm space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="text-muted-foreground">Merchant:</span>
                                <span className="text-foreground font-medium">{delivery.merchant_name}</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-muted-foreground">Receiver:</span>
                                <span className="text-foreground">{delivery.receiver_name}</span>
                                <span className="text-muted-foreground">•</span>
                                <span className="text-muted-foreground">{delivery.receiver_phone}</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-muted-foreground">Township:</span>
                                <span className="text-foreground">{delivery.township || 'N/A'}</span>
                              </div>
                              {delivery.cod_amount && delivery.cod_amount > 0 && (
                                <div className="flex items-center gap-2">
                                  <span className="text-muted-foreground">COD:</span>
                                  <span className="text-accent font-semibold">{formatCurrency(delivery.cod_amount)}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            <div className="space-y-4">
              <Card className="bg-card border-border">
                <CardHeader>
                  <CardTitle>Create Run Sheet</CardTitle>
                  <CardDescription>
                    {selectedDeliveries.size} {selectedDeliveries.size === 1 ? 'delivery' : 'deliveries'} selected
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="route_date">Route Date *</Label>
                    <Input
                      id="route_date"
                      type="date"
                      value={formData.route_date}
                      onChange={(e) => setFormData({ ...formData, route_date: e.target.value })}
                      className="bg-background border-border"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="hub_code">Hub Code *</Label>
                    <Input
                      id="hub_code"
                      placeholder="e.g., YGN-01"
                      value={formData.hub_code}
                      onChange={(e) => setFormData({ ...formData, hub_code: e.target.value })}
                      className="bg-background border-border"
                    />
                  </div>

                  <MasterDataCombobox
                    kind="riders"
                    label="Assigned Rider"
                    value={formData.rider_name}
                    placeholder="Select rider..."
                    onChange={(value, option) =>
                      setFormData((prev: any) => ({
                        ...prev,
                        rider_name: option?.label || value,
                        assigned_rider_id: option?.meta?.assigned_rider_id || option?.value || prev.assigned_rider_id,
                        rider_phone: option?.meta?.phone || option?.meta?.rider_phone || prev.rider_phone,
                      }))
                    }
                  />

                  <div className="space-y-2">
                    <Label htmlFor="rider_phone">Rider Phone *</Label>
                    <Input
                      id="rider_phone"
                      placeholder="09xxxxxxxxx"
                      value={formData.rider_phone}
                      onChange={(e) => setFormData({ ...formData, rider_phone: e.target.value })}
                      className="bg-background border-border"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="vehicle_no">Vehicle No</Label>
                    <Input
                      id="vehicle_no"
                      placeholder="e.g., YGN-1234"
                      value={formData.vehicle_no}
                      onChange={(e) => setFormData({ ...formData, vehicle_no: e.target.value })}
                      className="bg-background border-border"
                    />
                  </div>

                  <MasterDataCombobox
                    kind="zones"
                    label="Zone"
                    value={formData.zone_code}
                    placeholder="Select zone..."
                    onChange={(value, option) =>
                      setFormData((prev: any) => ({
                        ...prev,
                        zone_code: option?.label || value,
                      }))
                    }
                  />

                  <div className="space-y-2">
                    <Label htmlFor="remarks">Remarks</Label>
                    <Textarea
                      id="remarks"
                      placeholder="Optional notes..."
                      value={formData.remarks}
                      onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                      className="bg-background border-border min-h-[80px]"
                    />
                  </div>

                  <Button
                    onClick={handleCreateRunSheet}
                    disabled={isSubmitting || selectedDeliveries.size === 0}
                    className="w-full"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    {isSubmitting ? 'Creating...' : 'Create Run Sheet'}
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="run-sheets" className="space-y-4">
          <Card className="bg-card border-border">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Run Sheets</CardTitle>
                  <CardDescription>View and manage created run sheets</CardDescription>
                </div>
              </div>
              <div className="relative mt-4">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Search by rider, hub, zone..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 bg-background border-border"
                />
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Clock className="w-8 h-8 mx-auto mb-2 animate-spin" />
                  Loading run sheets...
                </div>
              ) : filteredRunSheets.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Truck className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p className="font-medium">No run sheets found</p>
                  <p className="text-sm">Create a run sheet from the dispatch queue</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredRunSheets.map((sheet) => (
                    <div
                      key={sheet.id}
                      className="p-4 rounded-lg border border-border bg-muted/30 hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                            <Truck className="w-5 h-5 text-primary" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-semibold text-foreground">{sheet.rider_name}</span>
                              <StatusBadge status={sheet.status} size="sm" />
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {sheet.hub_code} • {sheet.zone_code}
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-sm font-semibold text-foreground mb-1">
                            {sheet.delivery_count} {sheet.delivery_count === 1 ? 'delivery' : 'deliveries'}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {formatDate(sheet.created_at)}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div>
                          <span className="text-muted-foreground">Route Date:</span>
                          <span className="ml-2 text-foreground font-medium">{sheet.route_date}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Phone:</span>
                          <span className="ml-2 text-foreground">{sheet.rider_phone}</span>
                        </div>
                        {sheet.vehicle_no && (
                          <div>
                            <span className="text-muted-foreground">Vehicle:</span>
                            <span className="ml-2 text-foreground font-mono">{sheet.vehicle_no}</span>
                          </div>
                        )}
                        {sheet.remarks && (
                          <div className="col-span-2">
                            <span className="text-muted-foreground">Remarks:</span>
                            <span className="ml-2 text-foreground">{sheet.remarks}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
