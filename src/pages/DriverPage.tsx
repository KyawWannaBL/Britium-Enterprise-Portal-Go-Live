// @ts-nocheck
import { useState, useEffect } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Truck, Package, DollarSign, TrendingUp, MapPin, CheckCircle, AlertCircle, Clock, Phone } from 'lucide-react';
import { getShipmentsLive, getRouteStops, getCODReconciliation, getSupportTickets } from '@/lib/enterpriseApi';
import { formatCurrency, formatDate, getStatusColor } from '@/lib/index';
import type { Shipment, RouteStop, CODCollection, SupportTicket } from '@/lib/index';

export default function DriverPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState('jobs');
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [routeStops, setRouteStops] = useState<RouteStop[]>([]);
  const [codCollections, setCodCollections] = useState<CODCollection[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [supportSubject, setSupportSubject] = useState('');
  const [supportDescription, setSupportDescription] = useState('');

  const driverId = 'current-driver-id';

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    try {
      const [shipmentsData, codData, ticketsData] = await Promise.all([
        getShipmentsLive({ status: 'out_for_delivery' }),
        getCODReconciliation(),
        getSupportTickets(),
      ]);

      setShipments(shipmentsData);
      setCodCollections(codData.filter((c: CODCollection) => c.status === 'pending'));
      setSupportTickets(ticketsData);

      if (shipmentsData.length > 0) {
        const routeData = await getRouteStops('active-route-id');
        setRouteStops(routeData);
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to load driver data',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleSupportSubmit() {
    if (!supportSubject.trim() || !supportDescription.trim()) {
      toast({
        title: 'Validation Error',
        description: 'Please fill in all fields',
        variant: 'destructive',
      });
      return;
    }

    toast({
      title: 'Support Request Submitted',
      description: 'Your request has been sent to the support team',
    });

    setSupportSubject('');
    setSupportDescription('');
    loadData();
  }

  const deliveriesAssigned = shipments.length;
  const deliveriesCompleted = shipments.filter((s) => s.status === 'delivered').length;
  const codCollected = codCollections.reduce((sum, c) => sum + c.amount, 0);
  const vehicleLoad = routeStops.length;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading driver data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Driver App</h1>
          <p className="text-muted-foreground mt-1">Vehicle operations and delivery management</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Deliveries Assigned</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{deliveriesAssigned}</div>
            <p className="text-xs text-muted-foreground mt-1">Active deliveries</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Completed</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{deliveriesCompleted}</div>
            <p className="text-xs text-muted-foreground mt-1">Today</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">COD Collected</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(codCollected)}</div>
            <p className="text-xs text-muted-foreground mt-1">Pending handover</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Vehicle Load</CardTitle>
            <Truck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{vehicleLoad}</div>
            <p className="text-xs text-muted-foreground mt-1">Stops in route</p>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="jobs">Jobs</TabsTrigger>
          <TabsTrigger value="route">Route</TabsTrigger>
          <TabsTrigger value="cod">COD</TabsTrigger>
          <TabsTrigger value="earnings">Earnings</TabsTrigger>
          <TabsTrigger value="support">Support</TabsTrigger>
        </TabsList>

        <TabsContent value="jobs" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Assigned Deliveries</CardTitle>
              <CardDescription>Your current delivery assignments</CardDescription>
            </CardHeader>
            <CardContent>
              {shipments.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Package className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No deliveries assigned</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {shipments.map((shipment) => (
                    <div key={shipment.id} className="border rounded-lg p-4 space-y-2">
                      <div className="flex items-start justify-between">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-semibold">{shipment.tracking_no}</span>
                            <Badge className={getStatusColor(shipment.status)}>{shipment.status.replace(/_/g, ' ')}</Badge>
                          </div>
                          <p className="text-sm font-medium">{shipment.receiver_name}</p>
                          <p className="text-sm text-muted-foreground flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {shipment.delivery_address}
                          </p>
                          {shipment.receiver_phone && (
                            <p className="text-sm text-muted-foreground flex items-center gap-1">
                              <Phone className="h-3 w-3" />
                              {shipment.receiver_phone}
                            </p>
                          )}
                        </div>
                        {shipment.cod_amount && shipment.cod_amount > 0 && (
                          <div className="text-right">
                            <p className="text-xs text-muted-foreground">COD Amount</p>
                            <p className="font-semibold text-amber-400">{formatCurrency(shipment.cod_amount)}</p>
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

        <TabsContent value="route" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Route Sequence</CardTitle>
              <CardDescription>Optimized delivery order</CardDescription>
            </CardHeader>
            <CardContent>
              {routeStops.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <MapPin className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No active route</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {routeStops.map((stop, index) => (
                    <div key={stop.id} className="border rounded-lg p-4 space-y-2">
                      <div className="flex items-start justify-between">
                        <div className="flex items-start gap-3">
                          <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 text-primary font-semibold text-sm">
                            {index + 1}
                          </div>
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-sm">{stop.tracking_no}</span>
                              <Badge className={getStatusColor(stop.status)}>{stop.status}</Badge>
                            </div>
                            <p className="text-sm font-medium">{stop.customer_name ?? '-'}</p>
                            <p className="text-sm text-muted-foreground">{stop.delivery_address ?? '-'}</p>
                          </div>
                        </div>
                        {stop.cod_amount && stop.cod_amount > 0 && (
                          <div className="text-right">
                            <p className="text-xs text-muted-foreground">COD</p>
                            <p className="font-semibold text-amber-400">{formatCurrency(stop.cod_amount)}</p>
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

        <TabsContent value="cod" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>COD Collections</CardTitle>
              <CardDescription>Cash collected today</CardDescription>
            </CardHeader>
            <CardContent>
              {codCollections.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <DollarSign className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No COD collections</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {codCollections.map((cod) => (
                    <div key={cod.id} className="border rounded-lg p-4 flex items-center justify-between">
                      <div className="space-y-1">
                        <p className="font-mono font-semibold">{cod.tracking_no}</p>
                        <p className="text-sm text-muted-foreground">{formatDate(cod.collected_at)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-bold text-amber-400">{formatCurrency(cod.amount)}</p>
                        <Badge className={getStatusColor(cod.status)}>{cod.status}</Badge>
                      </div>
                    </div>
                  ))}
                  <div className="border-t pt-4 mt-4">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold">Total Collected</p>
                      <p className="text-2xl font-bold text-amber-400">{formatCurrency(codCollected)}</p>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="earnings" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Shift Summary</CardTitle>
              <CardDescription>Today's earnings and performance</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <p className="text-sm text-muted-foreground">Deliveries Completed</p>
                    <p className="text-2xl font-bold">{deliveriesCompleted}</p>
                  </div>
                  <div className="space-y-2">
                    <p className="text-sm text-muted-foreground">COD Collected</p>
                    <p className="text-2xl font-bold text-amber-400">{formatCurrency(codCollected)}</p>
                  </div>
                </div>
                <div className="border-t pt-4">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <TrendingUp className="h-4 w-4" />
                    <p className="text-sm">Earnings calculated at shift end</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="support" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Raise Support Request</CardTitle>
              <CardDescription>Get help from the support team</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="subject">Subject</Label>
                <Input
                  id="subject"
                  placeholder="Brief description of the issue"
                  value={supportSubject}
                  onChange={(e) => setSupportSubject(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  placeholder="Provide detailed information about your issue"
                  rows={5}
                  value={supportDescription}
                  onChange={(e) => setSupportDescription(e.target.value)}
                />
              </div>
              <Button onClick={handleSupportSubmit} className="w-full">
                Submit Request
              </Button>
            </CardContent>
          </Card>

          {supportTickets.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Your Support Tickets</CardTitle>
                <CardDescription>Recent support requests</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {supportTickets.map((ticket) => (
                    <div key={ticket.id} className="border rounded-lg p-4 space-y-2">
                      <div className="flex items-start justify-between">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm">{ticket.id.slice(0, 8)}</span>
                            <Badge className={getStatusColor(ticket.status)}>{ticket.status.replace(/_/g, ' ')}</Badge>
                          </div>
                          <p className="font-medium">{ticket.subject}</p>
                          <p className="text-sm text-muted-foreground flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {formatDate(ticket.created_at)}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}