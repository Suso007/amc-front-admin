'use client';

import { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation } from '@apollo/client/react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, Search } from 'lucide-react';

import { GET_SERVICE_CARDS, GET_CUSTOMERS, GET_CUSTOMER_LOCATIONS, GET_INVOICES } from '@/graphql/queries';
import { CREATE_SERVICE_CARD, UPDATE_SERVICE_CARD, DELETE_SERVICE_CARD } from '@/graphql/mutations';
import { ServiceCard } from '@/types';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from '@/components/ui/form';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent, CardHeader } from '@/components/ui/card';

const serviceCardSchema = z.object({
    serviceNo: z.string().min(1, 'Service number is required'),
    serviceDate: z.string().min(1, 'Service date is required'),
    customerId: z.string().min(1, 'Customer is required'),
    locationId: z.string().min(1, 'Location is required'),
    productId: z.string().min(1, 'Product is required'),
    manualServiceNo: z.string().optional(),
    address: z.string().optional(),
    deviceSrlNo: z.string().optional(),
    qty: z.string().optional(),
    complaintDesc: z.string().optional(),
    customerRemark: z.string().optional(),
    contactDetails: z.string().optional(),
    attendedBy: z.string().optional(),
    startTime: z.string().optional(),
    endTime: z.string().optional(),
    srvImage: z.string().optional(),
});

type ServiceCardFormValues = z.infer<typeof serviceCardSchema>;

export default function ServiceCardsPage() {
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState('');
    const [customerFilter, setCustomerFilter] = useState<string>('all');
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const [selectedServiceCard, setSelectedServiceCard] = useState<ServiceCard | null>(null);
    const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null);
    const [selectedLocationId, setSelectedLocationId] = useState<number | null>(null);

    const { data, loading, refetch } = useQuery(GET_SERVICE_CARDS, {
        variables: {
            page,
            limit: 10,
            search: search || undefined,
            customerId: customerFilter === 'all' ? undefined : parseInt(customerFilter),
        },
    });

    const { data: customersData } = useQuery(GET_CUSTOMERS, {
        variables: { page: 1, limit: 1000 },
    });

    const { data: locationsData, loading: locationsLoading } = useQuery(GET_CUSTOMER_LOCATIONS, {
        variables: {
            page: 1,
            limit: 1000,
            customerId: selectedCustomerId || undefined,
        },
        skip: !selectedCustomerId,
    });

    // Fetch invoices for the selected customer/location to get available products
    const { data: invoicesData, loading: invoicesLoading } = useQuery(GET_INVOICES, {
        variables: {
            page: 1,
            limit: 1000,
            customerId: selectedCustomerId || undefined,
        },
        skip: !selectedCustomerId,
    });

    const [createServiceCard, { loading: creating }] = useMutation(CREATE_SERVICE_CARD);
    const [updateServiceCard, { loading: updating }] = useMutation(UPDATE_SERVICE_CARD);
    const [deleteServiceCard, { loading: deleting }] = useMutation(DELETE_SERVICE_CARD);

    const form = useForm<ServiceCardFormValues>({
        resolver: zodResolver(serviceCardSchema),
        defaultValues: {
            serviceNo: '',
            serviceDate: new Date().toISOString().split('T')[0],
            customerId: '',
            locationId: '',
            productId: '',
            manualServiceNo: '',
            address: '',
            deviceSrlNo: '',
            qty: '',
            complaintDesc: '',
            customerRemark: '',
            contactDetails: '',
            attendedBy: '',
            startTime: '',
            endTime: '',
            srvImage: '',
        },
    });

    const customers = (customersData as any)?.customers?.data || [];
    const locations = (locationsData as any)?.customerLocations?.data || [];
    const invoices = (invoicesData as any)?.invoices?.data || [];

    // Extract unique products from invoice items
    // If location is selected, filter invoices by location
    // Otherwise, use all invoices for the customer
    const availableProducts = useMemo(() => {
        if (!invoices || invoices.length === 0) return [];

        const filteredInvoices = selectedLocationId
            ? invoices.filter((inv: any) => inv.locationId === selectedLocationId)
            : invoices;

        const productMap = new Map();

        filteredInvoices.forEach((invoice: any) => {
            if (invoice.items) {
                invoice.items.forEach((item: any) => {
                    if (item.product && !productMap.has(item.product.id)) {
                        productMap.set(item.product.id, item.product);
                    }
                });
            }
        });

        return Array.from(productMap.values());
    }, [invoices, selectedLocationId]);

    // Watch customerId to fetch locations and invoices
    const watchCustomerId = form.watch('customerId');
    useEffect(() => {
        if (watchCustomerId) {
            setSelectedCustomerId(parseInt(watchCustomerId));
            form.setValue('locationId', '');
            form.setValue('productId', '');
            setSelectedLocationId(null);
        } else {
            setSelectedCustomerId(null);
            setSelectedLocationId(null);
        }
    }, [watchCustomerId, form]);

    // Watch locationId to filter products
    const watchLocationId = form.watch('locationId');
    useEffect(() => {
        if (watchLocationId) {
            setSelectedLocationId(parseInt(watchLocationId));
            form.setValue('productId', '');
        } else {
            setSelectedLocationId(null);
        }
    }, [watchLocationId, form]);

    const handleAdd = () => {
        setSelectedServiceCard(null);
        setSelectedCustomerId(null);
        setSelectedLocationId(null);
        form.reset({
            serviceNo: '',
            serviceDate: new Date().toISOString().split('T')[0],
            customerId: '',
            locationId: '',
            productId: '',
            manualServiceNo: '',
            address: '',
            deviceSrlNo: '',
            qty: '',
            complaintDesc: '',
            customerRemark: '',
            contactDetails: '',
            attendedBy: '',
            startTime: '',
            endTime: '',
            srvImage: '',
        });
        setIsDialogOpen(true);
    };

    const handleEdit = (serviceCard: ServiceCard) => {
        setSelectedServiceCard(serviceCard);
        setSelectedCustomerId(serviceCard.customerId);
        setSelectedLocationId(serviceCard.locationId);
        form.reset({
            serviceNo: serviceCard.serviceNo,
            serviceDate: serviceCard.serviceDate.split('T')[0],
            customerId: serviceCard.customerId.toString(),
            locationId: serviceCard.locationId.toString(),
            productId: serviceCard.productId.toString(),
            manualServiceNo: serviceCard.manualServiceNo || '',
            address: serviceCard.address || '',
            deviceSrlNo: serviceCard.deviceSrlNo || '',
            qty: serviceCard.qty?.toString() || '',
            complaintDesc: serviceCard.complaintDesc || '',
            customerRemark: serviceCard.customerRemark || '',
            contactDetails: serviceCard.contactDetails || '',
            attendedBy: serviceCard.attendedBy || '',
            startTime: serviceCard.startTime || '',
            endTime: serviceCard.endTime || '',
            srvImage: serviceCard.srvImage || '',
        });
        setIsDialogOpen(true);
    };

    const handleDelete = (serviceCard: ServiceCard) => {
        setSelectedServiceCard(serviceCard);
        setIsDeleteDialogOpen(true);
    };

    const onSubmit = async (values: ServiceCardFormValues) => {
        try {
            const input = {
                serviceNo: values.serviceNo,
                serviceDate: values.serviceDate,
                customerId: parseInt(values.customerId),
                locationId: parseInt(values.locationId),
                productId: parseInt(values.productId),
                manualServiceNo: values.manualServiceNo || undefined,
                address: values.address || undefined,
                deviceSrlNo: values.deviceSrlNo || undefined,
                qty: values.qty ? parseInt(values.qty) : undefined,
                complaintDesc: values.complaintDesc || undefined,
                customerRemark: values.customerRemark || undefined,
                contactDetails: values.contactDetails || undefined,
                attendedBy: values.attendedBy || undefined,
                startTime: values.startTime || undefined,
                endTime: values.endTime || undefined,
                srvImage: values.srvImage || undefined,
            };

            if (selectedServiceCard) {
                await updateServiceCard({
                    variables: {
                        id: selectedServiceCard.id,
                        input,
                    },
                });
                toast.success('Service card updated successfully');
            } else {
                await createServiceCard({
                    variables: {
                        input,
                    },
                });
                toast.success('Service card created successfully');
            }
            setIsDialogOpen(false);
            refetch();
        } catch (error: any) {
            toast.error(error.message || 'An error occurred');
        }
    };

    const confirmDelete = async () => {
        if (!selectedServiceCard) return;
        try {
            await deleteServiceCard({
                variables: {
                    id: selectedServiceCard.id,
                },
            });
            toast.success('Service card deleted successfully');
            setIsDeleteDialogOpen(false);
            refetch();
        } catch (error: any) {
            toast.error(error.message || 'An error occurred');
        }
    };

    const serviceCards = (data as any)?.serviceCards?.data || [];
    const pagination = (data as any)?.serviceCards?.pagination;

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-IN', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        });
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-xl font-bold tracking-tight">Service Cards</h1>
                    <p className="text-sm text-muted-foreground">
                        Manage service cards and maintenance records
                    </p>
                </div>
                <Button onClick={handleAdd}>
                    <Plus className="mr-2 h-4 w-4" />
                    Add Service Card
                </Button>
            </div>

            <Card>
                <CardHeader>
                    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                        <div className="flex flex-1 items-center gap-2">
                            <div className="relative flex-1 md:max-w-sm">
                                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Search service cards..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    className="pl-8"
                                />
                            </div>
                            <Select value={customerFilter} onValueChange={setCustomerFilter}>
                                <SelectTrigger className="w-[200px]">
                                    <SelectValue placeholder="All Customers" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Customers</SelectItem>
                                    {customers.map((customer: any) => (
                                        <SelectItem key={customer.id} value={customer.id.toString()}>
                                            {customer.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                    {loading ? (
                        <div className="space-y-2">
                            {[...Array(5)].map((_, i) => (
                                <Skeleton key={i} className="h-12 w-full" />
                            ))}
                        </div>
                    ) : (
                        <>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Service No</TableHead>
                                        <TableHead>Service Date</TableHead>
                                        <TableHead>Customer</TableHead>
                                        <TableHead>Location</TableHead>
                                        <TableHead>Product</TableHead>
                                        <TableHead>Complaint</TableHead>
                                        <TableHead className="text-right">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {serviceCards.map((serviceCard: ServiceCard) => (
                                        <TableRow key={serviceCard.id}>
                                            <TableCell className="font-medium">{serviceCard.serviceNo}</TableCell>
                                            <TableCell>{formatDate(serviceCard.serviceDate)}</TableCell>
                                            <TableCell>{serviceCard.customer?.name || '-'}</TableCell>
                                            <TableCell>{serviceCard.location?.displayName || '-'}</TableCell>
                                            <TableCell>
                                                <div className="flex flex-col">
                                                    <span className="font-medium">{serviceCard.product?.name || '-'}</span>
                                                    {serviceCard.product?.model && (
                                                        <span className="text-xs text-muted-foreground">{serviceCard.product.model}</span>
                                                    )}
                                                </div>
                                            </TableCell>
                                            <TableCell className="max-w-xs truncate">
                                                {serviceCard.complaintDesc || '-'}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <div className="flex justify-end gap-2">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() => handleEdit(serviceCard)}
                                                    >
                                                        <Pencil className="h-4 w-4" />
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() => handleDelete(serviceCard)}
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>

                            {serviceCards.length === 0 && (
                                <p className="text-center text-muted-foreground py-8">
                                    No service cards found
                                </p>
                            )}

                            {pagination && pagination.totalPages > 1 && (
                                <div className="flex items-center justify-between mt-4">
                                    <p className="text-sm text-muted-foreground">
                                        Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
                                    </p>
                                    <div className="flex gap-2">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => setPage(page - 1)}
                                            disabled={page === 1}
                                        >
                                            Previous
                                        </Button>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => setPage(page + 1)}
                                            disabled={page === pagination.totalPages}
                                        >
                                            Next
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </CardContent>
            </Card>

            {/* Add/Edit Dialog */}
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent className="min-w-5xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>
                            {selectedServiceCard ? 'Edit Service Card' : 'Add Service Card'}
                        </DialogTitle>
                        <DialogDescription>
                            {selectedServiceCard
                                ? 'Update the service card information'
                                : 'Create a new service card'}
                        </DialogDescription>
                    </DialogHeader>
                    <Form {...form}>
                        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <FormField
                                    control={form.control}
                                    name="serviceNo"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Service Number</FormLabel>
                                            <FormControl>
                                                <Input placeholder="SRV-001" {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="serviceDate"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Service Date</FormLabel>
                                            <FormControl>
                                                <Input type="date" {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="customerId"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Customer</FormLabel>
                                            <Select onValueChange={field.onChange} value={field.value}>
                                                <FormControl>
                                                    <SelectTrigger>
                                                        <SelectValue placeholder="Select customer" />
                                                    </SelectTrigger>
                                                </FormControl>
                                                <SelectContent>
                                                    {customers.map((customer: any) => (
                                                        <SelectItem key={customer.id} value={customer.id.toString()}>
                                                            {customer.name}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="locationId"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Location</FormLabel>
                                            <Select
                                                onValueChange={field.onChange}
                                                value={field.value}
                                                disabled={!selectedCustomerId}
                                            >
                                                <FormControl>
                                                    <SelectTrigger>
                                                        <SelectValue placeholder="Select location" />
                                                    </SelectTrigger>
                                                </FormControl>
                                                <SelectContent>
                                                    {locationsLoading && <SelectItem value="loading">Loading...</SelectItem>}
                                                    {!locationsLoading && locations.length === 0 && (
                                                        <SelectItem value="none">No locations available</SelectItem>
                                                    )}
                                                    {locations.map((location: any) => (
                                                        <SelectItem key={location.id} value={location.id.toString()}>
                                                            {location.displayName}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="productId"
                                    render={({ field }) => (
                                        <FormItem className="md:col-span-2">
                                            <FormLabel>Product (from invoices)</FormLabel>
                                            <Select
                                                onValueChange={field.onChange}
                                                value={field.value}
                                                disabled={!selectedCustomerId}
                                            >
                                                <FormControl>
                                                    <SelectTrigger>
                                                        <SelectValue placeholder="Select product" />
                                                    </SelectTrigger>
                                                </FormControl>
                                                <SelectContent>
                                                    {invoicesLoading && <SelectItem value="loading">Loading...</SelectItem>}
                                                    {!invoicesLoading && availableProducts.length === 0 && (
                                                        <SelectItem value="none">
                                                            {selectedLocationId
                                                                ? 'No products in invoices for this location'
                                                                : 'No products in invoices for this customer'}
                                                        </SelectItem>
                                                    )}
                                                    {availableProducts.map((product: any) => (
                                                        <SelectItem key={product.id} value={product.id.toString()}>
                                                            {product.name} {product.model ? `(${product.model})` : ''}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="manualServiceNo"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Manual Service No</FormLabel>
                                            <FormControl>
                                                <Input placeholder="Optional" {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="deviceSrlNo"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Device Serial No</FormLabel>
                                            <FormControl>
                                                <Input placeholder="Optional" {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="qty"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Quantity</FormLabel>
                                            <FormControl>
                                                <Input type="number" placeholder="1" {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="attendedBy"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Attended By</FormLabel>
                                            <FormControl>
                                                <Input placeholder="Technician name" {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="startTime"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Start Time</FormLabel>
                                            <FormControl>
                                                <Input type="time" {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="endTime"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>End Time</FormLabel>
                                            <FormControl>
                                                <Input type="time" {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="address"
                                    render={({ field }) => (
                                        <FormItem className="md:col-span-2">
                                            <FormLabel>Address</FormLabel>
                                            <FormControl>
                                                <Input placeholder="Service address" {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="contactDetails"
                                    render={({ field }) => (
                                        <FormItem className="md:col-span-2">
                                            <FormLabel>Contact Details</FormLabel>
                                            <FormControl>
                                                <Input placeholder="Contact person and phone" {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="complaintDesc"
                                    render={({ field }) => (
                                        <FormItem className="md:col-span-2">
                                            <FormLabel>Complaint Description</FormLabel>
                                            <FormControl>
                                                <Textarea
                                                    placeholder="Describe the issue..."
                                                    className="resize-none"
                                                    {...field}
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="customerRemark"
                                    render={({ field }) => (
                                        <FormItem className="md:col-span-2">
                                            <FormLabel>Customer Remark</FormLabel>
                                            <FormControl>
                                                <Textarea
                                                    placeholder="Customer notes or feedback..."
                                                    className="resize-none"
                                                    {...field}
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            </div>
                            <DialogFooter>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setIsDialogOpen(false)}
                                >
                                    Cancel
                                </Button>
                                <Button type="submit" disabled={creating || updating}>
                                    {creating || updating ? 'Saving...' : 'Save'}
                                </Button>
                            </DialogFooter>
                        </form>
                    </Form>
                </DialogContent>
            </Dialog>

            {/* Delete Confirmation Dialog */}
            <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Delete Service Card</DialogTitle>
                        <DialogDescription>
                            Are you sure you want to delete service card "{selectedServiceCard?.serviceNo}"? This action
                            cannot be undone.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setIsDeleteDialogOpen(false)}
                        >
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={confirmDelete}
                            disabled={deleting}
                        >
                            {deleting ? 'Deleting...' : 'Delete'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div >
    );
}
