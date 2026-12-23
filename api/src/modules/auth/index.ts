import { Elysia, t } from "elysia";
import {
  deleteSessionByToken,
  getUserBySessionToken,
  loginUser,
  registerUser,
} from "./service";

export const authRoutes = new Elysia({ prefix: "/auth" })
  .onError(({ code, error, path, set }) => {
    if (code === "VALIDATION") {
      set.status = 422;

      if (path === "/auth/login") {
        return {
          message: "Input tidak valid. Email dan password wajib diisi.",
        };
      }

      return {
        message:
          "Input tidak valid. Pastikan nama minimal 2 karakter, email valid, dan password minimal 8 karakter.",
      };
    }

    if (code === "UNKNOWN" || code === "INTERNAL_SERVER_ERROR") {
      console.error("AUTH_ERROR", error);
      set.status = 500;
      return {
        message: "Terjadi kesalahan pada server",
      };
    }
  })
  .post(
    "/register",
    async ({ body, set }) => {
      const result = await registerUser(body);

      if (!result.ok) {
        if (result.reason === "INVALID_NAME") {
          set.status = 400;
          return { message: "Nama minimal 2 karakter" };
        }

        set.status = 409;
        return { message: "Email sudah terdaftar" };
      }

      set.status = 201;
      return { message: "Akun berhasil dibuat", user: result.user };
    },
    {
      body: t.Object({
        name: t.String({ minLength: 2, maxLength: 100 }),
        email: t.String({ format: "email" }),
        password: t.String({ minLength: 8, maxLength: 100 }),
      }),
    },
  )
  .post(
    "/login",
    async ({ body, set, cookie }) => {
      const result = await loginUser(body);

      if (!result.ok) {
        set.status = 401;
        return { message: "Password salah" };
      }

      if (!cookie.session) {
        throw new Error("Cookie session tidak tersedia");
      }

      cookie.session.set({
        value: result.token,
        sameSite: "lax",
        path: "/",
        httpOnly: true,
        expires: result.expiresAt,
      });

      return {
        message: "Login berhasil",
        user: result.user,
      };
    },
    {
      body: t.Object({
        email: t.String({ minLength: 1 }),
        password: t.String({ minLength: 1 }),
      }),
    },
  )
  .get("/me", async ({ cookie, set }) => {
    const token = cookie.session?.value;

    if (typeof token !== "string" || token.length === 0) {
      set.status = 401;
      return { message: "Belum login" };
    }

    const user = await getUserBySessionToken(token);

    if (!user) {
      return { message: "Sesi tidak valid" };
    }

    return { user };
  })
  .post("/logout", async ({ cookie }) => {
    const token = cookie.session?.value;

    if (typeof token === "string" && token.length > 0) {
      await deleteSessionByToken(token);
    }

    if (!cookie.session) {
      throw new Error("Cookie session tidak tersedia");
    }

    cookie.session.set({
      value: "",
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      expires: new Date(0),
    });

    return {
      message: "Logout berhasil",
    };
  });
