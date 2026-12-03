import express from "express";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";
import morgan from "morgan";
import cors from "cors";
import helmet from "helmet";
import methodOverride from "method-override";

import authRoutes from "./routes/auth.route.js";
import tasksRoutes from "./routes/task.route.js";
import clientRoutes from "./routes/client.route.js";
import projectRoutes from "./routes/project.route.js";
import sprintRoutes from "./routes/sprint.route.js";
import analyticsRoutes from "./routes/analytics.route.js";
import healthRoute from "./routes/health.route.js";
import userRoutes from "./routes/user.route.js";
import phaseRoutes from "./routes/phase.route.js";
import reportRoutes from "./routes/report.route.js";
import searchRoutes from "./routes/search.route.js";
import commentRoutes from "./routes/comment.route.js";
import labelRoutes from "./routes/label.route.js";
import activityRoutes from "./routes/activity.route.js";
import zohoRoutes from "./routes/zoho.route.js";
import employeeRoutes from "./routes/employee.route.js";
import notificationRoutes from "./routes/notification.route.js";

// Sprint 5 routes
import alertRoutes from "./routes/alert.route.js";
import escalationRoutes from "./routes/escalation.route.js";
import intelligenceRoutes from "./routes/intelligence.route.js";
import confidenceRoutes from "./routes/confidence.route.js";
import dataQualityRoutes from "./routes/dataQuality.route.js";
import recommendationRoutes from "./routes/recommendation.route.js";

import { swaggerSpec } from "./lib/swagger.js";
import swaggerUi from "swagger-ui-express";
import { healthLimiter } from "./middleware/rate-limiter.middleware.js";
import { ZodError } from "zod";
import pkg from "./lib/generated/prisma/index.js";
const { Prisma } = pkg;
import { validateEnv } from "./utils/validateEnv.js";
import {
  csrfErrorHandler,
  csrfProtection,
} from "./middleware/csrf.middleware.js";
import registerTestingRoutes from "./utils/registerTestingRoutes.js";

dotenv.config();

validateEnv();

// CLIENT_URL is only required in production
if (process.env.NODE_ENV === "production" && !process.env.CLIENT_URL) {
  throw new Error(
    "Missing required env var: CLIENT_URL (required in production for CORS)",
  );
}

const app = express();

app.use(helmet());

app.use(morgan("dev"));
app.disable("x-powered-by");
app.set("trust proxy", 1);

// CORS Configuration
if (process.env.NODE_ENV !== "production") {
  // Enable CORS only in development; Catalyst adds its own CORS headers in production.
  app.use(
    cors({
      origin: (origin, callback) => {
        const allowed = process.env.CLIENT_URL
          ? process.env.CLIENT_URL.split(",").map((u) => u.trim())
          : ["http://localhost:5173", "http://127.0.0.1:5173"];

        if (!origin) return callback(null, true);
        if (allowed.includes(origin)) return callback(null, true);

        return callback(
          new Error(`CORS: origin '${origin}' is not allowed`),
        );
      },
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization", "x-csrf-token"],
    }),
  );
}

// Middleware
// CSRF middleware moved after auth routes (see below)
app.use(express.json());
app.use(
  express.urlencoded({ extended: true, limit: "100kb", parameterLimit: 1000 }),
);
app.use(cookieParser());
app.use(
  methodOverride(function (req, res) {
    if (req.body && typeof req.body === "object" && "_method" in req.body) {
      const method = req.body._method;
      delete req.body._method;
      return method;
    }
  }),
);

// Health endpoint — registered before CSRF so probes require no session token
app.use("/api/health", healthLimiter, healthRoute);

// Swagger UI
const isNonProd =
  process.env.NODE_ENV !== "production" || process.env.PRODUCTION === "false";

if (isNonProd) {
  app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
  app.get("/api/docs.json", (req, res) => res.json(swaggerSpec));
}

// Global CSRF protection skipped here; applied at route level for session-aware validation

// Routes
app.get("/api/status", (req, res) => res.json({ status: "ok" }));

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/tasks", tasksRoutes);
app.use("/api/clients", clientRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/projects", confidenceRoutes);
app.use("/api/sprints", sprintRoutes);
app.use("/api/phases", phaseRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/search", searchRoutes);

app.use("/api", intelligenceRoutes);
app.use("/api", dataQualityRoutes);

app.use("/api/analytics", analyticsRoutes);
app.use("/api/comments", commentRoutes);
app.use("/api/labels", labelRoutes);
app.use("/api/activity", activityRoutes);
app.use("/api/zoho", zohoRoutes);
app.use("/api/employees", employeeRoutes);
app.use("/api/notifications", notificationRoutes);

// Sprint 5 — Alerts, Escalations and Intelligence
app.use("/api/alerts", alertRoutes);
app.use("/api/escalations", escalationRoutes);
app.use("/api/intelligence", intelligenceRoutes);

// Sprint 5 — Recommendations
app.use("/api", recommendationRoutes);

app.use(csrfProtection);

// CSRF error handler — must be after routes
app.use(csrfErrorHandler);

// Global Error Handler
app.use((err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal Server Error";

  // Semantic Mapping: Zod Validation Errors
  if (err instanceof ZodError || err.name === "ZodError") {
    statusCode = 400;
    message =
      err.issues?.[0]?.message || err.errors?.[0]?.message || err.message;
  }
  // Semantic Mapping: Prisma Database Errors
  else if (
    err.name === "PrismaClientKnownRequestError" ||
    (err.constructor &&
      err.constructor.name === "PrismaClientKnownRequestError")
  ) {
    if (err.code === "P2002") {
      statusCode = 409;
      message = "A resource with that value already exists.";
    } else if (err.code === "P2025") {
      statusCode = 404;
      message = "The requested resource was not found.";
    } else if (err.code === "P2003") {
      statusCode = 409;
      message = "Operation failed due to a missing related resource.";
    } else if (err.code === "P2009" || err.code === "P2019") {
      statusCode = 400;
      message = `Invalid data provided: ${err.message}`;
    }
  }

  if (statusCode === 500) {
    console.error("[Global Error Handler]", err);

    if (process.env.NODE_ENV === "production") {
      message = "An unexpected server error occurred. Please contact support.";
    }
  }

  return res.status(statusCode).json({ success: false, message });
});

// Test-only routes
await registerTestingRoutes(app);

// Start
const PORT =
  process.env.X_ZOHO_CATALYST_LISTEN_PORT || process.env.PORT || 5001;

// Graceful Shutdown
let server;

const gracefulShutdown = async (signal) => {
  console.log(`[server] ${signal} received. Shutting down...`);

  server?.close(async () => {
    const { default: prisma } = await import("./lib/prisma.js");
    await prisma.$disconnect();
    console.log("[server] Clean exit.");
    process.exit(0);
  });

  setTimeout(() => process.exit(1), 10000);
};

process.on("unhandledRejection", (reason) => {
  console.error("[fatal] Unhandled rejection:", reason);
});

process.on("uncaughtException", (err) => {
  console.error("[fatal] Uncaught exception:", err);
  process.exit(1);
});

process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => gracefulShutdown("SIGINT"));

(async () => {
  const prisma = (await import("./lib/prisma.js")).default;

  try {
    await prisma.$queryRaw`SELECT 1`;
    console.log("[db] Connected.");

    server = app.listen(PORT, "0.0.0.0", () => {
      console.log(`[server] Running on port ${PORT}`);
    });

    server.on("error", (err) => {
      console.error(`\n[server] Failed to start: ${err.message}\n`);
      process.exit(1);
    });
  } catch (err) {
    console.error(
      `\n[db] Cannot connect to the database.\n` +
        `     Check DATABASE_URL in your .env file.\n` +
        `     Reason: ${err.message}\n`,
    );

    process.exit(1);
  }
})();

export default app;