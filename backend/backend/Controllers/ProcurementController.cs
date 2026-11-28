using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using OfficeManagementAPI.Data;
using OfficeManagementAPI.Models;
using System.Security.Claims;

namespace OfficeManagementAPI.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class ProcurementController : ControllerBase
{
    private readonly ApplicationDbContext _context;
    private readonly IWebHostEnvironment _environment;

    public ProcurementController(ApplicationDbContext context, IWebHostEnvironment environment)
    {
        _context = context;
        _environment = environment;
    }

    private string CurrentUsername => User.FindFirst(ClaimTypes.Name)?.Value ?? string.Empty;
    private string CurrentRole => User.FindFirst(ClaimTypes.Role)?.Value ?? string.Empty;
    private bool CanDeleteAny => CurrentRole == "Admin" || CurrentRole == "Manager";

    // GET: api/Procurement
    [HttpGet]
    public async Task<ActionResult<IEnumerable<ProcurementRequest>>> GetAll()
    {
        return await _context.ProcurementRequests
            .OrderByDescending(p => p.CreatedAt)
            .ToListAsync();
    }

    // GET: api/Procurement/{id}
    [HttpGet("{id}")]
    public async Task<ActionResult<ProcurementRequest>> GetById(int id)
    {
        var request = await _context.ProcurementRequests.FindAsync(id);
        if (request == null)
            return NotFound(new { message = "Procurement request not found" });
        return request;
    }

    // POST: api/Procurement
    [HttpPost]
    [RequestSizeLimit(50 * 1024 * 1024)]
    public async Task<ActionResult<ProcurementRequest>> Create(
        [FromForm] ProcurementRequest request,
        IFormFile? approvalFile,
        IFormFile? boletoFile,
        IFormFile? paymentReceiptFile,
        IFormFile? purchaseDataFile)
    {
        if (string.IsNullOrWhiteSpace(request.Item))
            return BadRequest(new { message = "Item is required" });

        if (string.IsNullOrWhiteSpace(request.RequesterName))
            return BadRequest(new { message = "Requester Name is required" });

        if (string.IsNullOrWhiteSpace(request.Department))
            request.Department = "QA";

        if (string.IsNullOrWhiteSpace(request.RequestNumber))
        {
            var year = DateTime.UtcNow.Year.ToString().Substring(2);
            var count = await _context.ProcurementRequests.CountAsync() + 1;
            request.RequestNumber = $"PR-{year}-{count:D3}";
        }

        // Normalize string fields
        request.ItemId = request.ItemId ?? string.Empty;
        request.Floor = request.Floor ?? string.Empty;
        request.Project = request.Project ?? string.Empty;
        request.Responsible = request.Responsible ?? string.Empty;
        request.BriefDescription = request.BriefDescription ?? string.Empty;
        request.Supplier = request.Supplier ?? string.Empty;
        request.ProductLink = request.ProductLink ?? string.Empty;
        request.Classification = string.IsNullOrWhiteSpace(request.Classification) ? "One-Time Payment" : request.Classification;
        request.PaymentMethod = string.IsNullOrWhiteSpace(request.PaymentMethod) ? "PIX" : request.PaymentMethod;
        request.Priority = string.IsNullOrWhiteSpace(request.Priority) ? "Medium" : request.Priority;
        request.Status = string.IsNullOrWhiteSpace(request.Status) ? "Collecting Information" : request.Status;
        request.ApprovedBy = request.ApprovedBy ?? string.Empty;
        request.TicketLink = request.TicketLink ?? string.Empty;
        request.InvoiceNumber = request.InvoiceNumber ?? string.Empty;

        // Calculate total amount
        request.Total = (request.UnitPrice * request.Quantity) + request.ShippingCost;

        // Ensure UTC dates for PostgreSQL
        request.FormDate = request.FormDate == default ? DateTime.UtcNow : EnsureUtc(request.FormDate);
        request.PurchaseDeadline = EnsureUtcNullable(request.PurchaseDeadline);
        request.ApprovalDate = EnsureUtcNullable(request.ApprovalDate);
        request.BoletoDueDate = EnsureUtcNullable(request.BoletoDueDate);
        request.PaymentDate = EnsureUtcNullable(request.PaymentDate);
        request.ExpectedDeliveryDate = EnsureUtcNullable(request.ExpectedDeliveryDate);

        // Process optional file uploads
        if (approvalFile != null && approvalFile.Length > 0)
        {
            var result = await SaveFileAsync(approvalFile);
            if (!result.Success) return BadRequest(new { message = result.ErrorMessage });
            request.ApprovalDocumentPath = result.FilePath!;
        }

        if (boletoFile != null && boletoFile.Length > 0)
        {
            var result = await SaveFileAsync(boletoFile);
            if (!result.Success) return BadRequest(new { message = result.ErrorMessage });
            request.BoletoFilePath = result.FilePath!;
        }

        if (paymentReceiptFile != null && paymentReceiptFile.Length > 0)
        {
            var result = await SaveFileAsync(paymentReceiptFile);
            if (!result.Success) return BadRequest(new { message = result.ErrorMessage });
            request.PaymentReceiptPath = result.FilePath!;
        }

        if (purchaseDataFile != null && purchaseDataFile.Length > 0)
        {
            var result = await SaveFileAsync(purchaseDataFile);
            if (!result.Success) return BadRequest(new { message = result.ErrorMessage });
            request.PurchaseDataFilePath = result.FilePath!;
        }

        request.CreatedBy = CurrentUsername;
        request.CreatedAt = DateTime.UtcNow;

        _context.ProcurementRequests.Add(request);
        await _context.SaveChangesAsync();

        return Ok(request);
    }

    // PUT: api/Procurement/{id}
    [HttpPut("{id}")]
    [RequestSizeLimit(50 * 1024 * 1024)]
    public async Task<IActionResult> Update(
        int id,
        [FromForm] ProcurementRequest request,
        IFormFile? approvalFile,
        IFormFile? boletoFile,
        IFormFile? paymentReceiptFile,
        IFormFile? purchaseDataFile)
    {
        var existingRequest = await _context.ProcurementRequests.FindAsync(id);
        if (existingRequest == null)
            return NotFound(new { message = "Procurement request not found" });

        if (!CanDeleteAny && existingRequest.CreatedBy != CurrentUsername)
            return Forbid();

        if (string.IsNullOrWhiteSpace(request.Item))
            return BadRequest(new { message = "Item is required" });

        if (string.IsNullOrWhiteSpace(request.RequesterName))
            return BadRequest(new { message = "Requester Name is required" });

        // Update basic information
        if (!string.IsNullOrWhiteSpace(request.RequestNumber))
            existingRequest.RequestNumber = request.RequestNumber;

        existingRequest.Item = request.Item;
        existingRequest.ItemId = request.ItemId ?? string.Empty;
        existingRequest.RequesterName = request.RequesterName;
        existingRequest.Department = string.IsNullOrWhiteSpace(request.Department) ? existingRequest.Department : request.Department;
        existingRequest.Floor = request.Floor ?? string.Empty;
        existingRequest.Project = request.Project ?? string.Empty;
        existingRequest.Responsible = request.Responsible ?? string.Empty;
        existingRequest.BriefDescription = request.BriefDescription ?? string.Empty;

        // Update purchase details
        existingRequest.Supplier = request.Supplier ?? string.Empty;
        existingRequest.ProductLink = request.ProductLink ?? string.Empty;
        existingRequest.UnitPrice = request.UnitPrice;
        existingRequest.Quantity = request.Quantity;
        existingRequest.ShippingCost = request.ShippingCost;
        existingRequest.Total = (request.UnitPrice * request.Quantity) + request.ShippingCost;
        existingRequest.Classification = request.Classification ?? "One-Time Payment";
        existingRequest.PaymentMethod = request.PaymentMethod ?? "PIX";

        // Update control and dates
        existingRequest.Priority = request.Priority ?? "Medium";
        existingRequest.Status = request.Status ?? "Collecting Information";
        existingRequest.FormDate = request.FormDate == default ? existingRequest.FormDate : EnsureUtc(request.FormDate);
        existingRequest.PurchaseDeadline = EnsureUtcNullable(request.PurchaseDeadline);
        existingRequest.TicketLink = request.TicketLink ?? string.Empty;

        // Update approval and payment
        existingRequest.ApprovedBy = request.ApprovedBy ?? string.Empty;
        existingRequest.ApprovalDate = EnsureUtcNullable(request.ApprovalDate);
        existingRequest.InvoiceNumber = request.InvoiceNumber ?? string.Empty;
        existingRequest.BoletoDueDate = EnsureUtcNullable(request.BoletoDueDate);
        existingRequest.PaymentDate = EnsureUtcNullable(request.PaymentDate);
        existingRequest.ExpectedDeliveryDate = EnsureUtcNullable(request.ExpectedDeliveryDate);

        // Replace attached files only when new ones are uploaded
        if (approvalFile != null && approvalFile.Length > 0)
        {
            DeletePhysicalFile(existingRequest.ApprovalDocumentPath);
            var result = await SaveFileAsync(approvalFile);
            if (!result.Success) return BadRequest(new { message = result.ErrorMessage });
            existingRequest.ApprovalDocumentPath = result.FilePath!;
        }

        if (boletoFile != null && boletoFile.Length > 0)
        {
            DeletePhysicalFile(existingRequest.BoletoFilePath);
            var result = await SaveFileAsync(boletoFile);
            if (!result.Success) return BadRequest(new { message = result.ErrorMessage });
            existingRequest.BoletoFilePath = result.FilePath!;
        }

        if (paymentReceiptFile != null && paymentReceiptFile.Length > 0)
        {
            DeletePhysicalFile(existingRequest.PaymentReceiptPath);
            var result = await SaveFileAsync(paymentReceiptFile);
            if (!result.Success) return BadRequest(new { message = result.ErrorMessage });
            existingRequest.PaymentReceiptPath = result.FilePath!;
        }

        if (purchaseDataFile != null && purchaseDataFile.Length > 0)
        {
            DeletePhysicalFile(existingRequest.PurchaseDataFilePath);
            var result = await SaveFileAsync(purchaseDataFile);
            if (!result.Success) return BadRequest(new { message = result.ErrorMessage });
            existingRequest.PurchaseDataFilePath = result.FilePath!;
        }

        await _context.SaveChangesAsync();
        return Ok(existingRequest);
    }

    // DELETE: api/Procurement/{id}
    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        var request = await _context.ProcurementRequests.FindAsync(id);
        if (request == null)
            return NotFound(new { message = "Procurement request not found" });

        if (!CanDeleteAny && request.CreatedBy != CurrentUsername)
            return Forbid();

        DeletePhysicalFile(request.ApprovalDocumentPath);
        DeletePhysicalFile(request.BoletoFilePath);
        DeletePhysicalFile(request.PaymentReceiptPath);
        DeletePhysicalFile(request.PurchaseDataFilePath);

        _context.ProcurementRequests.Remove(request);
        await _context.SaveChangesAsync();
        return NoContent();
    }

    // GET: api/Procurement/status/{status}
    [HttpGet("status/{status}")]
    public async Task<ActionResult<IEnumerable<ProcurementRequest>>> GetByStatus(string status)
    {
        return await _context.ProcurementRequests
            .Where(p => p.Status == status)
            .OrderByDescending(p => p.CreatedAt)
            .ToListAsync();
    }

    // GET: api/Procurement/stats
    [HttpGet("stats")]
    public async Task<ActionResult<object>> GetStats()
    {
        var total = await _context.ProcurementRequests.CountAsync();
        var pending = await _context.ProcurementRequests.CountAsync(p => p.Status == "Awaiting Approval");
        var approved = await _context.ProcurementRequests.CountAsync(p => p.Status == "Approved");
        var completed = await _context.ProcurementRequests.CountAsync(p => p.Status == "Order Completed");
        var totalAmount = await _context.ProcurementRequests.SumAsync(p => p.Total);

        return Ok(new { total, pending, approved, completed, totalAmount });
    }

    // GET: api/Procurement/download/{id}/{fileType}
    [HttpGet("download/{id}/{fileType}")]
    public async Task<IActionResult> Download(int id, string fileType)
    {
        var request = await _context.ProcurementRequests.FindAsync(id);
        if (request == null)
            return NotFound(new { message = "Procurement request not found" });

        string? relativePath = fileType switch
        {
            "approval" => request.ApprovalDocumentPath,
            "boleto" => request.BoletoFilePath,
            "receipt" => request.PaymentReceiptPath,
            "purchaseData" => request.PurchaseDataFilePath,
            _ => null
        };

        if (string.IsNullOrWhiteSpace(relativePath))
            return NotFound(new { message = "File not attached" });

        var fullPath = GetPhysicalFilePath(relativePath);
        if (string.IsNullOrWhiteSpace(fullPath) || !System.IO.File.Exists(fullPath))
            return NotFound(new { message = "File not found on server" });

        var contentType = GetContentType(fullPath);
        var fileName = Path.GetFileName(fullPath);

        return PhysicalFile(fullPath, contentType, fileName);
    }

    private async Task<FileUploadResult> SaveFileAsync(IFormFile file)
    {
        var allowedExtensions = new[] { ".pdf", ".xls", ".xlsx", ".doc", ".docx", ".png", ".jpg", ".jpeg" };
        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();

        if (!allowedExtensions.Contains(extension))
            return new FileUploadResult { Success = false, ErrorMessage = "File type not allowed." };

        const long maxFileSize = 50 * 1024 * 1024;
        if (file.Length > maxFileSize)
            return new FileUploadResult { Success = false, ErrorMessage = "File size cannot exceed 50 MB." };

        var webRoot = _environment.WebRootPath;
        if (string.IsNullOrWhiteSpace(webRoot))
            webRoot = Path.Combine(_environment.ContentRootPath, "wwwroot");

        var uploadsFolder = Path.Combine(webRoot, "uploads", "procurement");
        Directory.CreateDirectory(uploadsFolder);

        var uniqueFileName = $"{Guid.NewGuid()}{extension}";
        var fullFilePath = Path.Combine(uploadsFolder, uniqueFileName);

        await using var stream = new FileStream(fullFilePath, FileMode.Create);
        await file.CopyToAsync(stream);

        return new FileUploadResult
        {
            Success = true,
            FilePath = $"/uploads/procurement/{uniqueFileName}"
        };
    }

    private void DeletePhysicalFile(string? relativePath)
    {
        if (string.IsNullOrWhiteSpace(relativePath))
            return;

        var fullPath = GetPhysicalFilePath(relativePath);

        if (!string.IsNullOrWhiteSpace(fullPath) && System.IO.File.Exists(fullPath))
        {
            try { System.IO.File.Delete(fullPath); }
            catch { /* Ignore file deletion errors */ }
        }
    }

    private string? GetPhysicalFilePath(string relativePath)
    {
        if (string.IsNullOrWhiteSpace(relativePath))
            return null;

        var webRoot = _environment.WebRootPath;
        if (string.IsNullOrWhiteSpace(webRoot))
            webRoot = Path.Combine(_environment.ContentRootPath, "wwwroot");

        var cleanPath = relativePath.TrimStart('/').Replace('/', Path.DirectorySeparatorChar);
        return Path.Combine(webRoot, cleanPath);
    }

    private static string GetContentType(string filePath)
    {
        var extension = Path.GetExtension(filePath).ToLowerInvariant();

        return extension switch
        {
            ".pdf" => "application/pdf",
            ".doc" => "application/msword",
            ".docx" => "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            ".xls" => "application/vnd.ms-excel",
            ".xlsx" => "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            ".png" => "image/png",
            ".jpg" => "image/jpeg",
            ".jpeg" => "image/jpeg",
            _ => "application/octet-stream"
        };
    }

    private static DateTime EnsureUtc(DateTime value)
    {
        if (value.Kind == DateTimeKind.Utc) return value;
        return DateTime.SpecifyKind(value, DateTimeKind.Utc);
    }

    private static DateTime? EnsureUtcNullable(DateTime? value)
    {
        if (!value.HasValue) return null;
        return EnsureUtc(value.Value);
    }

    private class FileUploadResult
    {
        public bool Success { get; set; }
        public string? FilePath { get; set; }
        public string? ErrorMessage { get; set; }
    }
}
