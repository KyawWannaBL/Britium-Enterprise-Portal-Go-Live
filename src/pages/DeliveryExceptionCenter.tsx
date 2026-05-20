// @ts-nocheck
import { useState, useEffect } from 'react'
import { Search, Calendar, AlertCircle, CheckCircle, XCircle, Clock } from 'lucide-react'
import { supabase } from '@/integrations/supabase/client'
import { formatDate, formatCurrency } from '@/lib/index'
import { StatusBadge } from '@/components/enterprise/StatusBadge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'

interface DeliveryItem {
  id: string
  tracking_no: string
  receiver_name: string
  receiver_phone: string
  delivery_address: string
  township?: string
  status: string
  rider_name?: string
  cod_amount?: number
  created_at: string
  exception_type?: string
  exception_reason?: string
  pod_photo?: string
  pod_signature?: string
  pod_receiver_name?: string
  reattempt_at?: string
  return_reason?: string
}

export default function DeliveryExceptionCenter() {
  const [activeTab, setActiveTab] = useState('failed')
  const [deliveries, setDeliveries] = useState<DeliveryItem[]>([])
  const [filteredDeliveries, setFilteredDeliveries] = useState<DeliveryItem[]>([])
  const [selectedDelivery, setSelectedDelivery] = useState<DeliveryItem | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const { toast } = useToast()

  const [reattemptDate, setReattemptDate] = useState('')
  const [reattemptNote, setReattemptNote] = useState('')
  const [rtsReason, setRtsReason] = useState('')
  const [reviewerName, setReviewerName] = useState('')
  const [reviewNote, setReviewNote] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    fetchDeliveries()
  }, [activeTab])

  useEffect(() => {
    filterDeliveries()
  }, [searchQuery, deliveries])

  const fetchDeliveries = async () => {
    setLoading(true)
    try {
      let query = supabase.from('deliveries').select('*')

      if (activeTab === 'failed') {
        query = query.eq('status', 'failed_attempt')
      } else if (activeTab === 'returned') {
        query = query.eq('status', 'returned')
      } else if (activeTab === 'pod_review') {
        query = query.eq('status', 'delivered').not('pod_photo', 'is', null)
      }

      const { data, error } = await query.order('created_at', { ascending: false }).limit(100)

      if (error) throw error

      const productionDisabledDeliveryExceptionRows: DeliveryItem[] = [
        {
          id: '1',
          tracking_no: 'BRT2026041501',
          receiver_name: 'Aung Kyaw',
          receiver_phone: '09123456789',
          delivery_address: '123 Pyay Road, Kamayut',
          township: 'Kamayut',
          status: activeTab === 'failed' ? 'failed_attempt' : activeTab === 'returned' ? 'returned' : 'delivered',
          rider_name: 'Ko Zaw',
          cod_amount: 45000,
          created_at: '2026-04-15T10:30:00Z',
          exception_type: activeTab === 'failed' ? 'Customer Not Available' : activeTab === 'returned' ? 'Wrong Address' : undefined,
          exception_reason: activeTab === 'failed' ? 'Customer phone off, gate locked' : activeTab === 'returned' ? 'Address incomplete, customer unreachable' : undefined,
          pod_photo: activeTab === 'pod_review' ? 'https://placeholder.co/400x300' : undefined,
          pod_receiver_name: activeTab === 'pod_review' ? 'Aung Kyaw' : undefined,
        },
        {
          id: '2',
          tracking_no: 'BRT2026041502',
          receiver_name: 'Ma Thandar',
          receiver_phone: '09987654321',
          delivery_address: '456 Inya Road, Bahan',
          township: 'Bahan',
          status: activeTab === 'failed' ? 'failed_attempt' : activeTab === 'returned' ? 'returned' : 'delivered',
          rider_name: 'Ko Myo',
          cod_amount: 28000,
          created_at: '2026-04-15T11:45:00Z',
          exception_type: activeTab === 'failed' ? 'Refused Delivery' : activeTab === 'returned' ? 'Customer Rejected' : undefined,
          exception_reason: activeTab === 'failed' ? 'Customer says did not order' : activeTab === 'returned' ? 'Customer refused to accept parcel' : undefined,
          pod_photo: activeTab === 'pod_review' ? 'https://placeholder.co/400x300' : undefined,
          pod_receiver_name: activeTab === 'pod_review' ? 'Ma Thandar' : undefined,
        },
        {
          id: '3',
          tracking_no: 'BRT2026041503',
          receiver_name: 'U Tin Win',
          receiver_phone: '09456789123',
          delivery_address: '789 Shwedagon Pagoda Road, Dagon',
          township: 'Dagon',
          status: activeTab === 'failed' ? 'failed_attempt' : activeTab === 'returned' ? 'returned' : 'delivered',
          rider_name: 'Ko Aung',
          cod_amount: 67000,
          created_at: '2026-04-15T14:20:00Z',
          exception_type: activeTab === 'failed' ? 'Address Not Found' : activeTab === 'returned' ? 'Damaged Parcel' : undefined,
          exception_reason: activeTab === 'failed' ? 'Building number does not exist' : activeTab === 'returned' ? 'Parcel damaged during transit' : undefined,
          pod_photo: activeTab === 'pod_review' ? 'https://placeholder.co/400x300' : undefined,
          pod_receiver_name: activeTab === 'pod_review' ? 'U Tin Win' : undefined,
        },
      ]

      setDeliveries(Array.isArray(data) ? (data as DeliveryItem[]) : [])
    } catch (error) {
      console.error('Error fetching deliveries:', error)
      toast({
        title: 'Error',
        description: 'Failed to load deliveries',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  const filterDeliveries = () => {
    if (!searchQuery.trim()) {
      setFilteredDeliveries(deliveries)
      return
    }

    const query = searchQuery.toLowerCase()
    const filtered = deliveries.filter(
      (d) =>
        d.tracking_no.toLowerCase().includes(query) ||
        d.receiver_name.toLowerCase().includes(query) ||
        d.receiver_phone.includes(query) ||
        (d.township && d.township.toLowerCase().includes(query))
    )
    setFilteredDeliveries(filtered)
  }

  const handleScheduleReattempt = async () => {
    if (!selectedDelivery || !reattemptDate) {
      toast({
        title: 'Validation Error',
        description: 'Please select a reattempt date',
        variant: 'destructive',
      })
      return
    }

    setIsSubmitting(true)
    try {
      const { error } = await supabase
        .from('deliveries')
        .update({
          reattempt_at: reattemptDate,
          status: 'submitted',
          notes: reattemptNote,
        })
        .eq('id', selectedDelivery.id)

      if (error) throw error

      toast({
        title: 'Success',
        description: `Re-attempt scheduled for ${formatDate(reattemptDate)}`,
      })

      setReattemptDate('')
      setReattemptNote('')
      setSelectedDelivery(null)
      fetchDeliveries()
    } catch (error) {
      console.error('Error scheduling reattempt:', error)
      toast({
        title: 'Error',
        description: 'Failed to schedule re-attempt',
        variant: 'destructive',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleMarkRTS = async () => {
    if (!selectedDelivery || !rtsReason) {
      toast({
        title: 'Validation Error',
        description: 'Please enter a return reason',
        variant: 'destructive',
      })
      return
    }

    setIsSubmitting(true)
    try {
      const { error } = await supabase
        .from('deliveries')
        .update({
          status: 'returned',
          return_reason: rtsReason,
        })
        .eq('id', selectedDelivery.id)

      if (error) throw error

      toast({
        title: 'Success',
        description: 'Delivery marked as Return to Sender',
      })

      setRtsReason('')
      setSelectedDelivery(null)
      fetchDeliveries()
    } catch (error) {
      console.error('Error marking RTS:', error)
      toast({
        title: 'Error',
        description: 'Failed to mark as RTS',
        variant: 'destructive',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleVerifyPOD = async () => {
    if (!selectedDelivery || !reviewerName) {
      toast({
        title: 'Validation Error',
        description: 'Please enter reviewer name',
        variant: 'destructive',
      })
      return
    }

    setIsSubmitting(true)
    try {
      const { error } = await supabase
        .from('deliveries')
        .update({
          pod_verified: true,
          pod_reviewer: reviewerName,
          pod_review_note: reviewNote,
          pod_verified_at: new Date().toISOString(),
        })
        .eq('id', selectedDelivery.id)

      if (error) throw error

      toast({
        title: 'Success',
        description: 'POD verified successfully',
      })

      setReviewerName('')
      setReviewNote('')
      setSelectedDelivery(null)
      fetchDeliveries()
    } catch (error) {
      console.error('Error verifying POD:', error)
      toast({
        title: 'Error',
        description: 'Failed to verify POD',
        variant: 'destructive',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleRejectPOD = async () => {
    if (!selectedDelivery || !reviewNote) {
      toast({
        title: 'Validation Error',
        description: 'Please enter rejection reason',
        variant: 'destructive',
      })
      return
    }

    setIsSubmitting(true)
    try {
      const { error } = await supabase
        .from('deliveries')
        .update({
          pod_verified: false,
          pod_reviewer: reviewerName,
          pod_review_note: reviewNote,
          status: 'failed_attempt',
        })
        .eq('id', selectedDelivery.id)

      if (error) throw error

      toast({
        title: 'Success',
        description: 'POD rejected',
      })

      setReviewerName('')
      setReviewNote('')
      setSelectedDelivery(null)
      fetchDeliveries()
    } catch (error) {
      console.error('Error rejecting POD:', error)
      toast({
        title: 'Error',
        description: 'Failed to reject POD',
        variant: 'destructive',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleMarkClosed = async () => {
    if (!selectedDelivery) return

    setIsSubmitting(true)
    try {
      const { error } = await supabase
        .from('deliveries')
        .update({
          status: 'completed',
          closed_at: new Date().toISOString(),
        })
        .eq('id', selectedDelivery.id)

      if (error) throw error

      toast({
        title: 'Success',
        description: 'Delivery marked as closed',
      })

      setSelectedDelivery(null)
      fetchDeliveries()
    } catch (error) {
      console.error('Error closing delivery:', error)
      toast({
        title: 'Error',
        description: 'Failed to close delivery',
        variant: 'destructive',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="h-full flex flex-col">
      <div className="border-b border-border bg-card px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-foreground">Delivery Exception Center</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Manage failed deliveries, returns, and POD verification
            </p>
          </div>
          <div className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-amber-400" />
            <span className="text-sm font-medium text-foreground">
              {filteredDeliveries.length} {activeTab === 'failed' ? 'Failed' : activeTab === 'returned' ? 'Returned' : 'Pending Review'}
            </span>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-hidden">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="h-full flex flex-col">
          <div className="border-b border-border bg-card px-6">
            <TabsList className="bg-transparent border-0 h-auto p-0">
              <TabsTrigger
                value="failed"
                className="data-[state=active]:bg-transparent data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-4 py-3"
              >
                <XCircle className="h-4 w-4 mr-2" />
                Failed Attempts
              </TabsTrigger>
              <TabsTrigger
                value="returned"
                className="data-[state=active]:bg-transparent data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-4 py-3"
              >
                <AlertCircle className="h-4 w-4 mr-2" />
                Returned
              </TabsTrigger>
              <TabsTrigger
                value="pod_review"
                className="data-[state=active]:bg-transparent data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-4 py-3"
              >
                <CheckCircle className="h-4 w-4 mr-2" />
                POD Review
              </TabsTrigger>
            </TabsList>
          </div>

          <div className="flex-1 overflow-hidden">
            <TabsContent value={activeTab} className="h-full m-0 p-0">
              <div className="h-full flex">
                <div className="w-1/2 border-r border-border flex flex-col">
                  <div className="p-4 border-b border-border">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Search by tracking no, receiver, phone..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto">
                    {loading ? (
                      <div className="flex items-center justify-center h-full">
                        <div className="text-muted-foreground">Loading...</div>
                      </div>
                    ) : filteredDeliveries.length === 0 ? (
                      <div className="flex items-center justify-center h-full">
                        <div className="text-center">
                          <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                          <p className="text-muted-foreground">No deliveries found</p>
                        </div>
                      </div>
                    ) : (
                      <div className="divide-y divide-border">
                        {filteredDeliveries.map((delivery) => (
                          <div
                            key={delivery.id}
                            onClick={() => setSelectedDelivery(delivery)}
                            className={`p-4 cursor-pointer transition-colors hover:bg-muted/50 ${
                              selectedDelivery?.id === delivery.id ? 'bg-muted' : ''
                            }`}
                          >
                            <div className="flex items-start justify-between mb-2">
                              <div>
                                <div className="font-mono text-sm font-medium text-foreground">
                                  {delivery.tracking_no}
                                </div>
                                <div className="text-sm text-muted-foreground mt-1">
                                  {delivery.receiver_name}
                                </div>
                              </div>
                              <StatusBadge status={delivery.status} size="sm" />
                            </div>
                            <div className="text-xs text-muted-foreground space-y-1">
                              <div>{delivery.receiver_phone}</div>
                              <div>{delivery.township}</div>
                              {delivery.exception_type && (
                                <div className="flex items-center gap-1 text-amber-400 mt-2">
                                  <AlertCircle className="h-3 w-3" />
                                  <span>{delivery.exception_type}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="w-1/2 flex flex-col">
                  {selectedDelivery ? (
                    <div className="flex-1 overflow-y-auto p-6">
                      <Card className="mb-6">
                        <CardHeader>
                          <CardTitle className="text-lg">Delivery Details</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <Label className="text-xs text-muted-foreground">Tracking No</Label>
                              <div className="font-mono text-sm font-medium mt-1">
                                {selectedDelivery.tracking_no}
                              </div>
                            </div>
                            <div>
                              <Label className="text-xs text-muted-foreground">Status</Label>
                              <div className="mt-1">
                                <StatusBadge status={selectedDelivery.status} />
                              </div>
                            </div>
                          </div>

                          <div>
                            <Label className="text-xs text-muted-foreground">Receiver</Label>
                            <div className="text-sm mt-1">{selectedDelivery.receiver_name}</div>
                            <div className="text-sm text-muted-foreground">
                              {selectedDelivery.receiver_phone}
                            </div>
                          </div>

                          <div>
                            <Label className="text-xs text-muted-foreground">Address</Label>
                            <div className="text-sm mt-1">{selectedDelivery.delivery_address}</div>
                            <div className="text-sm text-muted-foreground">
                              {selectedDelivery.township}
                            </div>
                          </div>

                          {selectedDelivery.rider_name && (
                            <div>
                              <Label className="text-xs text-muted-foreground">Rider</Label>
                              <div className="text-sm mt-1">{selectedDelivery.rider_name}</div>
                            </div>
                          )}

                          {selectedDelivery.cod_amount && (
                            <div>
                              <Label className="text-xs text-muted-foreground">COD Amount</Label>
                              <div className="text-sm font-medium mt-1">
                                {formatCurrency(selectedDelivery.cod_amount)}
                              </div>
                            </div>
                          )}

                          {selectedDelivery.exception_type && (
                            <div>
                              <Label className="text-xs text-muted-foreground">Exception Type</Label>
                              <div className="text-sm text-amber-400 mt-1">
                                {selectedDelivery.exception_type}
                              </div>
                            </div>
                          )}

                          {selectedDelivery.exception_reason && (
                            <div>
                              <Label className="text-xs text-muted-foreground">Reason</Label>
                              <div className="text-sm mt-1">{selectedDelivery.exception_reason}</div>
                            </div>
                          )}

                          {selectedDelivery.pod_photo && (
                            <div>
                              <Label className="text-xs text-muted-foreground">POD Photo</Label>
                              <img
                                src={selectedDelivery.pod_photo}
                                alt="POD"
                                className="mt-2 rounded-lg border border-border w-full"
                              />
                            </div>
                          )}

                          {selectedDelivery.pod_receiver_name && (
                            <div>
                              <Label className="text-xs text-muted-foreground">Received By</Label>
                              <div className="text-sm mt-1">{selectedDelivery.pod_receiver_name}</div>
                            </div>
                          )}
                        </CardContent>
                      </Card>

                      {activeTab === 'failed' && (
                        <Card>
                          <CardHeader>
                            <CardTitle className="text-lg">Actions</CardTitle>
                          </CardHeader>
                          <CardContent className="space-y-4">
                            <div className="space-y-4 p-4 bg-muted/50 rounded-lg">
                              <h3 className="font-medium text-sm flex items-center gap-2">
                                <Clock className="h-4 w-4" />
                                Schedule Re-attempt
                              </h3>
                              <div>
                                <Label htmlFor="reattempt-date">Re-attempt Date & Time</Label>
                                <Input
                                  id="reattempt-date"
                                  type="datetime-local"
                                  value={reattemptDate}
                                  onChange={(e) => setReattemptDate(e.target.value)}
                                  className="mt-1"
                                />
                              </div>
                              <div>
                                <Label htmlFor="reattempt-note">Note (Optional)</Label>
                                <Textarea
                                  id="reattempt-note"
                                  value={reattemptNote}
                                  onChange={(e) => setReattemptNote(e.target.value)}
                                  placeholder="Add instructions for rider..."
                                  className="mt-1"
                                  rows={3}
                                />
                              </div>
                              <Button
                                onClick={handleScheduleReattempt}
                                disabled={isSubmitting}
                                className="w-full"
                              >
                                {isSubmitting ? 'Scheduling...' : 'Schedule Re-attempt'}
                              </Button>
                            </div>

                            <div className="space-y-4 p-4 bg-muted/50 rounded-lg">
                              <h3 className="font-medium text-sm flex items-center gap-2">
                                <XCircle className="h-4 w-4" />
                                Mark as Return to Sender
                              </h3>
                              <div>
                                <Label htmlFor="rts-reason">Return Reason</Label>
                                <Select value={rtsReason} onValueChange={setRtsReason}>
                                  <SelectTrigger id="rts-reason" className="mt-1">
                                    <SelectValue placeholder="Select reason" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="customer_refused">Customer Refused</SelectItem>
                                    <SelectItem value="wrong_address">Wrong Address</SelectItem>
                                    <SelectItem value="customer_unreachable">
                                      Customer Unreachable
                                    </SelectItem>
                                    <SelectItem value="multiple_failed_attempts">
                                      Multiple Failed Attempts
                                    </SelectItem>
                                    <SelectItem value="other">Other</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                              <Button
                                onClick={handleMarkRTS}
                                disabled={isSubmitting}
                                variant="destructive"
                                className="w-full"
                              >
                                {isSubmitting ? 'Processing...' : 'Mark as RTS'}
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      )}

                      {activeTab === 'returned' && (
                        <Card>
                          <CardHeader>
                            <CardTitle className="text-lg">Actions</CardTitle>
                          </CardHeader>
                          <CardContent>
                            <div className="space-y-4">
                              <div className="p-4 bg-muted/50 rounded-lg">
                                <p className="text-sm text-muted-foreground mb-4">
                                  This delivery has been returned. Mark as closed to complete the process.
                                </p>
                                <Button
                                  onClick={handleMarkClosed}
                                  disabled={isSubmitting}
                                  className="w-full"
                                >
                                  {isSubmitting ? 'Processing...' : 'Mark as Closed'}
                                </Button>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      )}

                      {activeTab === 'pod_review' && (
                        <Card>
                          <CardHeader>
                            <CardTitle className="text-lg">POD Verification</CardTitle>
                          </CardHeader>
                          <CardContent className="space-y-4">
                            <div className="space-y-4 p-4 bg-muted/50 rounded-lg">
                              <h3 className="font-medium text-sm flex items-center gap-2">
                                <CheckCircle className="h-4 w-4" />
                                Verify POD
                              </h3>
                              <div>
                                <Label htmlFor="reviewer-name">Reviewer Name</Label>
                                <Input
                                  id="reviewer-name"
                                  value={reviewerName}
                                  onChange={(e) => setReviewerName(e.target.value)}
                                  placeholder="Enter your name"
                                  className="mt-1"
                                />
                              </div>
                              <div>
                                <Label htmlFor="review-note">Note (Optional)</Label>
                                <Textarea
                                  id="review-note"
                                  value={reviewNote}
                                  onChange={(e) => setReviewNote(e.target.value)}
                                  placeholder="Add verification notes..."
                                  className="mt-1"
                                  rows={3}
                                />
                              </div>
                              <Button
                                onClick={handleVerifyPOD}
                                disabled={isSubmitting}
                                className="w-full"
                              >
                                {isSubmitting ? 'Verifying...' : 'Verify POD'}
                              </Button>
                            </div>

                            <div className="space-y-4 p-4 bg-muted/50 rounded-lg">
                              <h3 className="font-medium text-sm flex items-center gap-2">
                                <XCircle className="h-4 w-4" />
                                Reject POD
                              </h3>
                              <div>
                                <Label htmlFor="reject-note">Rejection Reason</Label>
                                <Textarea
                                  id="reject-note"
                                  value={reviewNote}
                                  onChange={(e) => setReviewNote(e.target.value)}
                                  placeholder="Explain why POD is rejected..."
                                  className="mt-1"
                                  rows={3}
                                />
                              </div>
                              <Button
                                onClick={handleRejectPOD}
                                disabled={isSubmitting}
                                variant="destructive"
                                className="w-full"
                              >
                                {isSubmitting ? 'Rejecting...' : 'Reject POD'}
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      )}
                    </div>
                  ) : (
                    <div className="flex-1 flex items-center justify-center">
                      <div className="text-center">
                        <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                        <p className="text-muted-foreground">Select a delivery to view details</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </TabsContent>
          </div>
        </Tabs>
      </div>
    </div>
  )
}
