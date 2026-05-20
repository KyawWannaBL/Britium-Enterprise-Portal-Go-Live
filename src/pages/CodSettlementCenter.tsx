// @ts-nocheck
import { useState, useEffect } from 'react'
import { supabase } from '@/integrations/supabase/client'
import { formatCurrency, formatDate } from '@/lib/index'
import { StatusBadge } from '@/components/enterprise/StatusBadge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Checkbox } from '@/components/ui/checkbox'
import { Search, Plus, CheckCircle, AlertCircle } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'

interface CODDelivery {
  id: string
  delivery_id: string
  receiver_name: string
  receiver_phone: string
  rider_name: string
  cod_amount: number
  status: string
  collected_at?: string
}

interface SettlementBatch {
  id: string
  settlement_date: string
  hub_code: string
  rider_name: string
  rider_phone: string
  note?: string
  total_amount: number
  delivery_count: number
  status: string
  created_at: string
}

export default function CodSettlementCenter() {
  const { toast } = useToast()
  const [activeTab, setActiveTab] = useState('queue')
  const [searchQuery, setSearchQuery] = useState('')
  const [codQueue, setCodQueue] = useState<CODDelivery[]>([])
  const [batches, setBatches] = useState<SettlementBatch[]>([])
  const [selectedDeliveries, setSelectedDeliveries] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(false)
  const [editingAmount, setEditingAmount] = useState<{ id: string; amount: number } | null>(null)

  const [batchForm, setBatchForm] = useState({
    settlement_date: new Date().toISOString().split('T')[0],
    hub_code: '',
    rider_name: '',
    rider_phone: '',
    note: ''
  })

  useEffect(() => {
    loadCodQueue()
    loadBatches()
  }, [])

  const loadCodQueue = async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('cod_collections')
        .select('*')
        .eq('status', 'pending')
        .order('collected_at', { ascending: false })

      if (error) throw error

      const mapped: CODDelivery[] = (data || []).map((item: any) => ({
        id: item.id,
        delivery_id: item.tracking_no || item.id,
        receiver_name: item.receiver_name || 'N/A',
        receiver_phone: item.receiver_phone || 'N/A',
        rider_name: item.rider_name || 'Unassigned',
        cod_amount: item.amount || 0,
        status: item.status || 'pending',
        collected_at: item.collected_at
      }))

      setCodQueue(mapped)
    } catch (err) {
      console.error('Error loading COD queue:', err)
      setCodQueue([])
    } finally {
      setLoading(false)
    }
  }

  const loadBatches = async () => {
    try {
      const { data, error } = await supabase
        .from('cod_settlement_batches')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(20)

      if (error) throw error

      const mapped: SettlementBatch[] = (data || []).map((item: any) => ({
        id: item.id,
        settlement_date: item.settlement_date,
        hub_code: item.hub_code || 'N/A',
        rider_name: item.rider_name || 'N/A',
        rider_phone: item.rider_phone || 'N/A',
        note: item.note,
        total_amount: item.total_amount || 0,
        delivery_count: item.delivery_count || 0,
        status: item.status || 'pending',
        created_at: item.created_at
      }))

      setBatches(mapped)
    } catch (err) {
      console.error('Error loading batches:', err)
      setBatches([])
    }
  }

  const handleCreateBatch = async () => {
    if (!batchForm.hub_code || !batchForm.rider_name || !batchForm.rider_phone) {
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
        description: 'Please select at least one delivery to create a batch',
        variant: 'destructive'
      })
      return
    }

    setLoading(true)
    try {
      const selectedItems = codQueue.filter(d => selectedDeliveries.has(d.id))
      const totalAmount = selectedItems.reduce((sum, d) => sum + d.cod_amount, 0)

      const response = await fetch('/api/v1/cod-settlements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...batchForm,
          delivery_ids: Array.from(selectedDeliveries),
          total_amount: totalAmount,
          delivery_count: selectedDeliveries.size
        })
      })

      if (!response.ok) throw new Error('API call failed')

      toast({
        title: 'Batch Created',
        description: `Settlement batch created with ${selectedDeliveries.size} deliveries (${formatCurrency(totalAmount)})`,
      })

      setSelectedDeliveries(new Set())
      setBatchForm({
        settlement_date: new Date().toISOString().split('T')[0],
        hub_code: '',
        rider_name: '',
        rider_phone: '',
        note: ''
      })
      loadCodQueue()
      loadBatches()
    } catch (err) {
      console.error('Error creating batch:', err)
      toast({
        title: 'Error',
        description: 'Failed to create settlement batch. Using fallback mode.',
        variant: 'destructive'
      })

      const selectedItems = codQueue.filter(d => selectedDeliveries.has(d.id))
      const totalAmount = selectedItems.reduce((sum, d) => sum + d.cod_amount, 0)

      const newBatch: SettlementBatch = {
        id: `batch-${Date.now()}`,
        ...batchForm,
        total_amount: totalAmount,
        delivery_count: selectedDeliveries.size,
        status: 'pending',
        created_at: new Date().toISOString()
      }

      setBatches([newBatch, ...batches])
      setSelectedDeliveries(new Set())
      setBatchForm({
        settlement_date: new Date().toISOString().split('T')[0],
        hub_code: '',
        rider_name: '',
        rider_phone: '',
        note: ''
      })

      toast({
        title: 'Batch Created (Fallback)',
        description: `Settlement batch created locally with ${selectedDeliveries.size} deliveries`,
      })
    } finally {
      setLoading(false)
    }
  }

  const handleUpdateAmount = async (id: string, newAmount: number) => {
    try {
      const { error } = await supabase
        .from('cod_collections')
        .update({ amount: newAmount })
        .eq('id', id)

      if (error) throw error

      setCodQueue(codQueue.map(d => d.id === id ? { ...d, cod_amount: newAmount } : d))
      setEditingAmount(null)

      toast({
        title: 'Amount Updated',
        description: `COD amount updated to ${formatCurrency(newAmount)}`,
      })
    } catch (err) {
      console.error('Error updating amount:', err)
      setCodQueue(codQueue.map(d => d.id === id ? { ...d, cod_amount: newAmount } : d))
      setEditingAmount(null)

      toast({
        title: 'Amount Updated (Local)',
        description: 'Amount updated locally. Changes may not persist.',
        variant: 'destructive'
      })
    }
  }

  const toggleDeliverySelection = (id: string) => {
    const newSelection = new Set(selectedDeliveries)
    if (newSelection.has(id)) {
      newSelection.delete(id)
    } else {
      newSelection.add(id)
    }
    setSelectedDeliveries(newSelection)
  }

  const toggleSelectAll = () => {
    if (selectedDeliveries.size === filteredQueue.length) {
      setSelectedDeliveries(new Set())
    } else {
      setSelectedDeliveries(new Set(filteredQueue.map(d => d.id)))
    }
  }

  const filteredQueue = codQueue.filter(d =>
    searchQuery === '' ||
    d.delivery_id.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.receiver_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.rider_name.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const selectedTotal = codQueue
    .filter(d => selectedDeliveries.has(d.id))
    .reduce((sum, d) => sum + d.cod_amount, 0)

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">COD Settlement Center</h1>
          <p className="text-muted-foreground mt-1">Manage COD collections and settlement batches</p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="bg-card border border-border">
          <TabsTrigger value="queue">COD Queue</TabsTrigger>
          <TabsTrigger value="batches">Settlement Batches</TabsTrigger>
        </TabsList>

        <TabsContent value="queue" className="space-y-6">
          <Card className="bg-card border-border">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Pending COD Deliveries</CardTitle>
                  <CardDescription>Select deliveries to create settlement batch</CardDescription>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-sm text-muted-foreground">
                    Selected: <span className="font-semibold text-foreground">{selectedDeliveries.size}</span> deliveries
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Total: <span className="font-semibold text-accent-foreground">{formatCurrency(selectedTotal)}</span>
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search by delivery ID, receiver, or rider..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 bg-background border-border"
                  />
                </div>
              </div>

              <div className="border border-border rounded-lg overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50 hover:bg-muted/50">
                      <TableHead className="w-12">
                        <Checkbox
                          checked={selectedDeliveries.size === filteredQueue.length && filteredQueue.length > 0}
                          onCheckedChange={toggleSelectAll}
                        />
                      </TableHead>
                      <TableHead>Delivery ID</TableHead>
                      <TableHead>Receiver Name</TableHead>
                      <TableHead>Receiver Phone</TableHead>
                      <TableHead>Rider Name</TableHead>
                      <TableHead>COD Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Collected At</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                          Loading COD queue...
                        </TableCell>
                      </TableRow>
                    ) : filteredQueue.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                          No pending COD deliveries found
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredQueue.map((delivery) => (
                        <TableRow key={delivery.id} className="hover:bg-muted/30">
                          <TableCell>
                            <Checkbox
                              checked={selectedDeliveries.has(delivery.id)}
                              onCheckedChange={() => toggleDeliverySelection(delivery.id)}
                            />
                          </TableCell>
                          <TableCell className="font-mono text-sm">{delivery.delivery_id}</TableCell>
                          <TableCell>{delivery.receiver_name}</TableCell>
                          <TableCell className="font-mono text-sm">{delivery.receiver_phone}</TableCell>
                          <TableCell>{delivery.rider_name}</TableCell>
                          <TableCell>
                            {editingAmount?.id === delivery.id ? (
                              <div className="flex items-center gap-2">
                                <Input
                                  type="number"
                                  value={editingAmount.amount}
                                  onChange={(e) => setEditingAmount({ id: delivery.id, amount: Number(e.target.value) })}
                                  className="w-32 h-8"
                                  autoFocus
                                />
                                <Button
                                  size="sm"
                                  onClick={() => handleUpdateAmount(delivery.id, editingAmount.amount)}
                                >
                                  <CheckCircle className="h-4 w-4" />
                                </Button>
                              </div>
                            ) : (
                              <button
                                onClick={() => setEditingAmount({ id: delivery.id, amount: delivery.cod_amount })}
                                className="font-semibold text-accent-foreground hover:text-accent transition-colors"
                              >
                                {formatCurrency(delivery.cod_amount)}
                              </button>
                            )}
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={delivery.status} size="sm" />
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {delivery.collected_at ? formatDate(delivery.collected_at) : 'N/A'}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle>Create Settlement Batch</CardTitle>
              <CardDescription>Create a new settlement batch for selected deliveries</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="settlement_date">Settlement Date</Label>
                  <Input
                    id="settlement_date"
                    type="date"
                    value={batchForm.settlement_date}
                    onChange={(e) => setBatchForm({ ...batchForm, settlement_date: e.target.value })}
                    className="bg-background border-border"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="hub_code">Hub Code</Label>
                  <Input
                    id="hub_code"
                    placeholder="e.g., YGN-01"
                    value={batchForm.hub_code}
                    onChange={(e) => setBatchForm({ ...batchForm, hub_code: e.target.value })}
                    className="bg-background border-border"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="rider_name">Rider Name</Label>
                  <Input
                    id="rider_name"
                    placeholder="Enter rider name"
                    value={batchForm.rider_name}
                    onChange={(e) => setBatchForm({ ...batchForm, rider_name: e.target.value })}
                    className="bg-background border-border"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="rider_phone">Rider Phone</Label>
                  <Input
                    id="rider_phone"
                    placeholder="09xxxxxxxxx"
                    value={batchForm.rider_phone}
                    onChange={(e) => setBatchForm({ ...batchForm, rider_phone: e.target.value })}
                    className="bg-background border-border"
                  />
                </div>
                <div className="col-span-2 space-y-2">
                  <Label htmlFor="note">Note (Optional)</Label>
                  <Textarea
                    id="note"
                    placeholder="Add any notes or remarks..."
                    value={batchForm.note}
                    onChange={(e) => setBatchForm({ ...batchForm, note: e.target.value })}
                    className="bg-background border-border"
                    rows={3}
                  />
                </div>
              </div>
              <div className="mt-6 flex items-center justify-between">
                <div className="text-sm text-muted-foreground">
                  {selectedDeliveries.size > 0 ? (
                    <>
                      Creating batch with <span className="font-semibold text-foreground">{selectedDeliveries.size}</span> deliveries
                      totaling <span className="font-semibold text-accent-foreground">{formatCurrency(selectedTotal)}</span>
                    </>
                  ) : (
                    'No deliveries selected'
                  )}
                </div>
                <Button
                  onClick={handleCreateBatch}
                  disabled={loading || selectedDeliveries.size === 0}
                  className="bg-primary hover:bg-primary/90"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Create Batch
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="batches" className="space-y-6">
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle>Settlement Batches</CardTitle>
              <CardDescription>View and manage settlement batches</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="border border-border rounded-lg overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50 hover:bg-muted/50">
                      <TableHead>Batch ID</TableHead>
                      <TableHead>Settlement Date</TableHead>
                      <TableHead>Hub Code</TableHead>
                      <TableHead>Rider Name</TableHead>
                      <TableHead>Rider Phone</TableHead>
                      <TableHead>Deliveries</TableHead>
                      <TableHead>Total Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Created At</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {batches.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                          No settlement batches found
                        </TableCell>
                      </TableRow>
                    ) : (
                      batches.map((batch) => (
                        <TableRow key={batch.id} className="hover:bg-muted/30">
                          <TableCell className="font-mono text-sm">{batch.id}</TableCell>
                          <TableCell>{new Date(batch.settlement_date).toLocaleDateString()}</TableCell>
                          <TableCell className="font-semibold">{batch.hub_code}</TableCell>
                          <TableCell>{batch.rider_name}</TableCell>
                          <TableCell className="font-mono text-sm">{batch.rider_phone}</TableCell>
                          <TableCell className="text-center">{batch.delivery_count}</TableCell>
                          <TableCell className="font-semibold text-accent-foreground">
                            {formatCurrency(batch.total_amount)}
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={batch.status} size="sm" />
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {formatDate(batch.created_at)}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

const productionDisabledCodQueue: CODDelivery[] = [
  {
    id: 'cod-1',
    delivery_id: 'BRT2026042501234',
    receiver_name: 'Aung Kyaw',
    receiver_phone: '09123456789',
    rider_name: 'Ko Zaw',
    cod_amount: 45000,
    status: 'pending',
    collected_at: '2026-04-25T10:30:00Z'
  },
  {
    id: 'cod-2',
    delivery_id: 'BRT2026042501235',
    receiver_name: 'Thida Win',
    receiver_phone: '09234567890',
    rider_name: 'Ko Zaw',
    cod_amount: 32000,
    status: 'pending',
    collected_at: '2026-04-25T11:15:00Z'
  },
  {
    id: 'cod-3',
    delivery_id: 'BRT2026042501236',
    receiver_name: 'Myo Min',
    receiver_phone: '09345678901',
    rider_name: 'Ma Aye',
    cod_amount: 67500,
    status: 'pending',
    collected_at: '2026-04-25T12:00:00Z'
  },
  {
    id: 'cod-4',
    delivery_id: 'BRT2026042501237',
    receiver_name: 'Nwe Nwe',
    receiver_phone: '09456789012',
    rider_name: 'Ko Zaw',
    cod_amount: 28000,
    status: 'pending',
    collected_at: '2026-04-25T13:45:00Z'
  },
  {
    id: 'cod-5',
    delivery_id: 'BRT2026042501238',
    receiver_name: 'Kyaw Soe',
    receiver_phone: '09567890123',
    rider_name: 'Ma Aye',
    cod_amount: 51000,
    status: 'pending',
    collected_at: '2026-04-25T14:20:00Z'
  }
]

const productionDisabledSettlementBatches: SettlementBatch[] = [
  {
    id: 'batch-20260425-001',
    settlement_date: '2026-04-25',
    hub_code: 'YGN-01',
    rider_name: 'Ko Zaw',
    rider_phone: '09111222333',
    note: 'Morning shift settlement',
    total_amount: 156000,
    delivery_count: 8,
    status: 'pending',
    created_at: '2026-04-25T09:00:00Z'
  },
  {
    id: 'batch-20260424-003',
    settlement_date: '2026-04-24',
    hub_code: 'YGN-02',
    rider_name: 'Ma Aye',
    rider_phone: '09222333444',
    note: 'Evening shift settlement',
    total_amount: 234500,
    delivery_count: 12,
    status: 'reconciled',
    created_at: '2026-04-24T18:30:00Z'
  },
  {
    id: 'batch-20260424-002',
    settlement_date: '2026-04-24',
    hub_code: 'MDY-01',
    rider_name: 'Ko Htet',
    rider_phone: '09333444555',
    total_amount: 189000,
    delivery_count: 10,
    status: 'reconciled',
    created_at: '2026-04-24T16:00:00Z'
  }
]
