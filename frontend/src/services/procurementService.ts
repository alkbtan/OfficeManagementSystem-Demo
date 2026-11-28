import api from "../api/axios";

export interface ProcurementRequest {
  id: number;
  requestNumber: string;
  item: string;
  itemId: string;
  requesterName: string;
  department: string;
  floor: string;
  project: string;
  responsible: string;
  briefDescription: string;
  supplier: string;
  productLink: string;
  unitPrice: number;
  quantity: number;
  shippingCost: number;
  total: number;
  classification: string;
  paymentMethod: string;
  priority: string;
  status: string;
  formDate: string;
  purchaseDeadline: string | null;
  approvedBy: string;
  approvalDate: string | null;
  approvalDocumentPath: string;
  ticketLink: string;
  invoiceNumber: string;
  boletoDueDate: string | null;
  paymentDate: string | null;
  boletoFilePath: string;
  paymentReceiptPath: string;
  expectedDeliveryDate: string | null;
  purchaseDataFilePath: string;
  createdBy?: string;
  createdAt: string;
}

export const procurementService = {
  // Fetch all procurement requests
  getAll: async (): Promise<ProcurementRequest[]> => {
    const response = await api.get("/Procurement");
    return response.data;
  },

  // Fetch single procurement request by ID
  getById: async (id: number): Promise<ProcurementRequest> => {
    const response = await api.get(`/Procurement/${id}`);
    return response.data;
  },

  // Create new procurement request using FormData (let browser set multipart boundary)
  create: async (data: FormData): Promise<ProcurementRequest> => {
    const response = await api.post("/Procurement", data);
    return response.data;
  },

  // Update existing procurement request using FormData
  update: async (id: number, data: FormData): Promise<ProcurementRequest> => {
    const response = await api.put(`/Procurement/${id}`, data);
    return response.data;
  },

  // Delete procurement request
  delete: async (id: number): Promise<void> => {
    await api.delete(`/Procurement/${id}`);
  },

  // Fetch procurement summary statistics
  getStats: async (): Promise<{
    total: number;
    pending: number;
    approved: number;
    completed: number;
    totalAmount: number;
  }> => {
    const response = await api.get("/Procurement/stats");
    return response.data;
  },

  // Download attached file by type
  download: async (id: number, fileType: string): Promise<Blob> => {
    const response = await api.get(
      `/Procurement/download/${id}/${fileType}`,
      { responseType: "blob" }
    );
    return response.data;
  },
};

export const getAllProcurementRequests = procurementService.getAll;
