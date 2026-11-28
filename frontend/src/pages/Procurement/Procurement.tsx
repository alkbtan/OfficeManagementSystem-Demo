import { useEffect, useState } from "react";
import {
  Box, Typography, Grid, Card, CardContent, Paper, Button, IconButton,
  CircularProgress, Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, MenuItem, Snackbar, Alert, Chip, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Divider,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import RefreshIcon from "@mui/icons-material/Refresh";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import DownloadIcon from "@mui/icons-material/Download";
import { useTranslation } from "react-i18next";
import { useUserPermissions } from "../../hooks/useUserPermissions";
import { procurementService } from "../../services/procurementService";
import type { ProcurementRequest } from "../../services/procurementService";

const departments = ["QA", "Office", "HR", "IT", "Diretoria", "Secretary", "Other"];
const floors = ["7th", "15th", "17th", "18th", "19th"];
const projects = ["Blizzard", "Blizz", "Hearth", "BRLEF", "Diretoria", "Valkyrie"];
const classifications = ["One-Time Payment", "Recurring Monthly Expense", "Installment Payment"];
const paymentMethods = ["PIX", "Boleto", "Mercado Livre", "Kalunga", "Account Payment"];
const priorities = ["Critical", "High", "Medium", "Low"];
const statuses = [
  "Collecting Information", "Awaiting Approval", "Approved",
  "Awaiting Payment", "Payment in Progress", "Payment Completed",
  "Awaiting Payment Receipt", "Awaiting Delivery", "Order Completed", "Disregard",
];

const defaultFormData = {
  requestNumber: "", item: "", itemId: "", requesterName: "",
  department: "QA", floor: "17th", project: "Blizzard",
  responsible: "", briefDescription: "", supplier: "", productLink: "",
  unitPrice: 0, quantity: 1, shippingCost: 0, total: 0,
  classification: "One-Time Payment", paymentMethod: "PIX",
  priority: "Medium", status: "Collecting Information",
  formDate: new Date().toISOString().split("T")[0],
  purchaseDeadline: "", approvedBy: "", approvalDate: "",
  approvalDocumentPath: "", ticketLink: "", invoiceNumber: "",
  boletoDueDate: "", paymentDate: "", boletoFilePath: "",
  paymentReceiptPath: "", expectedDeliveryDate: "", purchaseDataFilePath: "",
};

function Procurement() {
  const { t } = useTranslation();
  const { canDelete, canEdit } = useUserPermissions();
  const [requests, setRequests] = useState<ProcurementRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [openDialog, setOpenDialog] = useState(false);
  const [editingRequest, setEditingRequest] = useState<ProcurementRequest | null>(null);
  const [formData, setFormData] = useState(defaultFormData);
  const [snackbar, setSnackbar] = useState({
    open: false, message: "", severity: "success" as "success" | "error",
  });

  // File states
  const [approvalFile, setApprovalFile] = useState<File | null>(null);
  const [boletoFile, setBoletoFile] = useState<File | null>(null);
  const [paymentReceiptFile, setPaymentReceiptFile] = useState<File | null>(null);
  const [purchaseDataFile, setPurchaseDataFile] = useState<File | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const data = await procurementService.getAll();
      setRequests(data);
    } catch (error) {
      setSnackbar({ open: true, message: t("procurement.failedLoad"), severity: "error" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  useEffect(() => {
    const unitPrice = parseFloat(formData.unitPrice as any) || 0;
    const quantity = parseFloat(formData.quantity as any) || 0;
    const shipping = parseFloat(formData.shippingCost as any) || 0;
    const total = unitPrice * quantity + shipping;
    setFormData((prev) => ({ ...prev, total }));
  }, [formData.unitPrice, formData.quantity, formData.shippingCost]);

  const handleOpenDialog = (request?: ProcurementRequest) => {
    if (request) {
      setEditingRequest(request);
      setFormData({
        ...request,
        formDate: request.formDate ? request.formDate.split("T")[0] : "",
        purchaseDeadline: request.purchaseDeadline ? request.purchaseDeadline.split("T")[0] : "",
        approvalDate: request.approvalDate ? request.approvalDate.split("T")[0] : "",
        boletoDueDate: request.boletoDueDate ? request.boletoDueDate.split("T")[0] : "",
        paymentDate: request.paymentDate ? request.paymentDate.split("T")[0] : "",
        expectedDeliveryDate: request.expectedDeliveryDate ? request.expectedDeliveryDate.split("T")[0] : "",
      });
    } else {
      setEditingRequest(null);
      const randomSeq = Math.floor(100 + Math.random() * 900);
      setFormData({
        ...defaultFormData,
        requestNumber: `PR-26-${randomSeq}`,
        formDate: new Date().toISOString().split("T")[0],
      });
    }
    setApprovalFile(null);
    setBoletoFile(null);
    setPaymentReceiptFile(null);
    setPurchaseDataFile(null);
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    setEditingRequest(null);
    setApprovalFile(null);
    setBoletoFile(null);
    setPaymentReceiptFile(null);
    setPurchaseDataFile(null);
  };

  const handleSave = async () => {
    if (!formData.item.trim()) {
      setSnackbar({ open: true, message: t("procurement.itemRequired"), severity: "error" });
      return;
    }
    if (!formData.requesterName.trim()) {
      setSnackbar({ open: true, message: t("procurement.requesterRequired"), severity: "error" });
      return;
    }

    try {
      const payload = new FormData();
      if (editingRequest) payload.append("Id", String(editingRequest.id));

      // Basic info
      payload.append("RequestNumber", formData.requestNumber || "");
      payload.append("Item", formData.item);
      payload.append("ItemId", formData.itemId || "");
      payload.append("RequesterName", formData.requesterName);
      payload.append("Department", formData.department);
      payload.append("Floor", formData.floor);
      payload.append("Project", formData.project);
      payload.append("Responsible", formData.responsible || "");
      payload.append("BriefDescription", formData.briefDescription || "");

      // Purchase
      payload.append("Supplier", formData.supplier || "");
      payload.append("ProductLink", formData.productLink || "");
      payload.append("UnitPrice", String(formData.unitPrice || 0));
      payload.append("Quantity", String(formData.quantity || 0));
      payload.append("ShippingCost", String(formData.shippingCost || 0));
      payload.append("Total", String(formData.total || 0));
      payload.append("Classification", formData.classification);
      payload.append("PaymentMethod", formData.paymentMethod);

      // Control
      payload.append("Priority", formData.priority);
      payload.append("Status", formData.status);
      payload.append("FormDate", formData.formDate ? new Date(formData.formDate).toISOString() : new Date().toISOString());
      if (formData.purchaseDeadline) payload.append("PurchaseDeadline", new Date(formData.purchaseDeadline).toISOString());
      payload.append("TicketLink", formData.ticketLink || "");

      // Approval
      payload.append("ApprovedBy", formData.approvedBy || "");
      if (formData.approvalDate) payload.append("ApprovalDate", new Date(formData.approvalDate).toISOString());

      // Payment
      payload.append("InvoiceNumber", formData.invoiceNumber || "");
      if (formData.boletoDueDate) payload.append("BoletoDueDate", new Date(formData.boletoDueDate).toISOString());
      if (formData.paymentDate) payload.append("PaymentDate", new Date(formData.paymentDate).toISOString());

      // Delivery
      if (formData.expectedDeliveryDate) payload.append("ExpectedDeliveryDate", new Date(formData.expectedDeliveryDate).toISOString());

      // Keep existing file paths (if editing and no new file)
      payload.append("ApprovalDocumentPath", formData.approvalDocumentPath || "");
      payload.append("BoletoFilePath", formData.boletoFilePath || "");
      payload.append("PaymentReceiptPath", formData.paymentReceiptPath || "");
      payload.append("PurchaseDataFilePath", formData.purchaseDataFilePath || "");

      // Add new files if any
      if (approvalFile) payload.append("approvalFile", approvalFile);
      if (boletoFile) payload.append("boletoFile", boletoFile);
      if (paymentReceiptFile) payload.append("paymentReceiptFile", paymentReceiptFile);
      if (purchaseDataFile) payload.append("purchaseDataFile", purchaseDataFile);

      if (editingRequest) {
        await procurementService.update(editingRequest.id, payload);
        setSnackbar({ open: true, message: t("procurement.requestUpdated"), severity: "success" });
      } else {
        await procurementService.create(payload);
        setSnackbar({ open: true, message: t("procurement.requestCreated"), severity: "success" });
      }
      handleCloseDialog();
      loadData();
    } catch (error: any) {
      console.error("Error saving procurement request:", error);
      console.error("Response data:", error?.response?.data);
      console.error("Response status:", error?.response?.status);

      let errorMessage = "Failed to save procurement request";

      if (error?.response?.data) {
        if (typeof error.response.data === "string") {
          errorMessage = error.response.data;
        } else if (error.response.data.message) {
          errorMessage = error.response.data.message;
        } else if (error.response.data.title) {
          errorMessage = error.response.data.title;
        } else if (error.response.data.errors) {
          // ASP.NET validation errors
          const errors = error.response.data.errors;
          const firstKey = Object.keys(errors)[0];
          errorMessage = `${firstKey}: ${errors[firstKey][0]}`;
        } else if (error.response.data.detail) {
          errorMessage = error.response.data.detail;
        } else {
          errorMessage = JSON.stringify(error.response.data);
        }
      } else if (error?.message) {
        errorMessage = error.message;
      }

      setSnackbar({ open: true, message: errorMessage, severity: "error" });
    }
  };

  const handleDelete = async (id: number) => {
    if (window.confirm(t("procurement.confirmDelete"))) {
      try {
        await procurementService.delete(id);
        setSnackbar({ open: true, message: t("procurement.requestDeleted"), severity: "success" });
        loadData();
      } catch (error: any) {
        const errorMessage = error?.response?.data?.message || t("procurement.failedDelete");
        setSnackbar({ open: true, message: errorMessage, severity: "error" });
      }
    }
  };

  const handleDownload = async (id: number, fileType: string, name: string) => {
    try {
      const blob = await procurementService.download(id, fileType);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", name);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Download error:", error);
      setSnackbar({ open: true, message: "Failed to download file", severity: "error" });
    }
  };

  const totalSpend = requests.reduce((sum, item) => sum + (item.total || 0), 0);

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 3 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: "bold", color: "#1a237e" }}>
            🛒 {t("procurement.title")}
          </Typography>
          <Typography sx={{ color: "text.secondary" }}>{t("procurement.subtitle")}</Typography>
        </Box>
        <Box sx={{ display: "flex", gap: 2 }}>
          <Button variant="outlined" startIcon={<RefreshIcon />} onClick={loadData}>{t("common.refresh")}</Button>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => handleOpenDialog()}>{t("procurement.newRequest")}</Button>
        </Box>
      </Box>

      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6}>
          <Card sx={{ bgcolor: "#ffffff", border: "1px solid #e0e0e0", borderRadius: 2 }}>
            <CardContent>
              <Typography variant="body2" sx={{ color: "text.secondary", fontWeight: "bold" }}>{t("procurement.totalRequests")}</Typography>
              <Typography variant="h4" sx={{ fontWeight: "bold", mt: 1, color: "#1a237e" }}>{requests.length}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6}>
          <Card sx={{ bgcolor: "#ffffff", border: "1px solid #e0e0e0", borderRadius: 2 }}>
            <CardContent>
              <Typography variant="body2" sx={{ color: "text.secondary", fontWeight: "bold" }}>{t("procurement.totalAmount")}</Typography>
              <Typography variant="h4" sx={{ fontWeight: "bold", mt: 1, color: "#2e7d32" }}>R$ {totalSpend.toFixed(2)}</Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Paper sx={{ borderRadius: 2, overflow: "hidden", border: "1px solid #e0e0e0" }}>
        <TableContainer>
          <Table>
            <TableHead sx={{ bgcolor: "#f5f5f5" }}>
              <TableRow>
                <TableCell sx={{ fontWeight: "bold" }}>{t("procurement.requestNumber")}</TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>{t("procurement.item")}</TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>{t("procurement.requesterName")}</TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>{t("procurement.department")}</TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>{t("procurement.floor")}</TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>{t("procurement.total")}</TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>{t("procurement.status")}</TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>{t("procurement.priority")}</TableCell>
                <TableCell sx={{ fontWeight: "bold" }} align="center">{t("common.actions")}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {requests.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} align="center" sx={{ py: 3, color: "text.secondary" }}>{t("procurement.noRequests")}</TableCell>
                </TableRow>
              ) : (
                requests.map((req) => (
                  <TableRow key={req.id} hover>
                    <TableCell sx={{ fontWeight: "bold" }}>{req.requestNumber}</TableCell>
                    <TableCell>{req.item}</TableCell>
                    <TableCell>{req.requesterName}</TableCell>
                    <TableCell>{req.department}</TableCell>
                    <TableCell>{req.floor}</TableCell>
                    <TableCell sx={{ fontWeight: "bold", color: "#1a237e" }}>R$ {req.total?.toFixed(2)}</TableCell>
                    <TableCell><Chip label={req.status} size="small" color="primary" variant="outlined" /></TableCell>
                    <TableCell>
                      <Chip label={req.priority} size="small" color={req.priority === "Critical" ? "error" : req.priority === "High" ? "warning" : "default"} />
                    </TableCell>
                    <TableCell align="center">
                      {canEdit(req.createdBy) && (
                        <IconButton size="small" color="primary" onClick={() => handleOpenDialog(req)}>
                          <EditIcon fontSize="small" />
                        </IconButton>
                      )}
                      {canDelete(req.createdBy) && (
                        <IconButton size="small" color="error" onClick={() => handleDelete(req.id)}>
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="md" fullWidth>
        <DialogTitle sx={{ bgcolor: "#1a237e", color: "white", fontWeight: "bold" }}>
          {editingRequest ? t("procurement.editRequest") : t("procurement.newRequest")}
        </DialogTitle>
        <DialogContent sx={{ mt: 2 }}>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 3, mt: 1 }}>

            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: "bold", color: "#1a237e", mb: 1.5 }}>{t("procurement.section1")}</Typography>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}><TextField label={t("procurement.requestNumber")} fullWidth disabled value={formData.requestNumber} helperText={t("procurement.requestNumberHelper")} /></Grid>
                <Grid item xs={12} sm={6}><TextField label={`${t("procurement.item")} *`} fullWidth required value={formData.item} onChange={(e) => setFormData({ ...formData, item: e.target.value })} /></Grid>
                <Grid item xs={12} sm={6}><TextField label={t("procurement.itemId")} fullWidth value={formData.itemId} onChange={(e) => setFormData({ ...formData, itemId: e.target.value })} /></Grid>
                <Grid item xs={12} sm={6}><TextField label={`${t("procurement.requesterName")} *`} fullWidth required value={formData.requesterName} onChange={(e) => setFormData({ ...formData, requesterName: e.target.value })} /></Grid>
                <Grid item xs={12} sm={4}>
                  <TextField select label={t("procurement.department")} fullWidth value={formData.department} onChange={(e) => setFormData({ ...formData, department: e.target.value })}>
                    {departments.map((dept) => (<MenuItem key={dept} value={dept}>{dept}</MenuItem>))}
                  </TextField>
                </Grid>
                <Grid item xs={12} sm={4}>
                  <TextField select label={t("procurement.floor")} fullWidth value={formData.floor} onChange={(e) => setFormData({ ...formData, floor: e.target.value })}>
                    {floors.map((fl) => (<MenuItem key={fl} value={fl}>{fl}</MenuItem>))}
                  </TextField>
                </Grid>
                <Grid item xs={12} sm={4}>
                  <TextField select label={t("procurement.project")} fullWidth value={formData.project} onChange={(e) => setFormData({ ...formData, project: e.target.value })}>
                    {projects.map((proj) => (<MenuItem key={proj} value={proj}>{proj}</MenuItem>))}
                  </TextField>
                </Grid>
                <Grid item xs={12} sm={6}><TextField label={t("procurement.responsible")} fullWidth placeholder={t("procurement.responsiblePlaceholder")} value={formData.responsible} onChange={(e) => setFormData({ ...formData, responsible: e.target.value })} /></Grid>
                <Grid item xs={12} sm={6}><TextField label={t("procurement.briefDescription")} fullWidth value={formData.briefDescription} onChange={(e) => setFormData({ ...formData, briefDescription: e.target.value })} /></Grid>
              </Grid>
            </Box>

            <Divider />

            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: "bold", color: "#1a237e", mb: 1.5 }}>{t("procurement.section2")}</Typography>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}><TextField label={t("procurement.supplier")} fullWidth value={formData.supplier} onChange={(e) => setFormData({ ...formData, supplier: e.target.value })} /></Grid>
                <Grid item xs={12} sm={6}><TextField label={t("procurement.productLink")} fullWidth value={formData.productLink} onChange={(e) => setFormData({ ...formData, productLink: e.target.value })} /></Grid>
                <Grid item xs={12} sm={3}><TextField label={t("procurement.unitPrice")} type="number" fullWidth value={formData.unitPrice} onChange={(e) => setFormData({ ...formData, unitPrice: Number(e.target.value) })} /></Grid>
                <Grid item xs={12} sm={3}><TextField label={t("procurement.quantity")} type="number" fullWidth value={formData.quantity} onChange={(e) => setFormData({ ...formData, quantity: Number(e.target.value) })} /></Grid>
                <Grid item xs={12} sm={3}><TextField label={t("procurement.shippingCost")} type="number" fullWidth value={formData.shippingCost} onChange={(e) => setFormData({ ...formData, shippingCost: Number(e.target.value) })} /></Grid>
                <Grid item xs={12} sm={3}><TextField label={t("procurement.total")} fullWidth disabled value={`R$ ${formData.total.toFixed(2)}`} helperText={t("procurement.totalHelper")} /></Grid>
                <Grid item xs={12} sm={6}>
                  <TextField select label={t("procurement.classification")} fullWidth value={formData.classification} onChange={(e) => setFormData({ ...formData, classification: e.target.value })}>
                    {classifications.map((cl) => (<MenuItem key={cl} value={cl}>{cl}</MenuItem>))}
                  </TextField>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField select label={t("procurement.paymentMethod")} fullWidth value={formData.paymentMethod} onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value })}>
                    {paymentMethods.map((pm) => (<MenuItem key={pm} value={pm}>{pm}</MenuItem>))}
                  </TextField>
                </Grid>
              </Grid>
            </Box>

            <Divider />

            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: "bold", color: "#1a237e", mb: 1.5 }}>{t("procurement.section3")}</Typography>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={4}>
                  <TextField select label={t("procurement.priority")} fullWidth value={formData.priority} onChange={(e) => setFormData({ ...formData, priority: e.target.value })}>
                    {priorities.map((pr) => (<MenuItem key={pr} value={pr}>{pr}</MenuItem>))}
                  </TextField>
                </Grid>
                <Grid item xs={12} sm={4}>
                  <TextField select label={t("procurement.status")} fullWidth value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value })}>
                    {statuses.map((st) => (<MenuItem key={st} value={st}>{st}</MenuItem>))}
                  </TextField>
                </Grid>
                <Grid item xs={12} sm={4}><TextField label={t("procurement.formDate")} type="date" fullWidth value={formData.formDate} onChange={(e) => setFormData({ ...formData, formDate: e.target.value })} InputLabelProps={{ shrink: true }} /></Grid>
                <Grid item xs={12} sm={6}><TextField label={t("procurement.purchaseDeadline")} type="date" fullWidth value={formData.purchaseDeadline} onChange={(e) => setFormData({ ...formData, purchaseDeadline: e.target.value })} InputLabelProps={{ shrink: true }} /></Grid>
                <Grid item xs={12} sm={6}><TextField label={t("procurement.ticketLink")} fullWidth placeholder={t("procurement.ticketLinkPlaceholder")} value={formData.ticketLink} onChange={(e) => setFormData({ ...formData, ticketLink: e.target.value })} /></Grid>
              </Grid>
            </Box>

            <Divider />

            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: "bold", color: "#1a237e", mb: 1.5 }}>{t("procurement.section4")}</Typography>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={4}><TextField label={t("procurement.approvedBy")} fullWidth value={formData.approvedBy} onChange={(e) => setFormData({ ...formData, approvedBy: e.target.value })} /></Grid>
                <Grid item xs={12} sm={4}><TextField label={t("procurement.approvalDate")} type="date" fullWidth value={formData.approvalDate} onChange={(e) => setFormData({ ...formData, approvalDate: e.target.value })} InputLabelProps={{ shrink: true }} /></Grid>
                <Grid item xs={12} sm={4}>
                  <Button variant="outlined" component="label" startIcon={<CloudUploadIcon />} fullWidth sx={{ py: 1.5 }}>
                    {approvalFile ? approvalFile.name : t("procurement.approvalDocument")}
                    <input type="file" hidden accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={(e) => { if (e.target.files?.[0]) setApprovalFile(e.target.files[0]); }} />
                  </Button>
                  {editingRequest?.approvalDocumentPath && !approvalFile && (
                    <Typography variant="caption" sx={{ color: "info.main", display: "block", mt: 0.5, cursor: "pointer" }}
                      onClick={() => handleDownload(editingRequest.id, "approval", "approval.pdf")}>
                      📎 Download current
                    </Typography>
                  )}
                </Grid>
              </Grid>
            </Box>

            <Divider />

            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: "bold", color: "#1a237e", mb: 1.5 }}>{t("procurement.section5")}</Typography>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={4}><TextField label={t("procurement.invoiceNumber")} fullWidth value={formData.invoiceNumber} onChange={(e) => setFormData({ ...formData, invoiceNumber: e.target.value })} /></Grid>
                <Grid item xs={12} sm={4}><TextField label={t("procurement.boletoDueDate")} type="date" fullWidth value={formData.boletoDueDate} onChange={(e) => setFormData({ ...formData, boletoDueDate: e.target.value })} InputLabelProps={{ shrink: true }} /></Grid>
                <Grid item xs={12} sm={4}><TextField label={t("procurement.paymentDate")} type="date" fullWidth value={formData.paymentDate} onChange={(e) => setFormData({ ...formData, paymentDate: e.target.value })} InputLabelProps={{ shrink: true }} /></Grid>
                <Grid item xs={12} sm={6}>
                  <Button variant="outlined" component="label" startIcon={<CloudUploadIcon />} fullWidth sx={{ py: 1.5 }}>
                    {boletoFile ? boletoFile.name : t("procurement.boletoFile")}
                    <input type="file" hidden accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={(e) => { if (e.target.files?.[0]) setBoletoFile(e.target.files[0]); }} />
                  </Button>
                  {editingRequest?.boletoFilePath && !boletoFile && (
                    <Typography variant="caption" sx={{ color: "info.main", display: "block", mt: 0.5, cursor: "pointer" }}
                      onClick={() => handleDownload(editingRequest.id, "boleto", "boleto.pdf")}>
                      📎 Download current
                    </Typography>
                  )}
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Button variant="outlined" component="label" startIcon={<CloudUploadIcon />} fullWidth sx={{ py: 1.5 }}>
                    {paymentReceiptFile ? paymentReceiptFile.name : t("procurement.paymentReceipt")}
                    <input type="file" hidden accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={(e) => { if (e.target.files?.[0]) setPaymentReceiptFile(e.target.files[0]); }} />
                  </Button>
                  {editingRequest?.paymentReceiptPath && !paymentReceiptFile && (
                    <Typography variant="caption" sx={{ color: "info.main", display: "block", mt: 0.5, cursor: "pointer" }}
                      onClick={() => handleDownload(editingRequest.id, "receipt", "receipt.pdf")}>
                      📎 Download current
                    </Typography>
                  )}
                </Grid>
              </Grid>
            </Box>

            <Divider />

            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: "bold", color: "#1a237e", mb: 1.5 }}>{t("procurement.section6")}</Typography>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}><TextField label={t("procurement.expectedDeliveryDate")} type="date" fullWidth value={formData.expectedDeliveryDate} onChange={(e) => setFormData({ ...formData, expectedDeliveryDate: e.target.value })} InputLabelProps={{ shrink: true }} /></Grid>
                <Grid item xs={12} sm={6}>
                  <Button variant="outlined" component="label" startIcon={<CloudUploadIcon />} fullWidth sx={{ py: 1.5 }}>
                    {purchaseDataFile ? purchaseDataFile.name : t("procurement.purchaseDataFile")}
                    <input type="file" hidden accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={(e) => { if (e.target.files?.[0]) setPurchaseDataFile(e.target.files[0]); }} />
                  </Button>
                  {editingRequest?.purchaseDataFilePath && !purchaseDataFile && (
                    <Typography variant="caption" sx={{ color: "info.main", display: "block", mt: 0.5, cursor: "pointer" }}
                      onClick={() => handleDownload(editingRequest.id, "purchaseData", "purchase-data.pdf")}>
                      📎 Download current
                    </Typography>
                  )}
                </Grid>
              </Grid>
            </Box>

          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2.5, gap: 1 }}>
          <Button onClick={handleCloseDialog} variant="outlined" color="inherit">{t("common.cancel")}</Button>
          <Button variant="contained" onClick={handleSave} sx={{ bgcolor: "#1a237e" }}>
            {editingRequest ? t("procurement.updateRequest") : t("procurement.createRequest")}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={snackbar.open} autoHideDuration={3000} onClose={() => setSnackbar({ ...snackbar, open: false })} anchorOrigin={{ vertical: "bottom", horizontal: "right" }}>
        <Alert severity={snackbar.severity} onClose={() => setSnackbar({ ...snackbar, open: false })}>{snackbar.message}</Alert>
      </Snackbar>
    </Box>
  );
}

export default Procurement;
