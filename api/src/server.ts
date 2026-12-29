import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { prisma } from "./db";
import { authRoutes } from "./modules/auth";
import { venuesRoutes } from "./modules/venues";
import { courtsRoutes } from "./modules/courts";
import { bookingsRoutes } from "./modules/bookings";
import { paymentsRoutes } from "./modules/payments";

const app = new Elysia()
  .use(cors({ origin: "http://localhost:5173", credentials: true }))
  .get("/health", async ({ set }) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return { status: "ok", database: "connected" };
    } catch (error) {
      console.error("Database health check gagal", error);
      set.status = 503;
      return { status: "error", database: "disconnected" };
    }
  })
  .use(authRoutes)
  .use(venuesRoutes)
  .use(courtsRoutes)
  .use(bookingsRoutes)
  .use(paymentsRoutes)
  .listen(3000);

console.log(`BookingYukk API berjalan di http://localhost:${app.server?.port}`);
