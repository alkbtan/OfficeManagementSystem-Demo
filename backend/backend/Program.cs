using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using OfficeManagementAPI.Data;
using OfficeManagementAPI.Models;
using System.Text;

var builder = WebApplication.CreateBuilder(args);

// Disable file watching to avoid Linux inotify limits in containers
builder.Host.UseContentRoot(Directory.GetCurrentDirectory());
builder.WebHost.UseSetting("UsePollingFileWatcher", "true");

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAll", policy =>
    {
        policy.AllowAnyOrigin().AllowAnyMethod().AllowAnyHeader();
    });
});

builder.Services.AddDbContext<ApplicationDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection")));

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = "OfficeManagementAPI",
            ValidAudience = "OfficeManagementAPI",
            IssuerSigningKey = new SymmetricSecurityKey(
                Encoding.UTF8.GetBytes("YourSuperSecretKeyHere1234567890!@#$%"))
        };
    });

builder.Services.AddAuthorization();
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo { Title = "OfficeManagementAPI", Version = "v1" });
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Description = "JWT Authorization header using the Bearer scheme.",
        Name = "Authorization",
        In = ParameterLocation.Header,
        Type = SecuritySchemeType.ApiKey,
        Scheme = "Bearer"
    });
    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" }
            },
            Array.Empty<string>()
        }
    });
});

var app = builder.Build();

app.UseSwagger();
app.UseSwaggerUI();
app.UseCors("AllowAll");
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

// Apply migrations and seed initial demo data on startup
using (var scope = app.Services.CreateScope())
{
    var context = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
    context.Database.Migrate();

    const string defaultAuthor = "kinoura.youssef";

    if (!context.Users.Any())
    {
        context.Users.AddRange(
            new User { Username = "kinoura.youssef", Name = "Kinoura Youssef", Email = "kinour.youssef@testflyqa.com", Password = BCrypt.Net.BCrypt.HashPassword("P@ssw0rd@1234"), Role = "Admin", Status = "Active", CreatedAt = DateTime.UtcNow },
            new User { Username = "admin", Name = "System Admin", Email = "admin@example.com", Password = BCrypt.Net.BCrypt.HashPassword("P@ssw0rd@Admin"), Role = "Admin", Status = "Active", CreatedAt = DateTime.UtcNow }
        );
        context.SaveChanges();
    }

    // Upgrade legacy default passwords if still unchanged
    var kinouraUser = context.Users.FirstOrDefault(u => u.Username == "kinoura.youssef");
    if (kinouraUser != null && BCrypt.Net.BCrypt.Verify("123456", kinouraUser.Password))
    {
        kinouraUser.Password = BCrypt.Net.BCrypt.HashPassword("P@ssw0rd@1234");
        context.SaveChanges();
    }
    var adminUser = context.Users.FirstOrDefault(u => u.Username == "admin");
    if (adminUser != null && BCrypt.Net.BCrypt.Verify("admin123", adminUser.Password))
    {
        adminUser.Password = BCrypt.Net.BCrypt.HashPassword("P@ssw0rd@Admin");
        context.SaveChanges();
    }

    if (!context.Employees.Any())
    {
        context.Employees.AddRange(
            new Employee { FirstName = "Kinoura", LastName = "Youssef", Email = "kinour.youssef@testflyqa.com", Department = "Office", Location = "17th", Status = "Active", CreatedBy = defaultAuthor, CreatedAt = DateTime.UtcNow },
            new Employee { FirstName = "Lucas", LastName = "Silva", Email = "lucas.silva@testflyqa.com", Department = "QA", Location = "18th", Status = "Active", CreatedBy = defaultAuthor, CreatedAt = DateTime.UtcNow },
            new Employee { FirstName = "Mariana", LastName = "Costa", Email = "mariana.costa@testflyqa.com", Department = "IT", Location = "19th", Status = "Active", CreatedBy = defaultAuthor, CreatedAt = DateTime.UtcNow }
        );
        context.SaveChanges();
    }

    if (!context.ProcurementRequests.Any())
    {
        context.ProcurementRequests.AddRange(
            new ProcurementRequest { RequestNumber = "PR-26-001", Item = "Ergonomic Office Chairs", ItemId = "EQ-CH-01", RequesterName = "Kinoura Youssef", Department = "Office", Floor = "17th", Project = "Blizzard", Responsible = "Kinoura Youssef", BriefDescription = "Replacement chairs for QA workstations", Supplier = "Kalunga", UnitPrice = 850.00m, Quantity = 4, ShippingCost = 120.00m, Total = 3520.00m, Classification = "One-Time Payment", PaymentMethod = "Boleto", Priority = "High", Status = "Approved", FormDate = DateTime.UtcNow.AddDays(-5), ApprovedBy = "Diretoria", ApprovalDate = DateTime.UtcNow.AddDays(-2), CreatedBy = defaultAuthor, CreatedAt = DateTime.UtcNow.AddDays(-5) },
            new ProcurementRequest { RequestNumber = "PR-26-002", Item = "Coffee & Pantry Supplies", ItemId = "SUP-042", RequesterName = "Kinoura Youssef", Department = "Office", Floor = "18th", Project = "Diretoria", Responsible = "Kinoura Youssef", BriefDescription = "Monthly office coffee beans, cups, and napkins", Supplier = "Mercado Livre", UnitPrice = 45.00m, Quantity = 10, ShippingCost = 0.00m, Total = 450.00m, Classification = "Recurring Monthly Expense", PaymentMethod = "PIX", Priority = "Medium", Status = "Awaiting Approval", FormDate = DateTime.UtcNow.AddDays(-1), CreatedBy = defaultAuthor, CreatedAt = DateTime.UtcNow.AddDays(-1) }
        );
        context.SaveChanges();
    }

    if (!context.Budgets.Any())
    {
        context.Budgets.AddRange(
            new Budget { Category = "Office Supplies", Planned = 5000.00m, Spent = 1850.00m, Year = DateTime.UtcNow.Year, Month = DateTime.UtcNow.Month, CreatedBy = defaultAuthor, CreatedAt = DateTime.UtcNow, UpdatedAt = DateTime.UtcNow },
            new Budget { Category = "Maintenance", Planned = 8000.00m, Spent = 3200.00m, Year = DateTime.UtcNow.Year, Month = DateTime.UtcNow.Month, CreatedBy = defaultAuthor, CreatedAt = DateTime.UtcNow, UpdatedAt = DateTime.UtcNow }
        );
        context.SaveChanges();
    }

    if (!context.Events.Any())
    {
        context.Events.Add(new Event { Title = "Monthly QA Team Integration", Description = "Monthly office gathering and birthday celebrations", EventDate = DateTime.UtcNow.AddDays(10), Time = "16:00", Location = "17th Floor Lounge", Type = "Team Building", Status = "Upcoming", Preparation = "Order catering and confirm attendance", Equipment = "Speakers, projector, tables", CreatedBy = defaultAuthor, CreatedAt = DateTime.UtcNow });
        context.SaveChanges();
    }

    if (!context.Sports.Any())
    {
        context.Sports.Add(new Sport { Name = "Friday Football Match - QA vs IT", Date = DateTime.UtcNow.AddDays(5), Time = "19:00", Preparation = "Confirm court booking and team rosters", Equipment = "Footballs, training bibs, water bottles", Status = "Ready", CreatedBy = defaultAuthor, CreatedAt = DateTime.UtcNow });
        context.SaveChanges();
    }

    if (!context.Tasks.Any())
    {
        context.Tasks.AddRange(
            new TodoTask { Title = "Review pending procurement approvals", Description = "Verify quotations and forward to Diretoria", Priority = "High", Category = "Work", Completed = false, DueDate = DateTime.UtcNow.AddDays(1), CreatedAt = DateTime.UtcNow },
            new TodoTask { Title = "Schedule AC preventive maintenance for 17th floor", Description = "Contact ARTECOOL for monthly filter inspection", Priority = "Medium", Category = "Work", Completed = false, DueDate = DateTime.UtcNow.AddDays(3), CreatedAt = DateTime.UtcNow }
        );
        context.SaveChanges();
    }
}

app.Run();

